import type { PipelineStage } from "@squint/shared";
import { auditFileKey } from "@squint/storage";
import type { StageContext } from "./run-audit";

// Walking skeleton: every stage only waits a moment, so the progress UI can be seen
// moving. Each function is replaced by the real stage module in later milestones.

const STAGE_DELAY_MS = 1500;
const EVALUATING_SUBSTEPS = 6;
const SUBSTEP_DELAY_MS = 700;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const noopStages: Record<PipelineStage, (ctx: StageContext) => Promise<void>> = {
  async capturing(ctx) {
    await sleep(STAGE_DELAY_MS);
    // Proves the storage wiring end to end: the web app can serve this file to the owner.
    const placeholder = { url: ctx.url, note: "no-op capture placeholder" };
    await ctx.storage.put(
      auditFileKey(ctx.auditId, "capture/placeholder.json"),
      Buffer.from(JSON.stringify(placeholder, null, 2)),
    );
  },

  async checking() {
    await sleep(STAGE_DELAY_MS);
  },

  async evaluating(ctx) {
    await ctx.reportSubsteps(0, EVALUATING_SUBSTEPS);
    for (let done = 1; done <= EVALUATING_SUBSTEPS; done++) {
      await sleep(SUBSTEP_DELAY_MS);
      await ctx.reportSubsteps(done, EVALUATING_SUBSTEPS);
    }
  },

  async merging() {
    await sleep(STAGE_DELAY_MS);
  },
};
