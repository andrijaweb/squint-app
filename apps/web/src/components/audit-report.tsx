"use client";

import {
  ChevronDownIcon,
  ImageIcon,
  ListChecksIcon,
  ScanEyeIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { PRIORITIES, type FindingSource, type Priority } from "@squint/shared";
import { useMemo, useState, type ReactNode } from "react";
import { heuristicName } from "@/components/ai-findings";
import { LighthouseScores } from "@/components/lighthouse-scores";
import { ScreenshotViewer } from "@/components/screenshot-viewer";
import type { AuditProgress, CaptureView } from "@/lib/audits";
import { messages } from "@/lib/messages";
import { buildReport, deviceOf, type ReportItem } from "@/lib/report";
import { cn } from "@/lib/utils";

const t = messages.auditPage;
const PRIORITY_LEVELS = Object.values(PRIORITIES);
/** Entries shown per priority before "show more". */
const VISIBLE_ITEMS = 5;
/** Elements shown per entry before "show more". */
const VISIBLE_ELEMENTS = 3;

const DOTS: Record<Priority, string> = {
  1: "bg-danger-border",
  2: "bg-warning-border",
  3: "bg-neutral-border",
};

const deviceNames = (widths: number[]) =>
  t.devicesList(widths.map((width) => messages.dashboard.devices[deviceOf(width)].toLowerCase()));

const itemViewports = (item: ReportItem) =>
  [...new Set(item.elements.flatMap((element) => element.viewports))].sort((a, b) => b - a);

function SegmentButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-2 sm:h-9",
        active
          ? "bg-card text-foreground shadow-sm"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

/** Severity without color (only priority is colored): four bars and the word. */
function Severity({ level }: { level: number }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span aria-hidden className="inline-flex items-end gap-0.5">
        {[1, 2, 3, 4].map((bar) => (
          <span
            key={bar}
            className={cn("w-1 rounded-[1px]", bar <= level ? "bg-foreground" : "bg-border")}
            style={{ height: `${4 + bar * 2}px` }}
          />
        ))}
      </span>
      {messages.findings.severity[level]}
    </span>
  );
}

function ItemMeta({ item }: { item: ReportItem }) {
  const SourceIcon = item.source === "ai" ? ScanEyeIcon : ListChecksIcon;
  const where =
    item.source === "ai"
      ? heuristicName(item.heuristic)
      : item.elements.every((element) => element.selector === null)
        ? t.wholePage
        : messages.findings.elements(item.elements.length);
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
      <span className="inline-flex items-center gap-1">
        <SourceIcon aria-hidden className="size-4" />
        {t.sourceLabels[item.source]}
      </span>
      <Severity level={item.severity} />
      <span>
        {where} · {deviceNames(itemViewports(item))}
      </span>
    </span>
  );
}

