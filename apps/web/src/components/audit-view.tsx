"use client";

import { isFinalStatus } from "@squint/shared";
import { CircleAlertIcon, DownloadIcon, InfoIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AiFindings } from "@/components/ai-findings";
import { AuditFindings } from "@/components/audit-findings";
import { AuditHeader } from "@/components/audit-header";
import { AuditReport } from "@/components/audit-report";
import { AuditScreenshots } from "@/components/audit-screenshots";
import { AuditSteps } from "@/components/audit-steps";
import { LighthouseScores } from "@/components/lighthouse-scores";
import { RerunButton } from "@/components/rerun-button";
import { Button, buttonVariants } from "@/components/ui/button";
import type { AuditProgress } from "@/lib/audits";
import { messages } from "@/lib/messages";
import { formatElapsed, stepStates } from "@/lib/progress";
import { deviceOf, isMerged } from "@/lib/report";

const t = messages.auditPage;
const POLL_INTERVAL_MS = 2000;

/** While the audit runs: its steps and elapsed time, and what is already known. */
function Running({ progress, elapsedMs }: { progress: AuditProgress; elapsedMs: number | null }) {
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
      <section
        aria-labelledby="running"
        className="flex flex-col gap-6 rounded-xl border p-4 sm:p-6"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 id="running" className="text-xl font-semibold">
              {t.runningTitle}
            </h2>
            <p className="text-sm text-muted-foreground">{t.autoRefresh}</p>
          </div>
          <p className="flex flex-col items-end">
            <span className="text-xs text-muted-foreground">{t.elapsed}</span>
            <span className="text-3xl font-semibold tabular-nums">
              {elapsedMs === null ? "0:00" : formatElapsed(elapsedMs)}
            </span>
          </p>
        </div>
        <AuditSteps progress={progress} />
        <p className="flex items-start gap-2 border-t pt-4 text-sm text-muted-foreground">
          <InfoIcon aria-hidden className="size-5 shrink-0" />
          {t.canLeave}
        </p>
      </section>

      <section aria-labelledby="so-far" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="so-far" className="text-xl font-semibold">
            {t.soFarTitle}
          </h2>
          <p className="text-sm text-muted-foreground">{t.soFarNote}</p>
        </div>
        {progress.captures.length > 0 && (
          <div className="flex flex-col gap-3 rounded-xl border p-4">
            <h3 className="text-sm font-medium">{messages.screenshots.title}</h3>
            <div className="flex items-start gap-4">
              {progress.captures.map((capture) => (
                // Each preview is as wide, relative to the others, as its screen.
                <figure
                  key={capture.viewportWidth}
                  className="flex min-w-0 flex-col gap-2"
                  style={{ flex: `${capture.viewportWidth} 1 0` }}
                >
                  <div className="h-60 overflow-hidden rounded-lg border">
                    <Image
                      src={capture.screenshotUrl}
                      alt={messages.auditPage.viewer.alt(
                        messages.dashboard.devices[deviceOf(capture.viewportWidth)],
                      )}
                      width={capture.viewportWidth}
                      height={capture.capturedHeight}
                      unoptimized
                      className="block h-auto w-full"
                    />
                  </div>
                  <figcaption className="text-xs text-muted-foreground">
                    {messages.dashboard.devices[deviceOf(capture.viewportWidth)]}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        )}
        {progress.lighthouse && <LighthouseScores lighthouse={progress.lighthouse} />}
      </section>
    </div>
  );
}

/** A failed audit: where and why, a way to run it again, and the steps. */
function Failed({ progress }: { progress: AuditProgress }) {
  const failedStep = stepStates(progress.status, progress.stages).find(
    (s) => s.state === "failed",
  )?.step;
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start">
      <section
        aria-labelledby="failed"
        className="flex flex-col gap-4 rounded-xl border border-danger-border bg-danger-bg p-4 sm:p-6"
      >
        <div className="flex items-start gap-3 text-danger">
          <CircleAlertIcon aria-hidden className="size-6 shrink-0" />
          <h2 id="failed" className="text-xl font-semibold">
            {failedStep ? t.failedTitle(t.steps[failedStep]) : messages.audit.statuses.failed}
          </h2>
        </div>
        {/* Audits that failed before error codes existed have none; no guessing for them. */}
        {progress.errorCode && <p>{messages.audit.errors[progress.errorCode]}</p>}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <RerunButton url={progress.url} label={t.retry} variant="default" />
          <Link href="/dashboard" className={buttonVariants({ variant: "outline" })}>
            {messages.audit.backToDashboard}
          </Link>
        </div>
        {progress.error && (
          <details className="text-sm text-muted-foreground">
            <summary className="cursor-pointer py-3">{messages.audit.technicalDetails}</summary>
            <p className="font-mono text-xs break-words">{progress.error}</p>
          </details>
        )}
      </section>
      <section aria-label={t.stepsLabel} className="rounded-xl border p-4 sm:p-6">
        <AuditSteps progress={progress} />
      </section>
    </div>
  );
}

/** Audits made before the merge stage: the lists they were made with. */
function Legacy({ progress }: { progress: AuditProgress }) {
  const rulesFinished = progress.findings.some((finding) => finding.source === "rule");
  return (
    <div className="flex flex-col gap-8">
      {progress.lighthouse && <LighthouseScores lighthouse={progress.lighthouse} />}
      {rulesFinished && <AuditFindings findings={progress.findings} />}
      {progress.ai && <AiFindings ai={progress.ai} findings={progress.findings} />}
      {progress.captures.length > 0 && <AuditScreenshots captures={progress.captures} />}
    </div>
  );
}

/**
 * The audit page. It polls GET /api/audits/:id every 2 s until the audit is finished and
 * shows one of four views: running, failed, the report, or the old lists for audits made
 * before the merge stage.
 */
export function AuditView({ initial }: { initial: AuditProgress }) {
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
  const view =
    progress.status === "failed"
      ? "failed"
      : progress.status !== "done"
        ? "running"
        : isMerged(progress.findings)
          ? "report"
          : "legacy";

  return (
    <div className="flex flex-col gap-8">
      <AuditHeader
        progress={progress}
        actions={
          view === "report" || view === "legacy" ? (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
              <RerunButton url={progress.url} label={t.rerun} variant="outline" />
              {/* The PDF report is a later milestone; the button is shown but not active yet. */}
              <Button type="button" disabled title={t.pdfSoon}>
                <DownloadIcon aria-hidden />
                {t.pdf}
              </Button>
            </div>
          ) : undefined
        }
      />
      {/* Announces the end of a running audit to screen readers. */}
      <p aria-live="polite" className="sr-only">
        {view === "report" || view === "legacy" ? messages.audit.done : ""}
      </p>
      {pollFailed && (
        <p role="status" className="text-sm text-muted-foreground">
          {messages.audit.pollError}
        </p>
      )}
      {view === "running" && <Running progress={progress} elapsedMs={elapsedMs} />}
      {view === "failed" && <Failed progress={progress} />}
      {view === "report" && <AuditReport progress={progress} />}
      {view === "legacy" && <Legacy progress={progress} />}
    </div>
  );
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
