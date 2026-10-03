import type { PipelineStage } from "@squint/shared";
import type { StageContext } from "./run-audit";

// Placeholders for stages that are not built yet: they only wait a moment, so the progress
// UI can be seen moving. Each one is replaced by its real module in a later milestone.

const STAGE_DELAY_MS = 1500;
const EVALUATING_SUBSTEPS = 6;
const SUBSTEP_DELAY_MS = 700;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const noopStages: Record<
  Exclude<PipelineStage, "capturing">,
  (ctx: StageContext) => Promise<void>
> = {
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
