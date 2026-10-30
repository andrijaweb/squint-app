import { aiRuns, captures, eq, findings } from "@squint/db";
import { domSummarySchema, findingDraftSchema } from "@squint/shared";
import type { StorageProvider } from "@squint/storage";
import { TIMEZONE } from "../capture/config";
import { AI_VIEWPORT_WIDTHS, PROMPT_VERSION } from "../evaluate/config";
import { runEvaluationCall } from "../evaluate/evaluate-call";
import { loadPrompt } from "../evaluate/prompt";
import type { Screenshot } from "../evaluate/request";
import type { StageContext } from "./run-audit";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function readFile(storage: StorageProvider, key: string): Promise<Buffer> {
  const file = await storage.get(key);
  if (!file) throw new Error(`Stored file is missing: ${key}`);
  return file.data;
}

/**
 * AI heuristic evaluation: one model call per viewport and heuristic group, run one after
 * another so the second and third call of a viewport can reuse the cached screenshots, and
 * spaced by minCallIntervalMs so the free tier's per-minute limits are not exceeded. Every
 * call is stored in ai_runs, also when it fails; a failed call does not fail the audit,
 * because the rule findings are still valid (the UI shows how many calls failed).
 */
export async function evaluatingStage(ctx: StageContext): Promise<void> {
  const prompt = loadPrompt(PROMPT_VERSION);
  // One date for every call of the audit, as a calendar day where the pages are captured.
  const auditDate = new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(new Date());
  const rows = (await ctx.db.select().from(captures).where(eq(captures.auditId, ctx.auditId)))
    .filter((row) => AI_VIEWPORT_WIDTHS.includes(row.viewportWidth))
    .sort(
      (a, b) =>
        AI_VIEWPORT_WIDTHS.indexOf(a.viewportWidth) - AI_VIEWPORT_WIDTHS.indexOf(b.viewportWidth),
    );
  if (rows.length === 0) throw new Error("There are no captures to evaluate");

  const total = rows.length * prompt.rubric.groups.length;
  let done = 0;
  let lastCallStartedAt: number | null = null;
  await ctx.reportSubsteps(done, total);

  for (const row of rows) {
    const summary = domSummarySchema.parse(
      JSON.parse((await readFile(ctx.storage, row.domSummaryKey)).toString("utf8")),
    );
    const screenshots: Screenshot[] = await Promise.all(
      row.segmentKeys.map(async (key) => ({ key, data: await readFile(ctx.storage, key) })),
    );

    for (const group of prompt.rubric.groups) {
      if (lastCallStartedAt !== null) {
        const wait = lastCallStartedAt + ctx.evaluationModel.minCallIntervalMs - Date.now();
        if (wait > 0) await sleep(wait);
      }
      lastCallStartedAt = Date.now();
      const { run, findings: drafts } = await runEvaluationCall(ctx.evaluationModel, {
        prompt,
        groupId: group.id,
        auditDate,
        summary,
        capturedHeight: row.capturedHeight,
        screenshots,
      });
      const [stored] = await ctx.db
        .insert(aiRuns)
        .values({ ...run, auditId: ctx.auditId })
        .returning({ id: aiRuns.id });
      if (!stored) throw new Error("Inserting the AI run returned no row");

      if (drafts.length > 0) {
        await ctx.db.insert(findings).values(
          drafts.map((draft) => ({
            ...findingDraftSchema.parse(draft),
            auditId: ctx.auditId,
            source: "ai" as const,
            aiRunId: stored.id,
            promptVersion: prompt.version,
          })),
        );
      }
      if (run.error) {
        console.warn(`[evaluate] ${row.viewportWidth}px ${group.id} failed: ${run.error}`);
      }
      done += 1;
      await ctx.reportSubsteps(done, total);
    }
  }
}
