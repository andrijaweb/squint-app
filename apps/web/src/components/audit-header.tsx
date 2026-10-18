import { ChevronLeftIcon, ExternalLinkIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { auditDateTime, splitUrl } from "@/lib/audit-list";
import type { AuditProgress } from "@/lib/audits";
import { messages } from "@/lib/messages";
import { formatElapsed } from "@/lib/progress";

const t = messages.auditPage;

/** The top of the audit page: back to the list, the site, when it ran, and actions. */
export function AuditHeader({
  progress,
  actions,
}: {
  progress: AuditProgress;
  actions?: ReactNode;
}) {
  const { host } = splitUrl(progress.url);
  const started = new Date(progress.createdAt);
  const duration =
    progress.finishedAt === null
      ? null
      : formatElapsed(Date.parse(progress.finishedAt) - started.getTime());
  const meta =
    duration === null
      ? t.started(auditDateTime(started))
      : progress.status === "failed"
        ? t.stopped(auditDateTime(started), duration)
        : t.analyzed(auditDateTime(started), duration);

  return (
    <div className="flex flex-col gap-4">
      <Link
        href="/dashboard"
        className="inline-flex h-11 items-center gap-2 self-start rounded-lg text-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <ChevronLeftIcon aria-hidden className="size-4" />
        {messages.audit.backToDashboard}
      </Link>
      <div className="flex flex-col gap-6 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
        <div className="flex min-w-0 gap-4">
          <span
            aria-hidden
            className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-neutral-bg text-xl font-semibold text-primary"
          >
            {host.charAt(0).toUpperCase()}
          </span>
          <div className="flex min-w-0 flex-col">
            <h1 className="text-2xl font-semibold tracking-[-0.01em] break-words sm:text-3xl">
              {host}
            </h1>
            {/* min-h-11: a link on its own line must be a 44 px target. */}
            <a
              href={progress.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-2 self-start rounded-sm font-mono text-sm break-all text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {progress.url}
              <ExternalLinkIcon aria-hidden className="size-4 shrink-0" />
              <span className="sr-only">({t.openSite})</span>
            </a>
            <p className="text-sm text-muted-foreground">{meta}</p>
          </div>
        </div>
        {actions}
      </div>
    </div>
  );
}
