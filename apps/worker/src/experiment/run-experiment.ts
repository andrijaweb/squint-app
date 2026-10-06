import { readFile } from "node:fs/promises";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import {
  and,
  audits,
  createDb,
  eq,
  experiments,
  findings,
  gt,
  inArray,
  isNull,
  user,
  type Db,
} from "@squint/db";
import {
  AUDIT_STATUSES,
  experimentPlanSchema,
  isFinalStatus,
  type ExperimentConfig,
  type ExperimentPlan,
} from "@squint/shared";
import { createStorage } from "@squint/storage";
import { startFixtureServer, type FixtureServer } from "../../../../scripts/fixture-server";
import { env } from "../env";
import { PROMPT_VERSION } from "../evaluate/config";
import { createEvaluationModel } from "../evaluate/model";
import { markFailed, runAudit } from "../pipeline/run-audit";
import { changedSince, headCommit, uncommittedChanges } from "./git";
import { expectedAiCalls, loadOutcomes } from "./outcomes";
import { experimentDir, isDryRun, targetUrl } from "./paths";
import { isCompleteRun, planSlots, type SlotAttempt, type SlotPlan } from "./slots";

/**
 * An unfinished audit updated this recently is taken to be running. Longer than any step
 * between two progress updates (an AI call may take up to 300 s).
 */
const ACTIVE_AUDIT_WINDOW_MS = 10 * 60_000;

const UNFINISHED_STATUSES = AUDIT_STATUSES.filter((status) => !isFinalStatus(status));

const log = (message: string) => console.log(`[experiment] ${message}`);

export async function readPlan(name: string): Promise<ExperimentPlan> {
  const file = path.join(experimentDir(name), "plan.json");
  const text = await readFile(file, "utf8").catch(() => {
    throw new Error(`No plan found: ${file}`);
  });
  return experimentPlanSchema.parse(JSON.parse(text));
}

/**
 * `pnpm experiment run <name>`: runs every audit of the plan that does not have a complete
 * run yet, one after another, by calling runAudit() in this process, the same function the
 * worker calls for each job. No queue is involved, so a worker running at the same time
 * (e.g. `pnpm dev`) can never pick up an experiment audit.
 *
 * Stops after the first audit with a failed AI call (usually the daily quota); running the
 * command again continues where it stopped.
 */
