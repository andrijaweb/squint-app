import { captures } from "@squint/db";
import { VIEWPORTS } from "@squint/shared";
import { runCapture } from "../capture/run-capture";
import type { StageContext } from "./run-audit";

/** Runs the capture and stores one `captures` row per viewport. */
export async function captureStage(ctx: StageContext): Promise<void> {
  await ctx.reportSubsteps(0, VIEWPORTS.length);

  const output = await runCapture(
    { auditId: ctx.auditId, url: ctx.url },
    { storage: ctx.storage, onViewportDone: (done, total) => ctx.reportSubsteps(done, total) },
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
}
