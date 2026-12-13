// Experiment metrics as pure functions over the exported rows. Only complete runs count.

import type { FindingSource, FixtureExpectation } from "@squint/shared";
import { problemViewports } from "./problems";

type ExpectedIssue = FixtureExpectation["issues"][number];

export const CHECK_GROUPS = ["rules", "lighthouse", "ai"] as const;
export type CheckGroup = (typeof CHECK_GROUPS)[number];

export interface FindingRow {
  id: string;
  auditId: string;
  source: FindingSource;
  category: string;
  heuristic: string | null;
  severity: number;
  viewport: number;
  selector: string | null;
  duplicateOfId: string | null;
  problemKey: string;
}

export interface Problem {
  id: string;
  auditId: string;
  group: CheckGroup;
  key: string;
  category: string;
  heuristic: string | null;
  selector: string | null;
  severity: number;
  viewports: number[];
}

export function checkGroupOf(finding: { source: FindingSource; category: string }): CheckGroup {
  if (finding.source === "ai") return "ai";
  return finding.category.startsWith("lighthouse-") ? "lighthouse" : "rules";
}

export function problemsOf(findings: readonly FindingRow[]): Problem[] {
  const viewports = problemViewports(findings);
  return findings
    .filter((f) => f.duplicateOfId === null)
    .map((f) => ({
      id: f.id,
      auditId: f.auditId,
      group: checkGroupOf(f),
      key: f.problemKey,
      category: f.category,
      heuristic: f.heuristic,
      selector: f.selector,
      severity: f.severity,
      viewports: viewports.get(f.id) ?? [f.viewport],
    }));
}

export interface Summary {
  n: number;
  mean: number | null;
  // Null with fewer than two values
  sd: number | null;
  min: number | null;
  max: number | null;
}

export function summarize(values: readonly number[]): Summary {
  const n = values.length;
  if (n === 0) return { n, mean: null, sd: null, min: null, max: null };
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const sd =
    n < 2 ? null : Math.sqrt(values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / (n - 1));
  return { n, mean, sd, min: Math.min(...values), max: Math.max(...values) };
}

export const ratio = (part: number, whole: number): number | null =>
  whole === 0 ? null : part / whole;

// Wilson score interval (95%). Unlike p ± 1.96·SE it stays within [0, 1], also for small samples.
export function wilson(successes: number, trials: number): [number, number] | null {
  if (trials === 0) return null;
  const z = 1.96;
  const p = successes / trials;
  const denominator = 1 + (z * z) / trials;
  const center = (p + (z * z) / (2 * trials)) / denominator;
  const half =
    (z * Math.sqrt((p * (1 - p)) / trials + (z * z) / (4 * trials * trials))) / denominator;
  return [Math.max(0, center - half), Math.min(1, center + half)];
}

// |A ∩ B| / |A ∪ B|; two empty sets count as identical.
export function jaccard(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  const union = new Set([...a, ...b]).size;
  if (union === 0) return 1;
  return [...a].filter((key) => b.has(key)).length / union;
}

export interface Stability {
  runs: number;
  problemsPerRun: Summary;
  // Over every pair of runs
  jaccard: Summary;
  distinctProblems: number;
  inAllRuns: number;
  inOneRun: number;
  severityAgreement: number | null;
}

export function stability(runs: readonly ReadonlyMap<string, number>[]): Stability {
  const sets = runs.map((run) => new Set(run.keys()));
  const pairs: number[] = [];
  for (let i = 0; i < sets.length; i += 1) {
    for (let j = i + 1; j < sets.length; j += 1) pairs.push(jaccard(sets[i]!, sets[j]!));
  }
  const severities = new Map<string, number[]>();
  for (const run of runs) {
    for (const [key, severity] of run)
      severities.set(key, [...(severities.get(key) ?? []), severity]);
  }
  const perKey = [...severities.values()];
  const repeated = perKey.filter((s) => s.length >= 2);
  return {
    runs: runs.length,
    problemsPerRun: summarize(runs.map((run) => run.size)),
    jaccard: summarize(pairs),
    distinctProblems: perKey.length,
    inAllRuns: perKey.filter((s) => s.length === runs.length).length,
    inOneRun: perKey.filter((s) => s.length === 1).length,
    severityAgreement: ratio(
      repeated.filter((s) => s.every((v) => v === s[0])).length,
      repeated.length,
    ),
  };
}

export function keyedRun(problems: readonly Problem[], keyOf: (p: Problem) => string) {
  const run = new Map<string, number>();
  for (const problem of problems) {
    const key = keyOf(problem);
    run.set(key, Math.max(run.get(key) ?? 0, problem.severity));
  }
  return run;
}

export interface MatchResult {
  tp: number;
  fp: number;
  fn: number;
  missed: string[];
  extra: string[];
}