export async function runExperiment(name: string): Promise<void> {
  const dry = isDryRun(name);
  const plan = await readPlan(name);

  if (dry && env.AI_PROVIDER !== "mock") {
    throw new Error(`A dry run uses the demo model, but AI_PROVIDER is "${env.AI_PROVIDER}"`);
  }
  if (!dry && env.AI_PROVIDER === "mock") {
    throw new Error(
      'AI_PROVIDER is "mock", whose findings are never results. Set AI_PROVIDER=google in ' +
        ".env.experiment, or name the experiment dry-… for a test run.",
    );
  }
  if (!env.EXPERIMENT_OWNER_EMAIL) {
    throw new Error("Set EXPERIMENT_OWNER_EMAIL to the account that will own the audits");
  }

  // Results must come from a known commit, so uncommitted code changes are refused
  // (experiment folders, docs and the web app do not affect results).
  const dirty = uncommittedChanges();
  if (dirty.length > 0 && !dry) {
    throw new Error(`Commit these changes before running an experiment:\n${dirty.join("\n")}`);
  }

  const evaluationModel = createEvaluationModel({
    provider: env.AI_PROVIDER,
    modelId: env.AI_MODEL ?? "",
    effort: env.AI_EFFORT,
    apiKey: env.GOOGLE_GENERATIVE_AI_API_KEY,
    minCallIntervalMs: env.AI_MIN_CALL_INTERVAL_MS,
  });
  const config: ExperimentConfig = {
    gitCommit: dirty.length > 0 ? `${headCommit()}+uncommitted` : headCommit(),
    aiProvider: evaluationModel.provider,
    aiModel: evaluationModel.modelId,
    aiEffort: evaluationModel.effort,
    promptVersion: PROMPT_VERSION,
    aiMinCallIntervalMs: evaluationModel.minCallIntervalMs,
  };

  const db = createDb(env.DATABASE_URL);
  let server: FixtureServer | undefined;
  let stopRequested = false;
  const onSigint = () => {
    if (stopRequested) process.exit(130);
    stopRequested = true;
    log("stopping after the current audit (press Ctrl+C again to stop now)");
  };
  process.on("SIGINT", onSigint);

  try {
    const ownerId = await findOwner(db, env.EXPERIMENT_OWNER_EMAIL);
    const experimentId = await findOrCreateExperiment(db, name, plan, config, dry);
    await refuseIfAuditsRunning(db);
    await closeInterruptedAudits(db, experimentId);

    let slots = await loadSlotPlan(db, experimentId, plan);
    if (slots.pending.length === 0) {
      reportEnd(name, slots);
      return;
    }
    log(`${name}: ${slots.completed} of ${plan.targets.length * plan.reps} runs complete`);
    const calls = slots.pending.length * expectedAiCalls();
    log(
      `${slots.pending.length} audits to run (about ${calls} AI requests), ` +
        `${evaluationModel.provider} ${evaluationModel.modelId}, effort ${evaluationModel.effort}`,
    );

    if (plan.targets.some((t) => "fixture" in t)) {
      server = await startFixtureServer(plan.fixturesPort).catch((error: unknown) => {
        throw new Error(`Could not serve fixtures on port ${plan.fixturesPort}: ${String(error)}`);
      });
    }
    const storage = createStorage({ driver: env.STORAGE_DRIVER, localDir: env.STORAGE_LOCAL_DIR });
    const targets = new Map(plan.targets.map((t) => [t.id, t]));

    for (const [index, slot] of slots.pending.entries()) {
      if (stopRequested) break;
      const target = targets.get(slot.targetId);
      if (!target) throw new Error(`Unknown target ${slot.targetId}`);

      const [audit] = await db
        .insert(audits)
        .values({
          userId: ownerId,
          url: targetUrl(target, plan.fixturesPort),
          experimentId,
          rep: slot.rep,
        })
        .returning({ id: audits.id });
      if (!audit) throw new Error("Insert returned no audit");

      const startedAt = Date.now();
      try {
        await runAudit({ db, storage, evaluationModel, auditId: audit.id });
      } catch {
        // runAudit has already stored the error on the audit; the outcome below reports it.
      }
      const outcome = (await loadOutcomes(db, [audit.id])).get(audit.id);
      if (!outcome) throw new Error(`Audit ${audit.id} disappeared`);

      const seconds = Math.round((Date.now() - startedAt) / 1000);
      const problems = await countProblems(db, audit.id);
      log(
        `${index + 1}/${slots.pending.length} rep ${slot.rep} ${slot.targetId}: ${outcome.status} ` +
          `in ${seconds} s, AI calls ${outcome.aiCallsOk} ok / ${outcome.aiCallsFailed} failed, ` +
          `${problems.rule} rule + ${problems.ai} AI problems (audit ${audit.id})`,
      );
      if (outcome.aiCallsFailed > 0) {
        // The summary below says whether this repetition is tried again or given up.
        log(`stopping: an AI call failed: ${outcome.firstAiError}`);
        break;
      }
    }

    slots = await loadSlotPlan(db, experimentId, plan);
    reportEnd(name, slots);
  } finally {
    process.off("SIGINT", onSigint);
    await server?.close();
    await db.$client.end();
  }
}

async function findOwner(db: Db, email: string): Promise<string> {
  const [owner] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, email.toLowerCase()));
  if (!owner) throw new Error(`No account with the email ${email}; register it in the web app`);
  return owner.id;
}

