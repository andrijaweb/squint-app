import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  ClockIcon,
  LoaderCircleIcon,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AuditRowMenu } from "@/components/audit-row-menu";
import { AuditSearch } from "@/components/audit-search";
import { PageJump } from "@/components/page-jump";
import { buttonVariants } from "@/components/ui/button";
import {
  auditDateLabel,
  listHref,
  PAGE_SIZE,
  pageCount,
  pageHref,
  splitUrl,
  STATUS_FILTERS,
  type ListParams,
} from "@/lib/audit-list";
import type { AuditList, AuditListRow } from "@/lib/audits";
import { messages } from "@/lib/messages";
import { cn } from "@/lib/utils";

const t = messages.dashboard;

type BadgeKind = keyof typeof t.badges;

function badgeKind(status: AuditListRow["status"]): BadgeKind {
  if (status === "done" || status === "failed" || status === "queued") return status;
  return "running";
}

const BADGES: Record<BadgeKind, { className: string; Icon: typeof CheckIcon }> = {
  queued: { className: "bg-neutral-bg text-neutral", Icon: ClockIcon },
  running: { className: "bg-brand-panel-muted/40 text-brand-panel", Icon: LoaderCircleIcon },
  done: { className: "bg-neutral-bg text-neutral", Icon: CheckIcon },
  failed: { className: "bg-danger-bg text-danger", Icon: CircleAlertIcon },
};

// Only priority is colored (docs/design-system.md); a zero is not a warning, so it is not.
const PRIORITIES = [
  { label: t.columns.high, dot: "bg-danger-border", chip: "bg-danger-bg text-danger" },
  { label: t.columns.medium, dot: "bg-warning-border", chip: "bg-warning-bg text-warning" },
  { label: t.columns.low, dot: "bg-neutral-border", chip: "bg-neutral-bg text-neutral" },
];

function StatusBadge({ status }: { status: AuditListRow["status"] }) {
  const kind = badgeKind(status);
  const { className, Icon } = BADGES[kind];
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-md px-2 text-xs font-medium",
        className,
      )}
    >
      <Icon
        aria-hidden
        className={cn("size-4", kind === "running" && "animate-spin motion-reduce:animate-none")}
      />
      {t.badges[kind]}
    </span>
  );
}

/** The current stage of a running audit, or why a failed one failed. */
function statusNote(row: AuditListRow): string | null {
  if (row.status === "failed") return row.errorCode ? t.errorsShort[row.errorCode] : null;
  if (row.status === "queued" || row.status === "done") return null;
  const substep = row.substepTotal === null ? "" : ` (${row.substepDone ?? 0}/${row.substepTotal})`;
  return `${messages.audit.statuses[row.status]}${substep}`;
}

function SiteLetter({ host }: { host: string }) {
  return (
    <span
      aria-hidden
      className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-neutral-bg font-semibold text-primary"
    >
      {host.charAt(0).toUpperCase()}
    </span>
  );
}

/**
 * The link that opens the report: the host and the path, which together are 44 px tall
 * (Squint measures the link itself, not its ::after). The ::after covers the whole row or
 * card, so a click anywhere opens the report while the keyboard reaches one link per audit.
 */
function ReportLink({
  id,
  host,
  path,
  rounded,
}: {
  id: string;
  host: string;
  path: string;
  rounded?: boolean;
}) {
  return (
    <Link
      href={`/audits/${id}`}
      className={cn(
        "flex min-w-0 flex-1 flex-col after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2",
        rounded && "after:rounded-xl",
      )}
    >
      <span className="truncate font-medium">{host}</span>
      <span className="truncate font-mono text-sm text-muted-foreground">{path}</span>
    </Link>
  );
}

// The table's pagination (from 1024 px, a mouse layout) is 36 px tall with 14 px text, so it
// stays quieter than the rows above it; the cards' pagination keeps the 44 px touch targets.
const compactPageLink = "h-9 px-3 text-sm [&_svg:not([class*='size-'])]:size-4";

