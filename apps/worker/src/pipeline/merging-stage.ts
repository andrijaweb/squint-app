import { aiRuns, and, asc, captures, eq, findings, isNull } from "@squint/db";
import { checkedViewports, mergeFindings, type CheckCoverage } from "../merge/merge-findings";
import type { StageContext } from "./run-audit";

/**
 * Marks duplicates and sets priorities on the stored findings (see mergeFindings). Nothing
 * is deleted. Every finding is written, so running it again gives the same result.
 */
export async function mergingStage(ctx: StageContext): Promise<void> {
  const rows = await ctx.db
    .select({
      id: findings.id,
      source: findings.source,
      category: findings.category,
      severity: findings.severity,
      viewport: findings.viewport,
      selector: findings.selector,
      heuristicGroup: aiRuns.heuristicGroup,
    })
    .from(findings)
    .leftJoin(aiRuns, eq(findings.aiRunId, aiRuns.id))
    .where(eq(findings.auditId, ctx.auditId))
    // Creation order decides between otherwise equal findings, so the result is repeatable.
    .orderBy(asc(findings.createdAt), asc(findings.id));
  if (rows.length === 0) return;

  const captureRows = await ctx.db
    .select({ viewport: captures.viewportWidth, axeReportKey: captures.axeReportKey })
    .from(captures)
    .where(eq(captures.auditId, ctx.auditId));
  const successfulRuns = await ctx.db
    .select({ viewport: aiRuns.viewport, group: aiRuns.heuristicGroup })
    .from(aiRuns)
    .where(and(eq(aiRuns.auditId, ctx.auditId), isNull(aiRuns.error)));

  const aiViewportsByGroup = new Map<string, number[]>();
  for (const run of successfulRuns) {
    aiViewportsByGroup.set(run.group, [...(aiViewportsByGroup.get(run.group) ?? []), run.viewport]);
  }
  const coverage: CheckCoverage = {
    axeViewports: captureRows.filter((c) => c.axeReportKey !== null).map((c) => c.viewport),
    aiViewportsByGroup,
  };

  const results = mergeFindings(
    rows.map(({ heuristicGroup, ...finding }) => ({
      ...finding,
      checkedViewports: checkedViewports(finding, heuristicGroup, coverage),
    })),
  );

  // All or nothing: a half-merged audit would show some duplicates as separate problems.
  await ctx.db.transaction(async (tx) => {
    for (const { id, duplicateOfId, priority } of results) {
      await tx.update(findings).set({ duplicateOfId, priority }).where(eq(findings.id, id));
    }
  });
}
