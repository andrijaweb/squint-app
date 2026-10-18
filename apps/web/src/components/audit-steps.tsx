import { CheckIcon, LoaderCircleIcon, XIcon } from "lucide-react";
import type { AuditProgress } from "@/lib/audits";
import { messages } from "@/lib/messages";
import { formatElapsed, stepDurations, stepStates, type ProgressStep } from "@/lib/progress";
import { cn } from "@/lib/utils";

const t = messages.auditPage;

/**
 * The steps of an audit with what is known about each: how long a finished step took, the
 * substep of the current one. Only stored facts: no percentage and no time estimate
 * (docs/decisions.md).
 */
export function AuditSteps({ progress }: { progress: AuditProgress }) {
  const states = stepStates(progress.status, progress.stages);
  const durations = stepDurations(progress.createdAt, progress.stages, progress.finishedAt);
  const failed = progress.status === "failed";

  function info(step: ProgressStep, state: (typeof states)[number]["state"]): string {
    const duration = durations[step];
    switch (state) {
      case "done":
        if (duration === null) return "";
        return duration < 1000 ? t.stepUnderSecond : t.stepDone(formatElapsed(duration));
      case "current":
        return progress.substepTotal === null
          ? t.stepRunning
          : t.stepPart(progress.substepDone ?? 0, progress.substepTotal);
      case "failed":
        return duration === null ? "" : t.stepFailed(formatElapsed(duration));
      case "pending":
        return failed ? t.stepNotRun : t.stepNext;
    }
  }

  return (
    <ol aria-label={t.stepsLabel} className="flex flex-col">
      {states.map(({ step, state }, index) => (
        <li key={step} className="flex gap-4">
          <div className="flex flex-col items-center">
            <span
              aria-hidden
              className={cn(
                "flex size-8 shrink-0 items-center justify-center rounded-full",
                state === "done" && "bg-primary text-primary-foreground",
                state === "current" && "border-2 border-primary text-primary",
                state === "failed" && "bg-danger text-primary-foreground",
                state === "pending" && "border-2 border-border",
              )}
            >
              {state === "done" && <CheckIcon className="size-4" strokeWidth={3} />}
              {state === "current" && (
                <LoaderCircleIcon
                  className="size-4 animate-spin motion-reduce:animate-none"
                  strokeWidth={3}
                />
              )}
              {state === "failed" && <XIcon className="size-4" strokeWidth={3} />}
            </span>
            {index < states.length - 1 && (
              <span
                aria-hidden
                className={cn(
                  "min-h-4 w-0.5 flex-1",
                  state === "done" ? "bg-primary" : "bg-border",
                )}
              />
            )}
          </div>
          <div className="flex flex-col pb-4">
            <span
              className={cn(
                state === "current" && "font-semibold",
                state === "failed" && "font-semibold text-danger",
                state === "pending" && "text-muted-foreground",
              )}
            >
              {t.steps[step]}
              <span className="sr-only"> ({messages.audit.stepStates[state]})</span>
            </span>
            <span
              className={cn(
                "text-sm tabular-nums",
                state === "failed" ? "text-danger" : "text-muted-foreground",
              )}
            >
              {info(step, state)}
            </span>
          </div>
        </li>
      ))}
    </ol>
  );
}