function ProblemItem({
  item,
  selected,
  onToggle,
  captures,
}: {
  item: ReportItem;
  selected: boolean;
  onToggle: () => void;
  captures: CaptureView[];
}) {
  const [allElements, setAllElements] = useState(false);
  const [showScreenshot, setShowScreenshot] = useState(false);
  const bodyId = `problem-${item.key}`;
  const elements = allElements ? item.elements : item.elements.slice(0, VISIBLE_ELEMENTS);
  const [single] = item.elements;

  return (
    <li
      className={cn(
        "flex flex-col rounded-xl border bg-card",
        selected ? "border-2 border-primary" : "border-border",
      )}
    >
      <button
        type="button"
        aria-expanded={selected}
        aria-controls={bodyId}
        onClick={onToggle}
        className="flex items-start justify-between gap-3 rounded-xl px-4 py-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2"
      >
        <span className="flex min-w-0 flex-col gap-1">
          <span className="font-medium">{item.title}</span>
          <ItemMeta item={item} />
        </span>
        <ChevronDownIcon
          aria-hidden
          className={cn("mt-1 size-5 shrink-0 text-muted-foreground", selected && "rotate-180")}
        />
      </button>
      {selected && (
        <div id={bodyId} className="flex flex-col gap-4 px-4 pb-1 text-sm">
          {/* AI problems and single rule problems have their own text; several rule elements
              of one kind are listed with theirs. */}
          {(item.source === "ai" || item.elements.length === 1) && single && (
            <p>{single.description}</p>
          )}
          <div className="flex flex-col gap-1">
            <span className="font-medium">{t.howToFix}</span>
            <p>{item.recommendation}</p>
          </div>
          {item.source === "rule" && item.elements.length > 1 && (
            <div className="flex flex-col gap-2">
              <span className="font-medium">{t.elementsTitle}</span>
              <ul className="flex flex-col gap-3">
                {elements.map((element) => (
                  <li key={element.findingId} className="flex flex-col gap-1">
                    <span>{element.description}</span>
                    <span className="font-mono text-xs break-all text-muted-foreground">
                      {element.selector ?? t.wholePage} · {deviceNames(element.viewports)}
                    </span>
                  </li>
                ))}
              </ul>
              {item.elements.length > VISIBLE_ELEMENTS && !allElements && (
                <button
                  type="button"
                  onClick={() => setAllElements(true)}
                  className="h-11 self-start rounded-sm font-medium text-primary underline underline-offset-3 focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  {t.showElements(item.elements.length - VISIBLE_ELEMENTS)}
                </button>
              )}
            </div>
          )}
          {/* Below 1024 px there is no side panel: the screenshot opens inside the problem. */}
          <div className="flex flex-col gap-3 lg:hidden">
            <button
              type="button"
              aria-expanded={showScreenshot}
              onClick={() => setShowScreenshot((value) => !value)}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border bg-card px-4 text-base font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <ImageIcon aria-hidden className="size-5" />
              {showScreenshot ? t.hideScreenshot : t.showOnScreenshot}
            </button>
            {showScreenshot && (
              <ScreenshotViewer captures={captures} item={item} frameClassName="max-h-[60dvh]" />
            )}
          </div>
          <details className="text-muted-foreground">
            <summary className="cursor-pointer py-3">{t.technical}</summary>
            <p className="font-mono text-xs break-all">
              {item.source === "rule"
                ? t.ruleId(item.category)
                : `${item.heuristic ?? ""} · ${single?.selector ?? t.wholePage}`}
            </p>
          </details>
        </div>
      )}
    </li>
  );
}

function Summary({
  progress,
  counts,
}: {
  progress: AuditProgress;
  counts: Record<Priority, number>;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <ul className="grid grid-cols-3 gap-2 sm:gap-4">
        {PRIORITY_LEVELS.map((priority) => (
          <li key={priority} className="flex flex-col gap-1 rounded-xl border p-3 sm:gap-2 sm:p-6">
            <span className="flex items-center gap-2 text-xs font-medium sm:text-sm">
              <span aria-hidden className={cn("size-2 shrink-0 rounded-full", DOTS[priority])} />
              <span>
                {t.priorityShort[priority]}
                <span className="sr-only sm:not-sr-only"> prioritet</span>
              </span>
            </span>
            <span className="text-2xl font-semibold tabular-nums sm:text-3xl">
              {counts[priority]}
            </span>
            <span className="hidden text-sm text-muted-foreground sm:block">
              {t.priorityCards[priority].hint}
            </span>
          </li>
        ))}
      </ul>
      {progress.lighthouse && <LighthouseScores lighthouse={progress.lighthouse} />}
    </div>
  );
}

