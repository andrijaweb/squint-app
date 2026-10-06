import { FINDING_SOURCES, PRIORITIES, type FindingSource } from "@squint/shared";
import { AiEvaluationInfo, heuristicName } from "@/components/ai-findings";
import { ElementLine, SeverityBadge } from "@/components/audit-findings";
import type { AiEvaluationView, FindingView } from "@/lib/audits";
import { messages } from "@/lib/messages";
import { buildReport, type Report, type ReportItem } from "@/lib/report";
import { cn } from "@/lib/utils";

const t = messages.report;
const tf = messages.findings;

const PRIORITY_LEVELS = Object.values(PRIORITIES);

const SOURCE_STYLES: Record<FindingSource, string> = {
  rule: "border-sky-300 text-sky-900",
  ai: "border-violet-300 text-violet-900",
};

function SourceBadge({ source }: { source: FindingSource }) {
  return (
    <span className={cn("rounded border px-2 py-0.5 text-xs", SOURCE_STYLES[source])}>
      {t.sources[source]}
    </span>
  );
}

function Summary({ report }: { report: Report }) {
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
  const cell = "px-3 py-1.5 text-right tabular-nums";

  return (
    <div className="grid gap-2">
      <table className="w-full max-w-lg text-sm">
        <caption className="sr-only">{t.summaryCaption}</caption>
        <thead>
          <tr className="border-b text-muted-foreground">
            <th scope="col" className="py-1.5 pr-3 text-left font-normal">
              {t.priorityColumn}
            </th>
            {FINDING_SOURCES.map((source) => (
              <th key={source} scope="col" className={cn(cell, "font-normal")}>
                {t.sourceColumns[source]}
              </th>
            ))}
            <th scope="col" className={cn(cell, "font-normal")}>
              {t.total}
            </th>
          </tr>
        </thead>
        <tbody>
          {PRIORITY_LEVELS.map((priority) => (
            <tr key={priority} className="border-b">
              <th scope="row" className="py-1.5 pr-3 text-left font-normal">
                {t.priorities[priority]}
              </th>
              {FINDING_SOURCES.map((source) => (
                <td key={source} className={cell}>
                  {report.counts[priority][source]}
                </td>
              ))}
              <td className={cn(cell, "font-medium")}>
                {sum(FINDING_SOURCES.map((source) => report.counts[priority][source]))}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className="py-1.5 pr-3 text-left font-medium">
              {t.total}
            </th>
            {FINDING_SOURCES.map((source) => (
              <td key={source} className={cn(cell, "font-medium")}>
                {sum(PRIORITY_LEVELS.map((priority) => report.counts[priority][source]))}
              </td>
            ))}
            <td className={cn(cell, "font-medium")}>{report.problemCount}</td>
          </tr>
        </tfoot>
      </table>
      {report.findingCount > report.problemCount && (
        <p className="text-xs text-muted-foreground">
          {t.merged(report.problemCount, report.findingCount)}
        </p>
      )}
      <p className="text-xs text-muted-foreground">{t.priorityHelp}</p>
    </div>
  );
}

function RuleItemBody({ item }: { item: ReportItem }) {
  const [only] = item.elements;
  if (item.elements.length === 1 && only) return <ElementLine item={only} />;
  return (
    <details className="text-sm">
      <summary className="cursor-pointer">{tf.showElements(item.elements.length)}</summary>
      <ul className="mt-3 grid gap-3">
        {item.elements.map((element) => (
          <li key={element.findingId}>
            <ElementLine item={element} />
          </li>
        ))}
      </ul>
    </details>
  );
}

function AiItemBody({ item }: { item: ReportItem }) {
  const [element] = item.elements;
  if (!element) return null;
  return (
    <div className="grid gap-1">
      <p className="text-sm">{element.description}</p>
      <p className="text-xs break-all text-muted-foreground">
        {heuristicName(item.heuristic)} · {tf.viewports(element.viewports)} ·{" "}
        <code>{element.selector ?? tf.wholePage}</code>
      </p>
    </div>
  );
}

function Item({ item }: { item: ReportItem }) {
  return (
    <li className="grid gap-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-center gap-2">
        <SeverityBadge severity={item.severity} />
        <SourceBadge source={item.source} />
        <h4 className="font-medium">{item.title}</h4>
        {item.elements.length > 1 && (
          <span className="text-sm text-muted-foreground">
            · {tf.elements(item.elements.length)}
          </span>
        )}
      </div>
      {item.source === "rule" ? <RuleItemBody item={item} /> : <AiItemBody item={item} />}
      <p className="text-sm">
        <span className="font-medium">{tf.recommendation}:</span> {item.recommendation}
      </p>
      {item.source === "rule" && <p className="text-xs text-muted-foreground">{item.category}</p>}
    </li>
  );
}

/**
 * The merged report of a finished audit: problems by priority and source, then one list
 * ordered by priority. Duplicates are not shown separately; their viewports are listed with
 * the problem they belong to.
 */
export function AuditReport({
  findings,
  ai,
}: {
  findings: FindingView[];
  ai: AiEvaluationView | null;
}) {
  const report = buildReport(findings);

  return (
    <section aria-labelledby="report" className="grid gap-6">
      <div className="grid gap-1">
        <h2 id="report" className="text-lg font-medium">
          {t.title}
        </h2>
        <p className="text-sm text-muted-foreground">{t.intro}</p>
      </div>

      <Summary report={report} />
      {ai && <AiEvaluationInfo ai={ai} />}

      {PRIORITY_LEVELS.map((priority) => {
        const items = report.items.filter((item) => item.priority === priority);
        if (items.length === 0) return null;
        const problems = items.reduce((count, item) => count + item.elements.length, 0);
        return (
          <section key={priority} aria-labelledby={`priority-${priority}`} className="grid gap-3">
            <h3 id={`priority-${priority}`} className="font-medium">
              {t.priorityTitles[priority]}{" "}
              <span className="font-normal text-muted-foreground">· {t.problems(problems)}</span>
            </h3>
            <ul className="grid gap-3">
              {items.map((item) => (
                <Item key={item.key} item={item} />
              ))}
            </ul>
          </section>
        );
      })}
    </section>
  );
}
