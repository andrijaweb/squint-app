import type { FindingSource, FixtureExpectation } from "@squint/shared";

/** What the experiment needs to know about a stored finding to group it into problems. */
export interface ProblemFinding {
  id: string;
  source: FindingSource;
  category: string;
  heuristic: string | null;
  selector: string | null;
  viewport: number;
  duplicateOfId: string | null;
}

/** The problem a finding belongs to: its primary finding (the merge marks the others). */
export function problemIdOf(finding: ProblemFinding): string {
  return finding.duplicateOfId ?? finding.id;
}

/**
 * Names the same problem in different runs of a page, for the stability metrics before any
 * manual labeling. Rule problems: check and element, the same key as the merge. AI problems:
 * heuristic and element. A page-level AI problem cannot be matched automatically (two under
 * one heuristic can be about different things), so it gets a key of its own; the manual
 * clusters in labels.csv join such problems. Takes the problem's primary finding.
 */
export function autoProblemKey(primary: ProblemFinding): string {
  if (primary.source === "rule") return `${primary.category}|${primary.selector ?? "(page)"}`;
  if (primary.selector !== null) return `${primary.heuristic}|${primary.selector}`;
  return `${primary.heuristic}|(page)|${primary.id.slice(0, 8)}`;
}

/** Per problem (primary finding id), the viewports it was found at, widest first. */
export function problemViewports(findings: readonly ProblemFinding[]): Map<string, number[]> {
  const viewports = new Map<string, Set<number>>();
  for (const finding of findings) {
    const id = problemIdOf(finding);
    viewports.set(id, (viewports.get(id) ?? new Set()).add(finding.viewport));
  }
  return new Map([...viewports].map(([id, set]) => [id, [...set].sort((a, b) => b - a)]));
}

/**
 * Planted heuristic issues an AI problem may describe, as a hint for manual labeling: the
 * same element, or both about the whole page under the same heuristic. Only a hint: the
 * label decides, because the model may describe another problem at the same element.
 */
export function suggestedMatches(
  primary: ProblemFinding,
  issues: FixtureExpectation["issues"],
): string[] {
  return issues
    .filter((issue) => issue.heuristic !== undefined)
    .filter((issue) =>
      issue.selector === null
        ? primary.selector === null && issue.heuristic === primary.heuristic
        : issue.selector === primary.selector,
    )
    .map((issue) => issue.id);
}
