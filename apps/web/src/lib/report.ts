import { FINDING_SOURCES, PRIORITIES, type FindingSource, type Priority } from "@squint/shared";
import type { FindingView } from "./audits";

/** One problem: a primary finding with the viewports of its duplicates. */
export interface ReportElement {
  findingId: string;
  selector: string | null;
  description: string;
  /** Widest first. */
  viewports: number[];
}

/**
 * One entry of the report. Rule problems of the same kind and priority share an entry (with
 * one generic text), while every AI problem is its own entry, because the model writes its
 * own title and description for each one.
 */
export interface ReportItem {
  key: string;
  priority: Priority;
  source: FindingSource;
  category: string;
  heuristic: string | null;
  /** The highest severity among the problems of the entry. */
  severity: number;
  title: string;
  recommendation: string;
  elements: ReportElement[];
}

export interface Report {
  /** Ordered: high priority first; within a priority, entries with more problems first. */
  items: ReportItem[];
  /** Number of problems (not entries) per priority and source. */
  counts: Record<Priority, Record<FindingSource, number>>;
  findingCount: number;
  problemCount: number;
}

/** Audits made before the merge stage have no priorities; they keep the old view. */
export function isMerged(findings: FindingView[]): boolean {
  return findings.some((finding) => finding.priority !== null);
}

export function buildReport(findings: FindingView[]): Report {
  const viewports = new Map<string, number[]>();
  for (const finding of findings) {
    const primaryId = finding.duplicateOfId ?? finding.id;
    viewports.set(primaryId, [...(viewports.get(primaryId) ?? []), finding.viewport]);
  }

  const counts = Object.fromEntries(
    Object.values(PRIORITIES).map((priority) => [
      priority,
      Object.fromEntries(FINDING_SOURCES.map((source) => [source, 0])),
    ]),
  ) as Report["counts"];

  const items = new Map<string, ReportItem>();
  let problemCount = 0;
  for (const finding of findings) {
    const { priority } = finding;
    if (finding.duplicateOfId !== null || priority === null) continue;
    problemCount += 1;
    counts[priority][finding.source] += 1;

    const key =
      finding.source === "rule" ? `rule:${priority}:${finding.category}` : `ai:${finding.id}`;
    let item = items.get(key);
    if (!item) {
      item = {
        key,
        priority,
        source: finding.source,
        category: finding.category,
        heuristic: finding.heuristic,
        severity: finding.severity,
        title: finding.title,
        recommendation: finding.recommendation,
        elements: [],
      };
      items.set(key, item);
    }
    item.severity = Math.max(item.severity, finding.severity);
    item.elements.push({
      findingId: finding.id,
      selector: finding.selector,
      description: finding.description,
      viewports: [...new Set(viewports.get(finding.id))].sort((a, b) => b - a),
    });
  }

  return {
    items: [...items.values()].sort(
      (a, b) =>
        a.priority - b.priority ||
        b.elements.length - a.elements.length ||
        b.severity - a.severity ||
        a.title.localeCompare(b.title, "sr"),
    ),
    counts,
    findingCount: findings.length,
    problemCount,
  };
}