function Notices({ progress }: { progress: AuditProgress }) {
  const { ai } = progress;
  if (!ai) return null;
  const allFailed = ai.failedRuns === ai.runs;
  const notes = [
    ai.provider === "mock" ? messages.ai.demo : null,
    ai.failedRuns > 0
      ? allFailed
        ? messages.ai.allFailed
        : messages.ai.someFailed(ai.failedRuns, ai.runs)
      : null,
  ].filter((note) => note !== null);
  if (notes.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      {notes.map((note) => (
        <p
          key={note}
          className="flex items-start gap-2 rounded-lg border border-warning-border bg-warning-bg p-3 text-sm text-warning"
        >
          <TriangleAlertIcon aria-hidden className="size-5 shrink-0" />
          {note}
        </p>
      ))}
    </div>
  );
}

function Details({ progress }: { progress: AuditProgress }) {
  const d = t.details;
  const { ai, captures } = progress;
  const notes = [...new Set(captures.flatMap((capture) => capture.warnings))].map((warning) => {
    const where = captures
      .filter((capture) => capture.warnings.includes(warning))
      .map((capture) => capture.viewportWidth);
    return `${messages.screenshots.warnings[warning]} (${deviceNames(where)})`;
  });
  const rows: [string, string, boolean][] = ai
    ? [
        [d.model, ai.modelId, true],
        [
          d.effort,
          ai.effort ? (d.efforts[ai.effort as keyof typeof d.efforts] ?? ai.effort) : "?",
          false,
        ],
        [d.versions, d.versionsValue(ai.promptVersion, ai.rubricVersion), true],
        [d.calls, d.callsValue(ai.runs, ai.failedRuns), false],
      ]
    : [[d.model, d.noAi, false]];
  rows.push([
    d.screens,
    `${t.devicesList(captures.map((capture) => String(capture.viewportWidth)))} px`,
    true,
  ]);

  return (
    <section
      aria-labelledby="report-details"
      className="flex flex-col gap-4 rounded-xl border p-4 sm:p-6"
    >
      <h2 id="report-details" className="text-xl font-semibold">
        {d.title}
      </h2>
      <dl className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(([label, value, mono]) => (
          <div key={label} className="flex flex-col gap-1">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className={cn(mono && "font-mono")}>{value}</dd>
          </div>
        ))}
        <div className="flex flex-col gap-1 sm:col-span-2 lg:col-span-3">
          <dt className="text-muted-foreground">{d.notes}</dt>
          <dd>
            {notes.length === 0 ? (
              d.noNotes
            ) : (
              <ul className="flex flex-col gap-1">
                {notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            )}
          </dd>
        </div>
      </dl>
    </section>
  );
}

/**
 * The report of a finished audit: a summary, then the problems by priority next to the
 * screenshot with the selected problem marked on it, then how the report was made (model and
 * prompt versions, for traceability). Below 1024 px the screenshot opens inside a problem.
 */
