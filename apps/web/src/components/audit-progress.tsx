"use client";

import { isFinalStatus } from "@squint/shared";
import { CheckIcon, CircleIcon, LoaderCircleIcon, XIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { AiFindings } from "@/components/ai-findings";
import { AuditFindings } from "@/components/audit-findings";
import { AuditReport } from "@/components/audit-report";
import { AuditScreenshots } from "@/components/audit-screenshots";
import { LighthouseScores } from "@/components/lighthouse-scores";
import type { AuditProgress } from "@/lib/audits";
import { messages } from "@/lib/messages";
import { formatElapsed, stepStates, type StepState } from "@/lib/progress";
import { isMerged } from "@/lib/report";
import { cn } from "@/lib/utils";

const t = messages.audit;
const POLL_INTERVAL_MS = 2000;

/**
 * Progress of one audit. Shows only what is actually known: the full list of steps,
 * a substep counter when the worker reports one, and elapsed time. No percentage and
 * no time estimate (see docs/decisions.md).
 */
export function AuditProgressView({ initial }: { initial: AuditProgress }) {
  const [progress, setProgress] = useState(initial);
  const [pollFailed, setPollFailed] = useState(false);
  const final = isFinalStatus(progress.status);

  useEffect(() => {
    if (final) return;
    const timer = setInterval(() => {
      fetch(`/api/audits/${progress.id}`, { cache: "no-store" })
        .then(async (response) => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          setProgress((await response.json()) as AuditProgress);
          setPollFailed(false);
        })
        .catch(() => setPollFailed(true));
    }, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [final, progress.id]);

  const elapsedMs = useElapsedMs(progress);
  const steps = stepStates(progress.status, progress.stages);
  const failedStep = steps.find((s) => s.state === "failed")?.step;
  // Findings are written at the end of the checking stage; before that "none" would be untrue.
  const rulesFinished =
    progress.findings.some((finding) => finding.source === "rule") ||
    steps.some(({ step, state }) => step === "checking" && state === "done");
  // Merged findings have priorities; audits made before the merge stage keep the two lists.
  const merged = isMerged(progress.findings);

  return (
    <div className="grid gap-6">
      <div className="grid gap-1">
        <h1 className="text-2xl font-semibold">{t.progressTitle}</h1>
        <p className="break-all text-muted-foreground">{progress.url}</p>
      </div>

      <ol className="grid gap-3" aria-label={t.progressTitle}>
        {steps.map(({ step, state }) => (
          <li key={step} className="flex items-center gap-3">
            <StepIcon state={state} />
            <span
              className={cn(
                state === "pending" && "text-muted-foreground",
                state === "current" && "font-medium",
                state === "failed" && "font-medium text-destructive",
              )}
            >
              {t.steps[step]}
              {state === "current" && progress.substepTotal !== null && (
                <span className="tabular-nums">
                  {" "}
                  ({progress.substepDone ?? 0}/{progress.substepTotal})
                </span>
              )}
              <span className="sr-only"> ({t.stepStates[state]})</span>
            </span>
          </li>
        ))}
      </ol>

      <p className="text-sm text-muted-foreground">
        {t.elapsed}:{" "}
        <span className="tabular-nums">{elapsedMs === null ? "–" : formatElapsed(elapsedMs)}</span>
      </p>

      <div aria-live="polite" className="grid gap-1 text-sm">
        {progress.status === "done" && <p className="font-medium">{t.done}</p>}
        {progress.status === "failed" && failedStep && (
          <>
            <p className="font-medium text-destructive">{t.failedIn(t.steps[failedStep])}</p>
            {/* Audits that failed before error codes existed have none; no guessing for them. */}
            {progress.errorCode && <p>{t.errors[progress.errorCode]}</p>}
            {/* The technical message is kept for debugging, folded away for everyone else. */}
            {progress.error && (
              <details className="text-muted-foreground">
                <summary className="cursor-pointer">{t.technicalDetails}</summary>
                <p className="mt-1 break-words">{progress.error}</p>
              </details>
            )}
          </>
        )}
        {pollFailed && <p className="text-muted-foreground">{t.pollError}</p>}
      </div>

      {merged && <AuditReport findings={progress.findings} ai={progress.ai} />}
      {progress.lighthouse && <LighthouseScores lighthouse={progress.lighthouse} />}
      {!merged && rulesFinished && <AuditFindings findings={progress.findings} />}
      {/* Shown from the first stored call, so findings appear while the other calls run. */}
      {!merged && progress.ai && <AiFindings ai={progress.ai} findings={progress.findings} />}
      {progress.captures.length > 0 && <AuditScreenshots captures={progress.captures} />}
    </div>
  );
}

function StepIcon({ state }: { state: StepState }) {
  const className = "size-5 shrink-0";
  switch (state) {
    case "done":
      return <CheckIcon aria-hidden className={cn(className, "text-primary")} />;
    case "current":
      return <LoaderCircleIcon aria-hidden className={cn(className, "animate-spin")} />;
    case "failed":
      return <XIcon aria-hidden className={cn(className, "text-destructive")} />;
    case "pending":
      return <CircleIcon aria-hidden className={cn(className, "text-muted-foreground/50")} />;
  }
}

/**
 * Time since the audit was created, ticking every second until it finishes. It starts
 * as null so the server-rendered HTML does not depend on the clock, and it corrects for
 * a browser clock that differs from the server's.
 */
function useElapsedMs(progress: AuditProgress): number | null {
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);
  const { createdAt, finishedAt, serverTime } = progress;

  useEffect(() => {
    const clockOffset = Date.parse(serverTime) - Date.now();
    const update = () => {
      const end = finishedAt ? Date.parse(finishedAt) : Date.now() + clockOffset;
      setElapsedMs(Math.max(0, end - Date.parse(createdAt)));
    };
    const first = setTimeout(update, 0);
    const timer = finishedAt ? undefined : setInterval(update, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [createdAt, finishedAt, serverTime]);

  return elapsedMs;
}
