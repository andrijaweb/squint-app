import { PIPELINE_STAGES, type AuditStatus, type PipelineStage } from "@squint/shared";

/** Rows of the progress list: waiting in the queue, then every pipeline stage. */
export const PROGRESS_STEPS = ["queued", ...PIPELINE_STAGES] as const;
export type ProgressStep = (typeof PROGRESS_STEPS)[number];
export type StepState = "done" | "current" | "pending" | "failed";

/**
 * State of every step, derived only from stored facts: the audit status and the stages
 * the worker recorded. A failed audit failed in the last stage it entered, or while
 * still queued if it never entered one.
 */
export function stepStates(
  status: AuditStatus,
  stages: readonly { stage: PipelineStage }[],
): { step: ProgressStep; state: StepState }[] {
  let active: number;
  if (status === "done") {
    active = PROGRESS_STEPS.length;
  } else if (status === "failed") {
    const entered = stages.map((s) => PROGRESS_STEPS.indexOf(s.stage));
    active = Math.max(0, ...entered);
  } else {
    active = PROGRESS_STEPS.indexOf(status);
  }

  return PROGRESS_STEPS.map((step, index) => {
    if (index < active) return { step, state: "done" };
    if (index > active) return { step, state: "pending" };
    return { step, state: status === "failed" ? "failed" : "current" };
  });
}

/** Formats a duration as m:ss, or h:mm:ss from one hour up. */
export function formatElapsed(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}`
    : `${minutes}:${seconds}`;
}

/**
 * How long each step took, in ms, from the stored timestamps only. The queue wait lasts
 * until the first stage started. A stage still running has no duration; a stage that
 * failed lasted until the audit ended. Null means unknown.
 */
export function stepDurations(
  createdAt: string,
  stages: readonly { stage: PipelineStage; startedAt: string; finishedAt: string | null }[],
  auditFinishedAt: string | null,
): Record<ProgressStep, number | null> {
  const durations = Object.fromEntries(PROGRESS_STEPS.map((step) => [step, null])) as Record<
    ProgressStep,
    number | null
  >;
  const first = stages[0];
  if (first) durations.queued = Date.parse(first.startedAt) - Date.parse(createdAt);
  for (const { stage, startedAt, finishedAt } of stages) {
    const end = finishedAt ?? auditFinishedAt;
    if (end) durations[stage] = Math.max(0, Date.parse(end) - Date.parse(startedAt));
  }
  return durations;
}
