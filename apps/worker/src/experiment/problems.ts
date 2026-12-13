import type { FindingSource, FixtureExpectation } from "@squint/shared";

export interface ProblemFinding {
  id: string;
  source: FindingSource;
  category: string;
  heuristic: string | null;
  selector: string | null;
  viewport: number;
  duplicateOfId: string | null;
}

export function problemIdOf(finding: ProblemFinding): string {
  return finding.duplicateOfId ?? finding.id;
}

// Names the same problem across runs, for the stability metrics. Rule problems: check and
// element. AI problems: heuristic and element. A page-level AI problem gets its own key.
export function autoProblemKey(primary: ProblemFinding): string {
  if (primary.source === "rule") return `${primary.category}|${primary.selector ?? "(page)"}`;
  if (primary.selector !== null) return `${primary.heuristic}|${primary.selector}`;
  return `${primary.heuristic}|(page)|${primary.id.slice(0, 8)}`;
}

export function problemViewports(findings: readonly ProblemFinding[]): Map<string, number[]> {
  const viewports = new Map<string, Set<number>>();
  for (const finding of findings) {
    const id = problemIdOf(finding);
    viewports.set(id, (viewports.get(id) ?? new Set()).add(finding.viewport));
  }
  return new Map([...viewports].map(([id, set]) => [id, [...set].sort((a, b) => b - a)]));
}

// A hint for manual labeling only: the label decides.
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
