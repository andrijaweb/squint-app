import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  aiRuns,
  asc,
  auditStages,
  audits,
  captures,
  createDb,
  eq,
  experiments,
  findings,
  inArray,
  lighthouseRuns,
} from "@squint/db";
import {
  fixtureExpectationSchema,
  PIPELINE_STAGES,
  type FixtureExpectation,
  type LighthouseCategory,
} from "@squint/shared";
import { createStorage, type StorageProvider } from "@squint/storage";
import { env } from "../env";
import { toCsv, type CsvValue } from "./csv";
import { loadAttempts, type Attempt } from "./outcomes";
import { experimentDir, FIXTURES_DIR, PROMPTS_DIR } from "./paths";
import { autoProblemKey, problemIdOf, problemViewports, suggestedMatches } from "./problems";
import { planSlots } from "./slots";

/** Raw result files. They are written once and never overwritten (CLAUDE.md). */
const OUTPUTS = [
  "experiment.json",
  "runs.csv",
  "findings.csv",
  "ai-runs.csv",
  "ai-responses.jsonl",
  "labels.csv",
  "prompt",
  "expected",
];

const CAPTURE_WIDTHS = [1440, 768, 390];
const LIGHTHOUSE_COLUMNS: [string, LighthouseCategory][] = [
  ["lh_performance", "performance"],
  ["lh_accessibility", "accessibility"],
  ["lh_best_practices", "best-practices"],
  ["lh_seo", "seo"],
];

/** Columns that identify the run every row comes from. */
const RUN_ID_COLUMNS = ["experiment", "target", "rep", "audit_id", "complete"];

/** Columns of labels.csv that are filled in by hand (see experiments/README.md). */
export const LABEL_COLUMNS = ["cluster", "verdict", "matches", "note"];

const log = (message: string) => console.log(`[experiment] ${message}`);
const iso = (date: Date | null) => date?.toISOString() ?? null;
const ms = (from: Date | null, to: Date | null) =>
  from && to ? to.getTime() - from.getTime() : null;

/**
 * `pnpm experiment export <name>`: writes everything the experiment produced to files in its
 * folder, so the results can be analyzed (and kept in git) without the database. Refuses to
 * run before every slot is done, and never overwrites a file it wrote before.
 */