/** Creates the experiment, or checks that a continued one still runs the same way. */
async function findOrCreateExperiment(
  db: Db,
  name: string,
  plan: ExperimentPlan,
  config: ExperimentConfig,
  dry: boolean,
): Promise<string> {
  const [existing] = await db.select().from(experiments).where(eq(experiments.name, name));
  if (!existing) {
    const [created] = await db
      .insert(experiments)
      .values({ name, plan, config })
      .returning({ id: experiments.id });
    if (!created) throw new Error("Insert returned no experiment");
    log(`created experiment ${name} at commit ${config.gitCommit}`);
    return created.id;
  }

  if (!isDeepStrictEqual(existing.plan, plan)) {
    throw new Error(`plan.json differs from the plan ${name} started with; use a new experiment`);
  }
  const ai = (c: ExperimentConfig) => [c.aiProvider, c.aiModel, c.aiEffort, c.promptVersion];
  if (!isDeepStrictEqual(ai(existing.config), ai(config))) {
    throw new Error(
      `${name} started with ${ai(existing.config).join(" ")}, now ${ai(config).join(" ")}; ` +
        "use the same AI settings or a new experiment",
    );
  }
  if (!dry) {
    const changed = changedSince(existing.config.gitCommit);
    if (changed.length > 0) {
      throw new Error(
        `Code changed since ${name} started (${existing.config.gitCommit}):\n${changed.join("\n")}`,
      );
    }
  }
  return existing.id;
}

/**
 * Refuses to start while another audit runs (e.g. one started in the web app with a
 * worker running): two browsers at once would distort Lighthouse scores and durations.
 */
async function refuseIfAuditsRunning(db: Db): Promise<void> {
  const running = await db
    .select({ id: audits.id, status: audits.status })
    .from(audits)
    .where(
      and(
        inArray(audits.status, UNFINISHED_STATUSES),
        gt(audits.updatedAt, new Date(Date.now() - ACTIVE_AUDIT_WINDOW_MS)),
      ),
    );
  if (running.length > 0) {
    const list = running.map((a) => `${a.id} (${a.status})`).join(", ");
    throw new Error(
      `Other audits are running or waiting: ${list}. Wait until they finish ` +
        "(an unfinished audit counts as running for 10 minutes after its last update).",
    );
  }
}

/** Audits of this experiment left unfinished by a stopped runner are marked as interrupted. */
async function closeInterruptedAudits(db: Db, experimentId: string): Promise<void> {
  const stuck = await db
    .select({ id: audits.id, status: audits.status })
    .from(audits)
    .where(and(eq(audits.experimentId, experimentId), inArray(audits.status, UNFINISHED_STATUSES)));
  for (const audit of stuck) {
    await markFailed(
      db,
      audit.id,
      "interrupted",
      `The experiment runner stopped in status "${audit.status}"`,
    );
  }
}

/** Every audit of the experiment as an attempt at its slot, complete or not. */
async function loadSlotPlan(db: Db, experimentId: string, plan: ExperimentPlan): Promise<SlotPlan> {
  const rows = await db
    .select({ id: audits.id, url: audits.url, rep: audits.rep })
    .from(audits)
    .where(eq(audits.experimentId, experimentId));
  const targetByUrl = new Map(plan.targets.map((t) => [targetUrl(t, plan.fixturesPort), t.id]));
  const outcomes = await loadOutcomes(
    db,
    rows.map((r) => r.id),
  );
  const expected = expectedAiCalls();

  const attempts: SlotAttempt[] = rows.map((row) => {
    const targetId = targetByUrl.get(row.url);
    const outcome = outcomes.get(row.id);
    if (!targetId || row.rep === null || !outcome) {
      throw new Error(`Audit ${row.id} (${row.url}) does not belong to any target of the plan`);
    }
    return { targetId, rep: row.rep, complete: isCompleteRun(outcome, expected) };
  });
  return planSlots(
    plan.targets.map((t) => t.id),
    plan.reps,
    attempts,
  );
}

async function countProblems(db: Db, auditId: string): Promise<{ rule: number; ai: number }> {
  const rows = await db
    .select({ source: findings.source })
    .from(findings)
    .where(and(eq(findings.auditId, auditId), isNull(findings.duplicateOfId)));
  return {
    rule: rows.filter((r) => r.source === "rule").length,
    ai: rows.filter((r) => r.source === "ai").length,
  };
}

function reportEnd(name: string, slots: SlotPlan): void {
  const total = slots.completed + slots.pending.length + slots.givenUp.length;
  log(`${name}: ${slots.completed} of ${total} runs complete`);
  for (const slot of slots.givenUp) {
    log(`given up after repeated failures: rep ${slot.rep} of ${slot.targetId}`);
  }
  if (slots.pending.length > 0) {
    log(`${slots.pending.length} still to run: run the same command again to continue`);
  } else {
    log(`all runs done; next: pnpm experiment export ${name}`);
  }
}
