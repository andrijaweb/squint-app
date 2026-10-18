import type { AuditStatus } from "@squint/shared";

/** One repetition of one target: the unit the runner schedules. */
export interface Slot {
  targetId: string;
  rep: number;
}

/** An audit already run for a slot, complete or not. */
export interface SlotAttempt extends Slot {
  complete: boolean;
}

/**
 * A slot whose audit did not complete is tried again by the next `run`, but at most this
 * many times in total, so a page that always fails cannot use up the day's AI quota.
 */
export const MAX_ATTEMPTS_PER_SLOT = 2;

export interface SlotPlan {
  /** Slots still to run, repetition by repetition: rep 1 of every target, then rep 2, … */
  pending: Slot[];
  /** Slots that failed MAX_ATTEMPTS_PER_SLOT times; reported, not run again. */
  givenUp: Slot[];
  completed: number;
}

/**
 * Decides what the runner does next. Repetition by repetition rather than target by target:
 * when the daily quota runs out halfway, every target has the same number of runs.
 */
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

/** What is known about a finished audit for deciding whether its run counts. */
export interface RunOutcome {
  status: AuditStatus;
  aiCallsOk: number;
  aiCallsFailed: number;
}

/**
 * A run counts for the results only if the audit finished and every AI call succeeded. An
 * audit with a failed call still has valid rule findings, but its AI findings would be
 * missing a heuristic group, which would look like instability.
 */
export function isCompleteRun(outcome: RunOutcome, expectedAiCalls: number): boolean {
  return (
    outcome.status === "done" &&
    outcome.aiCallsFailed === 0 &&
    outcome.aiCallsOk === expectedAiCalls
  );
}

/** A finished audit with the errors that explain it, for stopReason(). */
export interface ExplainedOutcome extends RunOutcome {
  /** The audit's error code and message when it failed. */
  auditError: string | null;
  /** The first failed AI call's error. */
  firstAiError: string | null;
}

/**
 * Why the runner stops after this audit, or null to go on. A failed AI call usually means the
 * day's quota is used up; a failed audit means something is wrong with the page or the
 * machine (in E1 the browser could no longer start). Either way the next audits would most
 * likely fail too and use up their attempts, so the runner stops and the next `run` retries.
 */
export function stopReason(outcome: ExplainedOutcome): string | null {
  if (outcome.status === "failed") return `the audit failed: ${outcome.auditError ?? "no error"}`;
  if (outcome.aiCallsFailed > 0) return `an AI call failed: ${outcome.firstAiError ?? "no error"}`;
  return null;
}
