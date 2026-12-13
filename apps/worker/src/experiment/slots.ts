import type { AuditStatus } from "@squint/shared";

// One repetition of one target
export interface Slot {
  targetId: string;
  rep: number;
}

export interface SlotAttempt extends Slot {
  complete: boolean;
}

// So a page that always fails cannot use up the day's AI quota.
export const MAX_ATTEMPTS_PER_SLOT = 2;

export interface SlotPlan {
  // rep 1 of every target, then rep 2, ...
  pending: Slot[];
  givenUp: Slot[];
  completed: number;
}

// Repetition by repetition, so every target has the same number of runs when the quota runs out.
export function planSlots(targetIds: string[], reps: number, attempts: SlotAttempt[]): SlotPlan {
  const plan: SlotPlan = { pending: [], givenUp: [], completed: 0 };
  for (let rep = 1; rep <= reps; rep += 1) {
    for (const targetId of targetIds) {
      const tried = attempts.filter((a) => a.targetId === targetId && a.rep === rep);
      if (tried.some((a) => a.complete)) plan.completed += 1;
      else if (tried.length >= MAX_ATTEMPTS_PER_SLOT) plan.givenUp.push({ targetId, rep });
      else plan.pending.push({ targetId, rep });
    }
  }
  return plan;
}

export interface RunOutcome {
  status: AuditStatus;
  aiCallsOk: number;
  aiCallsFailed: number;
}

// A run counts only if the audit finished and every AI call succeeded; a missing heuristic
// group would look like instability.
export function isCompleteRun(outcome: RunOutcome, expectedAiCalls: number): boolean {
  return (
    outcome.status === "done" &&
    outcome.aiCallsFailed === 0 &&
    outcome.aiCallsOk === expectedAiCalls
  );
}

export interface ExplainedOutcome extends RunOutcome {
  auditError: string | null;
  firstAiError: string | null;
}

// After a failed AI call (usually the quota) or a failed audit, the runner stops;
// the next `run` retries.
export function stopReason(outcome: ExplainedOutcome): string | null {
  if (outcome.status === "failed") return `the audit failed: ${outcome.auditError ?? "no error"}`;
  if (outcome.aiCallsFailed > 0) return `an AI call failed: ${outcome.firstAiError ?? "no error"}`;
  return null;
}
