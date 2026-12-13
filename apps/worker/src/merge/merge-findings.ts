import { PRIORITIES, type FindingSource, type Priority } from "@squint/shared";
import { ruleCheckedViewports } from "../rules/run-rules";

export interface MergeInput {
  id: string;
  source: FindingSource;
  category: string;
  severity: number;
  viewport: number;
  selector: string | null;
  checkedViewports: number[];
}

export interface MergeResult {
  id: string;
  duplicateOfId: string | null;
  priority: Priority | null;
}

// Which checks ran where in one audit.
export interface CheckCoverage {
  axeViewports: number[];
  // Viewports where each group's AI call succeeded
  aiViewportsByGroup: ReadonlyMap<string, number[]>;
}

// For AI findings, the viewports where the call of the same group succeeded.
export function checkedViewports(
  finding: { source: FindingSource; category: string; viewport: number },
  heuristicGroup: string | null,
  coverage: CheckCoverage,
): number[] {
  if (finding.source === "ai") {
    return coverage.aiViewportsByGroup.get(heuristicGroup ?? "") ?? [finding.viewport];
  }
  return ruleCheckedViewports(finding.category, finding.viewport, coverage.axeViewports);
}

// Severity + 1 when the problem is frequent: its check ran at more than one viewport and
// found it at all of them. 4 and more is high, 3 medium, 2 and less low.
export function priorityOf(severity: number, frequent: boolean): Priority {
  const score = severity + (frequent ? 1 : 0);
  if (score >= 4) return PRIORITIES.high;
  if (score === 3) return PRIORITIES.medium;
  return PRIORITIES.low;
}

// Findings with the same source, category and selector are one problem. The most severe
// becomes the primary finding and gets the priority; the others are marked as duplicates
// and kept. Page-level findings and findings of different sources are never merged.
export function mergeFindings(findings: MergeInput[]): MergeResult[] {
  const groups = new Map<string, MergeInput[]>();
  for (const finding of findings) {
    const key =
      finding.selector === null
        ? `page:${finding.id}`
        : JSON.stringify([finding.source, finding.category, finding.selector]);
    const group = groups.get(key);
    if (group) group.push(finding);
    else groups.set(key, [finding]);
  }

  const results = new Map<string, MergeResult>();
  for (const group of groups.values()) {
    // sort is stable, so equal findings keep their creation order.
    const [primary, ...duplicates] = [...group].sort(
      (a, b) => b.severity - a.severity || b.viewport - a.viewport,
    );
    if (!primary) continue;

    const shownAt = new Set(group.map((f) => f.viewport));
    const checked = new Set(group.flatMap((f) => f.checkedViewports));
    const frequent = checked.size > 1 && [...checked].every((viewport) => shownAt.has(viewport));

    results.set(primary.id, {
      id: primary.id,
      duplicateOfId: null,
      priority: priorityOf(primary.severity, frequent),
    });
    for (const duplicate of duplicates) {
      results.set(duplicate.id, { id: duplicate.id, duplicateOfId: primary.id, priority: null });
    }
  }

  return findings.map((finding) => {
    const result = results.get(finding.id);
    if (!result) throw new Error(`Finding ${finding.id} was not merged`);
    return result;
  });
}