export function AuditReport({ progress }: { progress: AuditProgress }) {
  const report = useMemo(() => buildReport(progress.findings), [progress.findings]);
  const [priority, setPriority] = useState<Priority | "all">("all");
  const [source, setSource] = useState<FindingSource | "all">("all");
  const [selectedKey, setSelectedKey] = useState<string | null>(report.items[0]?.key ?? null);
  const [expandedGroups, setExpandedGroups] = useState<Priority[]>([]);

  const ofSource = report.items.filter((item) => source === "all" || item.source === source);
  const shown = ofSource.filter((item) => priority === "all" || item.priority === priority);
  // A problem hidden by a filter is not shown in the viewer either.
  const selected = shown.find((item) => item.key === selectedKey) ?? null;

  const problems = (items: ReportItem[]) =>
    items.reduce((count, item) => count + item.elements.length, 0);
  const counts = Object.fromEntries(
    PRIORITY_LEVELS.map((level) => [level, report.counts[level].rule + report.counts[level].ai]),
  ) as Record<Priority, number>;
  const ruleCount = PRIORITY_LEVELS.reduce((sum, level) => sum + report.counts[level].rule, 0);
  const aiCount = report.problemCount - ruleCount;
  const hasBothSources = ruleCount > 0 && aiCount > 0;

  return (
    <div className="flex flex-col gap-8">
      <Notices progress={progress} />
      <section aria-label={messages.report.summaryCaption} className="flex flex-col gap-3">
        <Summary progress={progress} counts={counts} />
        <p className="text-sm text-muted-foreground">
          {t.sources(report.problemCount, ruleCount, aiCount)}
        </p>
      </section>

      <section
        aria-labelledby="problems"
        className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start"
      >
        <div className="flex min-w-0 flex-col gap-6">
          <div className="flex flex-col gap-3">
            <h2 id="problems" className="text-xl font-semibold">
              {t.problemsTitle}
            </h2>
            <div className="flex flex-wrap gap-2">
              <div className="max-w-full overflow-x-auto">
                <div
                  role="group"
                  aria-label={t.priorityFilter}
                  className="inline-flex gap-1 rounded-lg bg-muted p-1"
                >
                  <SegmentButton active={priority === "all"} onClick={() => setPriority("all")}>
                    {t.allPriorities}
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {problems(ofSource)}
                    </span>
                  </SegmentButton>
                  {PRIORITY_LEVELS.map((level) => (
                    <SegmentButton
                      key={level}
                      active={priority === level}
                      onClick={() => setPriority(level)}
                    >
                      {t.priorityShort[level]}
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {problems(ofSource.filter((item) => item.priority === level))}
                      </span>
                    </SegmentButton>
                  ))}
                </div>
              </div>
              {hasBothSources && (
                <div
                  role="group"
                  aria-label={t.sourceFilter}
                  className="inline-flex gap-1 rounded-lg bg-muted p-1"
                >
                  <SegmentButton active={source === "all"} onClick={() => setSource("all")}>
                    {t.allSources}
                  </SegmentButton>
                  {(["rule", "ai"] as const).map((value) => (
                    <SegmentButton
                      key={value}
                      active={source === value}
                      onClick={() => setSource(value)}
                    >
                      {t.sourceShort[value]}
                    </SegmentButton>
                  ))}
                </div>
              )}
            </div>
          </div>

          {report.items.length === 0 && <p className="text-muted-foreground">{t.noProblems}</p>}
          {report.items.length > 0 && shown.length === 0 && (
            <p className="text-muted-foreground">{t.noMatch}</p>
          )}

          {PRIORITY_LEVELS.map((level) => {
            const items = shown.filter((item) => item.priority === level);
            if (items.length === 0) return null;
            const expanded = expandedGroups.includes(level);
            const visible = expanded ? items : items.slice(0, VISIBLE_ITEMS);
            return (
              <div key={level} className="flex flex-col gap-2">
                <h3 className="flex items-center gap-2 font-semibold">
                  <span aria-hidden className={cn("size-2 rounded-full", DOTS[level])} />
                  {messages.report.priorityTitles[level]}
                  <span className="font-normal text-muted-foreground">
                    {messages.report.problems(problems(items))}
                  </span>
                </h3>
                <ul className="flex flex-col gap-2">
                  {visible.map((item) => (
                    <ProblemItem
                      key={item.key}
                      item={item}
                      selected={item.key === selected?.key}
                      onToggle={() => setSelectedKey((key) => (key === item.key ? null : item.key))}
                      captures={progress.captures}
                    />
                  ))}
                </ul>
                {!expanded && items.length > VISIBLE_ITEMS && (
                  <button
                    type="button"
                    onClick={() => setExpandedGroups((groups) => [...groups, level])}
                    className="h-11 self-start rounded-sm text-sm font-medium text-primary underline underline-offset-3 focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    {t.showMore(items.length - VISIBLE_ITEMS)}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* From 1024 px the screenshot stays in view next to the list while it scrolls. */}
        <div className="hidden lg:sticky lg:top-6 lg:block">
          <ScreenshotViewer
            captures={progress.captures}
            item={selected}
            frameClassName="max-h-[calc(100dvh-8rem)]"
          />
        </div>
      </section>

      <Details progress={progress} />
    </div>
  );
}