export async function exportExperiment(name: string): Promise<void> {
  const dir = experimentDir(name);
  const existing: string[] = [];
  for (const output of OUTPUTS) {
    if (await stat(path.join(dir, output)).catch(() => null)) existing.push(output);
  }
  if (existing.length > 0) {
    throw new Error(
      `${name} is already exported (${existing.join(", ")}). Raw results are never ` +
        "overwritten; delete these files on purpose to export again.",
    );
  }

  const db = createDb(env.DATABASE_URL);
  try {
    const [experiment] = await db.select().from(experiments).where(eq(experiments.name, name));
    if (!experiment) throw new Error(`No experiment named ${name} in the database`);
    const { plan } = experiment;

    const attempts = await loadAttempts(db, experiment.id, plan);
    const slots = planSlots(
      plan.targets.map((t) => t.id),
      plan.reps,
      attempts,
    );
    if (slots.pending.length > 0) {
      throw new Error(
        `${slots.pending.length} runs are still to do; finish them with ` +
          `\`pnpm experiment run ${name}\` first`,
      );
    }
    const ids = attempts.map((a) => a.auditId);
    const attemptOf = new Map(attempts.map((a) => [a.auditId, a]));
    const runId = (auditId: string): CsvValue[] => {
      const attempt = attemptOf.get(auditId);
      if (!attempt) throw new Error(`Audit ${auditId} is not part of ${name}`);
      return [name, attempt.targetId, attempt.rep, auditId, attempt.complete];
    };

    const auditRows = await db.select().from(audits).where(inArray(audits.id, ids));
    const stageRows = await db.select().from(auditStages).where(inArray(auditStages.auditId, ids));
    const captureRows = await db.select().from(captures).where(inArray(captures.auditId, ids));
    const lighthouseRows = await db
      .select()
      .from(lighthouseRuns)
      .where(inArray(lighthouseRuns.auditId, ids));
    const runRows = await db
      .select()
      .from(aiRuns)
      .where(inArray(aiRuns.auditId, ids))
      .orderBy(asc(aiRuns.createdAt));
    const findingRows = await db
      .select()
      .from(findings)
      .where(inArray(findings.auditId, ids))
      .orderBy(asc(findings.createdAt), asc(findings.id));

    // Rows follow the order in which the audits ran.
    const order = new Map(ids.map((id, index) => [id, index]));
    const byAuditOrder = <T extends { auditId: string }>(rows: T[]) =>
      rows.sort((a, b) => (order.get(a.auditId) ?? 0) - (order.get(b.auditId) ?? 0));
    byAuditOrder(runRows);
    byAuditOrder(findingRows);

    const findingById = new Map(findingRows.map((f) => [f.id, f]));
    const keyOf = (finding: (typeof findingRows)[number]) => {
      const primary = findingById.get(problemIdOf(finding)) ?? finding;
      return autoProblemKey(primary);
    };
    const viewportsOf = problemViewports(findingRows);

    // --- runs.csv
    const runsHeader = [
      ...RUN_ID_COLUMNS,
      "url",
      "status",
      "error_code",
      "error",
      "created_at",
      "started_at",
      "finished_at",
      "total_ms",
      ...PIPELINE_STAGES.map((stage) => `${stage}_ms`),
      "ai_provider",
      "ai_model",
      "ai_effort",
      "prompt_version",
      "ai_calls_ok",
      "ai_calls_failed",
      "rule_findings",
      "rule_problems",
      "ai_findings",
      "ai_problems",
      ...LIGHTHOUSE_COLUMNS.map(([column]) => column),
      "lh_error",
      ...CAPTURE_WIDTHS.map((w) => `page_height_${w}`),
      ...CAPTURE_WIDTHS.map((w) => `elements_${w}`),
      "capture_warnings",
    ];
    const runsRows = ids.map((auditId) => {
      const audit = auditRows.find((a) => a.id === auditId);
      const attempt = attemptOf.get(auditId);
      if (!audit || !attempt) throw new Error(`Audit ${auditId} disappeared`);
      const stages = stageRows.filter((s) => s.auditId === auditId);
      const firstRun = runRows.find((r) => r.auditId === auditId);
      const own = findingRows.filter((f) => f.auditId === auditId);
      const count = (source: string, primaryOnly: boolean) =>
        own.filter((f) => f.source === source && (!primaryOnly || f.duplicateOfId === null)).length;
      const lighthouse = lighthouseRows.find((l) => l.auditId === auditId);
      const caps = captureRows.filter((c) => c.auditId === auditId);
      const capture = (width: number) => caps.find((c) => c.viewportWidth === width);
      return [
        ...runId(auditId),
        audit.url,
        audit.status,
        audit.errorCode,
        audit.error,
        iso(audit.createdAt),
        iso(audit.startedAt),
        iso(audit.finishedAt),
        ms(audit.startedAt, audit.finishedAt),
        ...PIPELINE_STAGES.map((stage) => {
          const row = stages.find((s) => s.stage === stage);
          return row ? ms(row.startedAt, row.finishedAt) : null;
        }),
        firstRun?.provider,
        firstRun?.modelId,
        firstRun?.effort,
        firstRun?.promptVersion,
        attempt.outcome.aiCallsOk,
        attempt.outcome.aiCallsFailed,
        count("rule", false),
        count("rule", true),
        count("ai", false),
        count("ai", true),
        ...LIGHTHOUSE_COLUMNS.map(([, category]) => lighthouse?.scores[category]),
        lighthouse?.runtimeError,
        ...CAPTURE_WIDTHS.map((w) => capture(w)?.pageHeight),
        ...CAPTURE_WIDTHS.map((w) => capture(w)?.elementCount),
        caps.flatMap((c) => c.warnings.map((warning) => `${c.viewportWidth}:${warning}`)).join(" "),
      ];
    });

    // --- findings.csv: every finding, duplicates included, with the key of its problem.
    const findingsHeader = [
      ...RUN_ID_COLUMNS,
      "finding_id",
      "source",
      "category",
      "heuristic",
      "severity",
      "priority",
      "duplicate_of_id",
      "problem_key",
      "viewport",
      "selector",
      "bbox_x",
      "bbox_y",
      "bbox_width",
      "bbox_height",
      "title",
      "description",
      "recommendation",
      "evidence",
      "ai_run_id",
      "prompt_version",
      "created_at",
    ];
    const findingsCsvRows = findingRows.map((f) => [
      ...runId(f.auditId),
      f.id,
      f.source,
      f.category,
      f.heuristic,
      f.severity,
      f.priority,
      f.duplicateOfId,
      keyOf(f),
      f.viewport,
      f.selector,
      f.bbox?.x,
      f.bbox?.y,
      f.bbox?.width,
      f.bbox?.height,
      f.title,
      f.description,
      f.recommendation,
      JSON.stringify(f.evidence),
      f.aiRunId,
      f.promptVersion,
      iso(f.createdAt),
    ]);

    // --- ai-runs.csv and ai-responses.jsonl
    const storage = createStorage({ driver: env.STORAGE_DRIVER, localDir: env.STORAGE_LOCAL_DIR });
    const fileHashes = new Map<string, string>();
    const aiRunsHeader = [
      ...RUN_ID_COLUMNS,
      "ai_run_id",
      "provider",
      "model_id",
      "prompt_version",
      "rubric_version",
      "effort",
      "temperature",
      "viewport",
      "heuristic_group",
      "screenshots",
      "input_tokens",
      "cached_input_tokens",
      "output_tokens",
      "reasoning_tokens",
      "finish_reason",
      "duration_ms",
      "findings",
      "dropped_findings",
      "unknown_selectors",
      "error",
      "input_sha256",
      "created_at",
    ];
    const aiRunsCsvRows: CsvValue[][] = [];
    for (const run of runRows) {
      const usage = run.usage as {
        inputTokenDetails?: { cacheReadTokens?: number };
        outputTokenDetails?: { reasoningTokens?: number };
      } | null;
      const own = findingRows.filter((f) => f.aiRunId === run.id);
      aiRunsCsvRows.push([
        ...runId(run.auditId),
        run.id,
        run.provider,
        run.modelId,
        run.promptVersion,
        run.rubricVersion,
        run.effort,
        run.temperature,
        run.viewport,
        run.heuristicGroup,
        run.request.screenshotKeys.length,
        run.inputTokens,
        usage?.inputTokenDetails?.cacheReadTokens,
        run.outputTokens,
        usage?.outputTokenDetails?.reasoningTokens,
        run.finishReason,
        run.durationMs,
        own.length,
        run.droppedFindings,
        own.filter((f) => "unknownSelector" in f.evidence).length,
        run.error,
        await inputHash(storage, run.request, fileHashes),
        iso(run.createdAt),
      ]);
    }
    const responses = runRows.map((run) => {
      const attempt = attemptOf.get(run.auditId);
      return JSON.stringify({
        ai_run_id: run.id,
        audit_id: run.auditId,
        target: attempt?.targetId,
        rep: attempt?.rep,
        viewport: run.viewport,
        heuristic_group: run.heuristicGroup,
        error: run.error,
        raw_response: run.rawResponse,
      });
    });

    // --- expected/: the ground truth of every fixture target, as it was at export time.
    const expected = new Map<string, FixtureExpectation>();
    for (const target of plan.targets) {
      if (!("fixture" in target)) continue;
      const file = path.join(FIXTURES_DIR, target.fixture, "expected.json");
      expected.set(
        target.id,
        fixtureExpectationSchema.parse(JSON.parse(await readFile(file, "utf8"))),
      );
    }

    // --- labels.csv: one row per AI problem of a complete run, for labeling by hand.
    // Sorted so the same problem from different repetitions ends up on adjacent rows.
    const targetOrder = new Map(plan.targets.map((t, index) => [t.id, index]));
    const labelSource = findingRows
      .filter((f) => f.source === "ai" && f.duplicateOfId === null)
      .map((f) => ({ finding: f, attempt: attemptOf.get(f.auditId), key: keyOf(f) }))
      .filter((row): row is typeof row & { attempt: Attempt } => row.attempt?.complete === true)
      .sort(
        (a, b) =>
          (targetOrder.get(a.attempt.targetId) ?? 0) - (targetOrder.get(b.attempt.targetId) ?? 0) ||
          a.key.localeCompare(b.key) ||
          a.attempt.rep - b.attempt.rep,
      );
    const labelsHeader = [
      "target",
      "rep",
      "audit_id",
      "finding_id",
      "heuristic",
      "severity",
      "viewports",
      "selector",
      "title",
      "description",
      "recommendation",
      "observed",
      "audit_link",
      "suggested_match",
      ...LABEL_COLUMNS,
    ];
    const labelsRows = labelSource.map(({ finding, attempt, key }) => [
      attempt.targetId,
      attempt.rep,
      finding.auditId,
      finding.id,
      finding.heuristic,
      finding.severity,
      (viewportsOf.get(finding.id) ?? []).join(" "),
      finding.selector,
      finding.title,
      finding.description,
      finding.recommendation,
      typeof finding.evidence.observed === "string" ? finding.evidence.observed : null,
      env.BETTER_AUTH_URL ? new URL(`/audits/${finding.auditId}`, env.BETTER_AUTH_URL).href : null,
      suggestedMatches(finding, expected.get(attempt.targetId)?.issues ?? []).join(" "),
      key, // cluster: starts as the automatic key and is corrected by hand
      null,
      null,
      null,
    ]);

    // --- write everything; "wx" fails instead of overwriting, as a second guard.
    await mkdir(dir, { recursive: true });
    const write = (file: string, content: string) =>
      writeFile(path.join(dir, file), content, { encoding: "utf8", flag: "wx" });

    await write(
      "experiment.json",
      JSON.stringify(
        {
          id: experiment.id,
          name,
          createdAt: experiment.createdAt,
          exportedAt: new Date(),
          plan,
          config: experiment.config,
          completedRuns: slots.completed,
          givenUp: slots.givenUp,
        },
        null,
        2,
      ) + "\n",
    );
    await write("runs.csv", toCsv(runsHeader, runsRows));
    await write("findings.csv", toCsv(findingsHeader, findingsCsvRows));
    await write("ai-runs.csv", toCsv(aiRunsHeader, aiRunsCsvRows));
    await write("ai-responses.jsonl", responses.map((line) => `${line}\n`).join(""));
    await write("labels.csv", toCsv(labelsHeader, labelsRows));

    await mkdir(path.join(dir, "expected"));
    for (const [targetId, expectation] of expected) {
      await write(
        path.join("expected", `${targetId}.json`),
        JSON.stringify(expectation, null, 2) + "\n",
      );
    }
    await mkdir(path.join(dir, "prompt"));
    for (const version of new Set(runRows.map((r) => r.promptVersion))) {
      await mkdir(path.join(dir, "prompt", version));
      for (const file of await readdir(path.join(PROMPTS_DIR, version))) {
        await write(
          path.join("prompt", version, file),
          await readFile(path.join(PROMPTS_DIR, version, file), "utf8"),
        );
      }
    }
    await write(
      "prompt/manifest.json",
      await readFile(path.join(PROMPTS_DIR, "manifest.json"), "utf8"),
    );

    log(
      `exported ${name}: ${ids.length} audits (${slots.completed} complete runs), ` +
        `${findingRows.length} findings, ${runRows.length} AI calls, ${labelsRows.length} AI problems to label`,
    );
    log(`files in ${dir}`);
  } finally {
    await db.$client.end();
  }
}

/**
 * Hash of what the model was given besides the prompt files: the request text and the
 * screenshots. Equal hashes across repetitions mean the model saw exactly the same input,
 * so any difference in its findings comes from the model, not from the page.
 */
async function inputHash(
  storage: StorageProvider,
  request: { text: string[]; screenshotKeys: string[] },
  fileHashes: Map<string, string>,
): Promise<string> {
  const hash = createHash("sha256").update(JSON.stringify(request.text));
  for (const key of request.screenshotKeys) {
    let fileHash = fileHashes.get(key);
    if (!fileHash) {
      const file = await storage.get(key);
      if (!file) throw new Error(`Screenshot missing from storage: ${key}`);
      fileHash = createHash("sha256").update(file.data).digest("hex");
      fileHashes.set(key, fileHash);
    }
    hash.update(fileHash);
  }
  return hash.digest("hex");
}
