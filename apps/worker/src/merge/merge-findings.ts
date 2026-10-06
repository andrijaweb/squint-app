import { PRIORITIES, type FindingSource, type Priority } from "@squint/shared";
import { ruleCheckedViewports } from "../rules/run-rules";

/** What the merge needs to know about a stored finding. */
export interface MergeInput {
  id: string;
  source: FindingSource;
  category: string;
  severity: number;
  viewport: number;
  selector: string | null;
  /** The viewports at which the check that produced this finding ran (see checkedViewports). */
  checkedViewports: number[];
}

export interface MergeResult {
  id: string;
  /** The primary finding of the same problem; null for primary findings. */
  duplicateOfId: string | null;
  /** Set on primary findings only. */
  priority: Priority | null;
}

/** Which checks ran where in one audit; read from captures and ai_runs. */
export interface CheckCoverage {
  /** Viewports that have an axe report. */
  axeViewports: number[];
  /** Per heuristic group, the viewports at which its AI call succeeded. */
  aiViewportsByGroup: ReadonlyMap<string, number[]>;
}

/**
 * The viewports at which the check behind a finding ran. For AI findings that is every
 * viewport where the call for the same heuristic group succeeded: a failed call checked
 * nothing.
 */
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

/**
 * Score = severity (1–4) + 1 when the problem is frequent: its check ran at more than one
 * viewport and found it at all of them, so it affects every layout. A check that ran at one
 * viewport only (touch targets, headings, type and spacing scale, Lighthouse, or an AI group
 * whose other call failed) cannot show frequency, so its findings keep their severity.
 * High from 4, medium at 3, low up to 2.
 */
export function priorityOf(severity: number, frequent: boolean): Priority {
  const score = severity + (frequent ? 1 : 0);
  if (score >= 4) return PRIORITIES.high;
  if (score === 3) return PRIORITIES.medium;
  return PRIORITIES.low;
}

/**
 * Findings with the same source, category and selector describe one problem, usually
 * found at several viewports. The most severe one (at equal severity the one at the widest
 * viewport, then the earliest) becomes the primary finding and gets the priority; the
 * others point to it with duplicateOfId and are kept, so every raw finding stays
 * traceable. Page-level findings (no selector) are never merged: two page-level findings
 * of the same category can be about different things. Rule and AI findings are not merged
 * with each other, so the two sources can be compared.
 *
 * Pure function; results come back in input order.
 */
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
    // Array.prototype.sort is stable, so equal findings keep their input (creation) order.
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
