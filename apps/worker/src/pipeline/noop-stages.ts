import type { PipelineStage } from "@squint/shared";
import type { StageContext } from "./run-audit";

// Placeholders for stages that are not built yet: they only wait a moment, so the progress
// UI can be seen moving. Each one is replaced by its real module in a later milestone.

const STAGE_DELAY_MS = 1500;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const noopStages: Record<
  Exclude<PipelineStage, "capturing" | "checking" | "evaluating">,
  (ctx: StageContext) => Promise<void>
> = {
  async merging() {
    await sleep(STAGE_DELAY_MS);
  },
};