// Automatic matching: same category and element. Each planted issue counts once.
export function matchRuleProblems(
  problems: readonly Problem[],
  issues: readonly ExpectedIssue[],
): MatchResult {
  const matched = new Set<string>();
  const extra: string[] = [];
  for (const problem of problems) {
    const issue = issues.find(
      (i) =>
        i.category === problem.category &&
        i.selector === problem.selector &&
        (i.viewport === undefined || problem.viewports.includes(i.viewport)),
    );
    if (issue) matched.add(issue.id);
    else extra.push(problem.key);
  }
  const missed = issues.filter((i) => !matched.has(i.id)).map((i) => i.id);
  return { tp: matched.size, fp: extra.length, fn: missed.length, missed, extra };
}

export const VERDICTS = ["valid", "invalid", "unsure"] as const;
export type Verdict = (typeof VERDICTS)[number];

export interface Label {
  // The automatic key when left empty
  cluster: string;
  verdict: Verdict | null;
  matches: string[];
}

// Every AI problem must have exactly one row; a verdict may still be empty.
// All errors are collected, so a spreadsheet can be fixed in one pass.
export function parseLabels(
  records: readonly Record<string, string>[],
  problems: ReadonlyMap<string, { target: string; autoKey: string }>,
  issueIdsByTarget: ReadonlyMap<string, ReadonlySet<string>>,
): Map<string, Label> {
  const labels = new Map<string, Label>();
  const errors: string[] = [];
  records.forEach((record, index) => {
    const row = index + 2; // the header is row 1
    const findingId = (record.finding_id ?? "").trim();
    const problem = problems.get(findingId);
    if (!problem) return errors.push(`row ${row}: unknown finding_id "${findingId}"`);
    if (labels.has(findingId)) return errors.push(`row ${row}: finding ${findingId} twice`);

    const verdictText = (record.verdict ?? "").trim().toLowerCase();
    const verdict = verdictText === "" ? null : VERDICTS.find((v) => v === verdictText);
    if (verdict === undefined) {
      errors.push(`row ${row}: verdict "${verdictText}" is not one of ${VERDICTS.join(", ")}`);
    }
    const matches = (record.matches ?? "").split(/[\s,;]+/).filter((id) => id !== "");
    const known = issueIdsByTarget.get(problem.target) ?? new Set<string>();
    for (const id of matches) {
      if (!known.has(id))
        errors.push(`row ${row}: "${id}" is not a planted issue of ${problem.target}`);
    }
    if (matches.length > 0 && verdict !== "valid") {
      errors.push(`row ${row}: a problem that matches a planted issue must be "valid"`);
    }
    labels.set(findingId, {
      cluster: (record.cluster ?? "").trim() || problem.autoKey,
      verdict: verdict ?? null,
      matches,
    });
  });
  const missing = [...problems.keys()].filter((id) => !labels.has(id));
  if (missing.length > 0)
    errors.push(`no row for ${missing.length} AI problems, e.g. ${missing[0]}`);
  if (errors.length > 0) throw new Error(`labels.csv:\n${errors.join("\n")}`);
  return labels;
}

export interface AiLabelCounts {
  problems: number;
  labeled: number;
  valid: number;
  invalid: number;
  unsure: number;
  matched: number;
  // Only planted issues count as correct
  precisionStrict: number | null;
  // Any real problem counts as correct
  precisionLenient: number | null;
  precisionLenientCi: [number, number] | null;
  heuristicIssues: number;
  heuristicIssuesFound: number;
  // Null until every problem is labeled
  recall: number | null;
}

// Precision from the labels; recall over the planted heuristic issues, counted once per run.
export function countAiLabels(
  runs: readonly (readonly Problem[])[],
  labels: ReadonlyMap<string, Label>,
  heuristicIssueIds: readonly string[],
): AiLabelCounts {
  const counts = { problems: 0, labeled: 0, valid: 0, invalid: 0, unsure: 0, matched: 0 };
  let found = 0;
  for (const problems of runs) {
    const foundInRun = new Set<string>();
    for (const problem of problems) {
      counts.problems += 1;
      const label = labels.get(problem.id);
      if (!label?.verdict) continue;
      counts.labeled += 1;
      counts[label.verdict] += 1;
      if (label.matches.length > 0) counts.matched += 1;
      for (const id of label.matches) if (heuristicIssueIds.includes(id)) foundInRun.add(id);
    }
    found += foundInRun.size;
  }
  const judged = counts.valid + counts.invalid;
  const heuristicIssues = heuristicIssueIds.length * runs.length;
  return {
    ...counts,
    precisionStrict: ratio(counts.matched, judged),
    precisionLenient: ratio(counts.valid, judged),
    precisionLenientCi: wilson(counts.valid, judged),
    heuristicIssues,
    heuristicIssuesFound: found,
    recall: counts.labeled === counts.problems ? ratio(found, heuristicIssues) : null,
  };
}
