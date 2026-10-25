import { captures, lighthouseRuns } from "@squint/db";
import { runCapture } from "../capture/run-capture";
import type { StageContext } from "./run-audit";

/** Runs the capture and stores one `captures` row per viewport plus the Lighthouse run. */
export async function captureStage(ctx: StageContext): Promise<void> {
  const output = await runCapture(
    { auditId: ctx.auditId, url: ctx.url },
    {
      storage: ctx.storage,
      onProgress: (done, total) => ctx.reportSubsteps(done, total),
      allowPrivateUrls: ctx.allowPrivateUrls,
    },
  );

  await ctx.db.insert(captures).values(
    output.captures.map((capture) => ({
      auditId: ctx.auditId,
      viewportWidth: capture.viewport.width,
      viewportHeight: capture.viewport.height,
      finalUrl: capture.finalUrl,
      httpStatus: capture.httpStatus,
      pageHeight: capture.pageHeight,
      capturedHeight: capture.capturedHeight,
      screenshotKey: capture.screenshotKey,
      segmentKeys: capture.segmentKeys,
      domSummaryKey: capture.domSummaryKey,
      axeReportKey: capture.axeReportKey,
      elementCount: capture.elementCount,
      loadMs: capture.loadMs,
      warnings: capture.warnings,
    })),
  );

  if (output.lighthouse) {
    await ctx.db.insert(lighthouseRuns).values({ auditId: ctx.auditId, ...output.lighthouse });
  }
}