function PageLink({
  href,
  compact,
  children,
}: {
  href: string | null;
  compact: boolean;
  children: ReactNode;
}) {
  const className = cn(
    buttonVariants({ variant: "outline" }),
    compact ? compactPageLink : "flex-1 sm:flex-none",
  );
  if (href === null) {
    return (
      <span aria-disabled="true" className={cn(className, "pointer-events-none opacity-50")}>
        {children}
      </span>
    );
  }
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

const previousLink = (page: number, params: ListParams, compact = false) => (
  <PageLink href={page > 1 ? pageHref(params, page - 1) : null} compact={compact}>
    <ChevronLeftIcon aria-hidden />
    {t.previous}
  </PageLink>
);

const nextLink = (page: number, pages: number, params: ListParams, compact = false) => (
  <PageLink href={page < pages ? pageHref(params, page + 1) : null} compact={compact}>
    {t.next}
    <ChevronRightIcon aria-hidden />
  </PageLink>
);

function Toolbar({ list, params }: { list: AuditList; params: ListParams }) {
  return (
    <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
      <AuditSearch params={params} />
      <nav aria-label={t.filterLabel} className="max-w-full overflow-x-auto">
        <div className="inline-flex gap-1 rounded-lg bg-muted p-1">
          {STATUS_FILTERS.map((filter) => {
            const active = filter === params.status;
            return (
              <Link
                key={filter}
                href={listHref(params, { status: filter, page: 1 })}
                scroll={false}
                aria-current={active ? "page" : undefined}
                // 44 px on phones (touch targets), 36 px from 640 px up to line up with the search.
                className={cn(
                  "inline-flex h-11 items-center gap-2 rounded-md px-3 text-sm font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-2 sm:h-9",
                  active
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t.filters[filter]}
                <span className="text-xs text-muted-foreground tabular-nums">
                  {list.filterCounts[filter]}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

function PriorityChips({ counts }: { counts: [number, number, number] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {PRIORITIES.map((priority, index) => {
        const count = counts[index] ?? 0;
        return (
          <span
            key={priority.label}
            className={cn(
              "inline-flex h-6 items-center gap-2 rounded-md px-2 text-xs font-medium tabular-nums",
              count === 0 ? "bg-muted text-muted-foreground" : priority.chip,
            )}
          >
            <span
              aria-hidden
              className={cn("size-2 rounded-full", count === 0 ? "bg-border" : priority.dot)}
            />
            {priority.label} {count}
          </span>
        );
      })}
    </div>
  );
}

/**
 * The user's audits on the start page: a table from 1024 px up, cards below it, with
 * search, a status filter and pages of 10 (all kept in the address).
 */
export function AuditTable({
  list,
  params,
  now,
}: {
  list: AuditList;
  params: ListParams;
  now: Date;
}) {
  const total = list.filterCounts[params.status];
  const pages = pageCount(total);
  const from = total === 0 ? 0 : (list.page - 1) * PAGE_SIZE + 1;
  const to = Math.min(list.page * PAGE_SIZE, total);
  const pageParams = { ...params, page: list.page };
  const noAuditsYet = list.filterCounts.all === 0 && params.query === "";

  const rows = list.rows.map((row) => ({
    row,
    ...splitUrl(row.url),
    note: statusNote(row),
    date: auditDateLabel(row.createdAt, now),
  }));

  return (
    <section
      aria-labelledby="audits"
      className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-4 pt-12 pb-16 sm:px-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h2 id="audits" className="text-xl font-semibold">
            {t.listTitle}
          </h2>
          {!noAuditsYet && (
            // A live region: screen readers hear the new count when a search changes it.
            <span
              aria-live="polite"
              className="inline-flex h-6 items-center rounded-md bg-neutral-bg px-2 text-xs font-medium text-neutral tabular-nums"
            >
              {list.filterCounts.all}
              <span className="sr-only"> {t.auditsWord(list.filterCounts.all)}</span>
            </span>
          )}
        </div>
        {!noAuditsYet && <Toolbar list={list} params={pageParams} />}
      </div>

      {noAuditsYet ? (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-input px-6 py-12 text-center">
          <svg aria-hidden viewBox="0 0 32 32" className="size-12">
            <rect width="32" height="32" rx="8" className="fill-neutral-bg" />
            <g className="fill-neutral-border stroke-neutral-border">
              <path d="M6.5 15h8M17.5 15h8" strokeWidth="2" strokeLinecap="round" />
              <path d="M7.5 15h6a3 3 0 0 1-6 0ZM18.5 15h6a3 3 0 0 1-6 0Z" strokeWidth="0" />
            </g>
          </svg>
          <div className="flex max-w-[480px] flex-col gap-1">
            <p className="font-medium">{t.empty.title}</p>
            <p className="text-sm text-muted-foreground">{t.empty.text}</p>
          </div>
        </div>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-input px-6 py-12 text-center">
          <div className="flex max-w-[480px] flex-col gap-1">
            <p className="font-medium">{t.noResults.title}</p>
            <p className="text-sm text-muted-foreground">{t.noResults.text}</p>
          </div>
          <Link href="/dashboard" className={buttonVariants({ variant: "outline" })}>
            {t.noResults.showAll}
          </Link>
        </div>
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-xl border lg:block">
            <table className="w-full table-fixed border-collapse text-left">
              <caption className="sr-only">{t.listTitle}</caption>
              <colgroup>
                <col />
                <col className="w-[18%]" />
                <col className="w-24" />
                <col className="w-24" />
                <col className="w-24" />
                <col className="w-[15%]" />
                <col className="w-16" />
              </colgroup>
              <thead className="bg-muted text-sm text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {t.columns.site}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {t.columns.status}
                  </th>
                  {PRIORITIES.map((priority) => (
                    <th
                      key={priority.label}
                      scope="col"
                      className="px-4 py-3 text-right font-medium"
                    >
                      <span className="inline-flex items-center gap-2">
                        <span aria-hidden className={cn("size-2 rounded-full", priority.dot)} />
                        {priority.label}
                      </span>
                    </th>
                  ))}
                  <th scope="col" className="px-4 py-3 font-medium">
                    {t.columns.created}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    <span className="sr-only">{t.columns.actions}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ row, host, path, note, date }) => (
                  <tr
                    key={row.id}
                    className="relative border-t transition-colors hover:bg-muted/60"
                  >
                    <td className="px-4 py-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <SiteLetter host={host} />
                        <ReportLink id={row.id} host={host} path={path} />
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex min-w-0 flex-col items-start gap-1">
                        <StatusBadge status={row.status} />
                        {note && (
                          <span className="max-w-full truncate text-xs text-muted-foreground">
                            {note}
                          </span>
                        )}
                      </div>
                    </td>
                    {[0, 1, 2].map((index) => {
                      const count = row.counts?.[index];
                      return (
                        <td
                          key={index}
                          className={cn(
                            "px-4 py-3 text-right tabular-nums",
                            index === 0 &&
                              count !== undefined &&
                              count > 0 &&
                              "font-semibold text-danger",
                          )}
                        >
                          {count}
                        </td>
                      );
                    })}
                    <td className="px-4 py-3 text-sm text-muted-foreground">{date}</td>
                    <td className="px-2 py-2">
                      <div className="flex justify-end">
                        <AuditRowMenu url={row.url} host={host} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3">
              <span className="text-sm text-muted-foreground tabular-nums">
                {t.shown(from, to, total)}
              </span>
              {pages > 1 && (
                <nav aria-label={t.pagination} className="flex items-center gap-3">
                  {previousLink(list.page, pageParams, true)}
                  <PageJump
                    key={list.page}
                    id="page-table"
                    page={list.page}
                    pages={pages}
                    params={pageParams}
                    compact
                  />
                  {nextLink(list.page, pages, pageParams, true)}
                </nav>
              )}
            </div>
          </div>

          <ul className="flex flex-col gap-3 lg:hidden">
            {rows.map(({ row, host, path, note, date }) => (
              <li key={row.id} className="relative flex flex-col gap-3 rounded-xl border p-4">
                <div className="flex items-start gap-3">
                  <SiteLetter host={host} />
                  <ReportLink id={row.id} host={host} path={path} rounded />
                  <AuditRowMenu url={row.url} host={host} />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={row.status} />
                  <span className="text-sm text-muted-foreground">{date}</span>
                </div>
                {note && <p className="text-sm text-muted-foreground">{note}</p>}
                {row.counts && <PriorityChips counts={row.counts} />}
              </li>
            ))}
          </ul>
          {pages > 1 && (
            // Below 1024 px the three do not fit in one row at 390 px: the field goes above.
            <nav
              aria-label={t.pagination}
              className="flex flex-col items-center gap-3 pt-3 lg:hidden"
            >
              <PageJump
                key={list.page}
                id="page-cards"
                page={list.page}
                pages={pages}
                params={pageParams}
              />
              <div className="flex w-full gap-3">
                {previousLink(list.page, pageParams)}
                {nextLink(list.page, pages, pageParams)}
              </div>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
