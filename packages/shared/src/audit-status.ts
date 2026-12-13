import { z } from "zod";

export const PIPELINE_STAGES = ["capturing", "checking", "evaluating", "merging"] as const;
export const pipelineStageSchema = z.enum(PIPELINE_STAGES);
export type PipelineStage = z.infer<typeof pipelineStageSchema>;

export const AUDIT_STATUSES = ["queued", ...PIPELINE_STAGES, "done", "failed"] as const;
export const auditStatusSchema = z.enum(AUDIT_STATUSES);
export type AuditStatus = z.infer<typeof auditStatusSchema>;

const HAPPY_PATH: readonly AuditStatus[] = ["queued", ...PIPELINE_STAGES, "done"];

export function isFinalStatus(status: AuditStatus): boolean {
  return status === "done" || status === "failed";
}

// Status moves forward one step at a time; any unfinished audit can fail.
export function canTransition(from: AuditStatus, to: AuditStatus): boolean {
  if (isFinalStatus(from)) return false;
  if (to === "failed") return true;
  return HAPPY_PATH.indexOf(to) === HAPPY_PATH.indexOf(from) + 1;
}
