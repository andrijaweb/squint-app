import { aiRuns, asc, audits, eq, inArray, type Db } from "@squint/db";
import type { ExperimentPlan } from "@squint/shared";
import { AI_VIEWPORT_WIDTHS, PROMPT_VERSION } from "../evaluate/config";
import { loadPrompt } from "../evaluate/prompt";
import { targetUrl } from "./paths";
import {
  isCompleteRun,
  planSlots,
  type ExplainedOutcome,
  type SlotAttempt,
  type SlotPlan,
} from "./slots";

/** AI calls a complete audit makes: one per AI viewport and heuristic group (6 with prompt v1). */
export function expectedAiCalls(): number {
  return AI_VIEWPORT_WIDTHS.length * loadPrompt(PROMPT_VERSION).rubric.groups.length;
}

export type AuditOutcome = ExplainedOutcome;

/** Status and AI call results of the given audits, read from audits and ai_runs. */
export async function loadOutcomes(db: Db, auditIds: string[]): Promise<Map<string, AuditOutcome>> {
  const outcomes = new Map<string, AuditOutcome>();
  if (auditIds.length === 0) return outcomes;

  const auditRows = await db
    .select({
      id: audits.id,
      status: audits.status,
      errorCode: audits.errorCode,
      error: audits.error,
    })
    .from(audits)
    .where(inArray(audits.id, auditIds));
  for (const row of auditRows) {
    outcomes.set(row.id, {
      status: row.status,
      aiCallsOk: 0,
      aiCallsFailed: 0,
      // The first line is enough to tell why; the full message stays on the audit.
      auditError: row.error ? `${row.errorCode ?? "error"}: ${row.error.split("\n")[0]}` : null,
      firstAiError: null,
    });
  }

  const runRows = await db
    .select({ auditId: aiRuns.auditId, error: aiRuns.error })
    .from(aiRuns)
    .where(inArray(aiRuns.auditId, auditIds))
    .orderBy(aiRuns.createdAt);
  for (const run of runRows) {
    const outcome = outcomes.get(run.auditId);
    if (!outcome) continue;
    if (run.error === null) {
      outcome.aiCallsOk += 1;
    } else {
      outcome.aiCallsFailed += 1;
      outcome.firstAiError ??= run.error;
    }
  }
  return outcomes;
}

/** One audit of an experiment, as an attempt at its slot. */
export interface Attempt extends SlotAttempt {
  auditId: string;
  outcome: AuditOutcome;
}

/** Every audit of the experiment, oldest first, with its target and whether it counts. */
export async function loadAttempts(
  db: Db,
  experimentId: string,
  plan: ExperimentPlan,
): Promise<Attempt[]> {
  const rows = await db
    .select({ id: audits.id, url: audits.url, rep: audits.rep })
    .from(audits)
    .where(eq(audits.experimentId, experimentId))
    .orderBy(asc(audits.createdAt));
  const targetByUrl = new Map(plan.targets.map((t) => [targetUrl(t, plan.fixturesPort), t.id]));
  const outcomes = await loadOutcomes(
    db,
    rows.map((r) => r.id),
  );
  const expected = expectedAiCalls();

  return rows.map((row) => {
    const targetId = targetByUrl.get(row.url);
    const outcome = outcomes.get(row.id);
    if (!targetId || row.rep === null || !outcome) {
      throw new Error(`Audit ${row.id} (${row.url}) does not belong to any target of the plan`);
    }
    return {
      auditId: row.id,
      targetId,
      rep: row.rep,
      outcome,
      complete: isCompleteRun(outcome, expected),
    };
  });
}

export async function loadSlotPlan(
  db: Db,
  experimentId: string,
  plan: ExperimentPlan,
): Promise<SlotPlan> {
  return planSlots(
    plan.targets.map((t) => t.id),
    plan.reps,
    await loadAttempts(db, experimentId, plan),
  );
}
