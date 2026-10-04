import { captures, eq, findings, lighthouseRuns } from "@squint/db";
import {
  axeReportSchema,
  domSummarySchema,
  lighthouseReportSchema,
  findingDraftSchema,
} from "@squint/shared";
import type { StorageProvider } from "@squint/storage";
import { runRules, type RuleInput } from "../rules/run-rules";
import type { StageContext } from "./run-audit";

async function readJson(storage: StorageProvider, key: string): Promise<unknown> {
  const file = await storage.get(key);
  if (!file) throw new Error(`Stored file is missing: ${key}`);
  return JSON.parse(file.data.toString("utf8"));
}

/**
 * Runs the deterministic rules on what the capture stage stored (DOM summaries, axe
 * reports and the Lighthouse report) and saves the findings. Needs no browser, so it can also re-run on old captures.
 */
export async function checkingStage(ctx: StageContext): Promise<void> {
  const rows = await ctx.db.select().from(captures).where(eq(captures.auditId, ctx.auditId));
  if (rows.length === 0) throw new Error("There are no captures to check");

  const inputs: RuleInput[] = await Promise.all(
    rows.map(async (row) => ({
      summary: domSummarySchema.parse(await readJson(ctx.storage, row.domSummaryKey)),
      axeReport: row.axeReportKey
        ? axeReportSchema.parse(await readJson(ctx.storage, row.axeReportKey))
        : null,
    })),
  );

  const [lighthouseRun] = await ctx.db
    .select({ reportKey: lighthouseRuns.reportKey })
    .from(lighthouseRuns)
    .where(eq(lighthouseRuns.auditId, ctx.auditId));
  const lighthouse = lighthouseRun
    ? lighthouseReportSchema.parse(await readJson(ctx.storage, lighthouseRun.reportKey))
    : null;

  // Validated before saving, so a buggy rule cannot write a malformed finding.
  const results = runRules(inputs, lighthouse).map((finding) => findingDraftSchema.parse(finding));
  if (results.length === 0) return;

  await ctx.db.insert(findings).values(
    results.map((finding) => ({
      ...finding,
      auditId: ctx.auditId,
      source: "rule" as const,
      aiRunId: null,
      promptVersion: null,
    })),
  );
}
