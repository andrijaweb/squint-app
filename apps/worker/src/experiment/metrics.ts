// Experiment metrics as pure functions over the exported rows (see docs/decisions.md for
// the definitions). Only complete runs count; reading and writing files is in
// metrics-report.ts.

import type { FindingSource, FixtureExpectation } from "@squint/shared";
import { problemViewports } from "./problems";

type ExpectedIssue = FixtureExpectation["issues"][number];

/** The three kinds of checks whose stability is reported separately. */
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

/** A merged problem: a primary finding with the viewports of all its duplicates. */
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

// --- small statistics

export interface Summary {
  n: number;
  mean: number | null;
  /** Sample standard deviation; null with fewer than two values. */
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

/**
 * Wilson score interval (95 %) for a share of `successes` in `trials`, e.g. the precision
 * estimated from a labeled sample. Unlike "p ± 1.96·se" it stays within [0, 1] and works
 * for small samples and shares near 0 or 1.
 */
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

/** |A ∩ B| / |A ∪ B|; two empty sets are identical (1). */
export function jaccard(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  const union = new Set([...a, ...b]).size;
  if (union === 0) return 1;
  return [...a].filter((key) => b.has(key)).length / union;
}

// --- stability

export interface Stability {
  runs: number;
  problemsPerRun: Summary;
  /** Jaccard similarity of every pair of runs (n runs give n(n−1)/2 pairs). */
  jaccard: Summary;
  distinctProblems: number;
  /** Problems found in every run, and in exactly one run. */
  inAllRuns: number;
  inOneRun: number;
  /** Of the problems found in at least two runs, the share with the same severity in all. */
  severityAgreement: number | null;
}

/** Each run as a map from problem key to severity (the highest, if a key occurs twice). */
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

/** One run's problems as key → severity, for stability(). */
export function keyedRun(problems: readonly Problem[], keyOf: (p: Problem) => string) {
  const run = new Map<string, number>();
  for (const problem of problems) {
    const key = keyOf(problem);
    run.set(key, Math.max(run.get(key) ?? 0, problem.severity));
  }
  return run;
}

// --- precision and recall of the rules on fixtures

export interface MatchResult {
  tp: number;
  fp: number;
  fn: number;
  /** Planted issues that were not found, and problems that match no planted issue. */
  missed: string[];
  extra: string[];
}

/**
 * Automatic matching, as in the fixture test: same category and element, and the issue's
 * viewport when expected.json names one. Each planted issue counts once.
 */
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

// --- manual labels of AI problems

export const VERDICTS = ["valid", "invalid", "unsure"] as const;
export type Verdict = (typeof VERDICTS)[number];

export interface Label {
  /** The cluster name, or the automatic key when left empty. */
  cluster: string;
  verdict: Verdict | null;
  /** Ids of planted issues (fixtures only) this problem describes. */
  matches: string[];
}

/**
 * Reads labels.csv rows. Every AI problem of a complete run must have exactly one row; a
 * verdict may still be empty (not labeled yet). All errors are collected with their row
 * numbers, so a spreadsheet can be fixed in one pass.
 */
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
  /** Valid problems that describe a planted issue (fixtures). */
  matched: number;
  /** matched / (valid + invalid): only planted issues count as correct. */
  precisionStrict: number | null;
  /** valid / (valid + invalid): any real problem counts as correct. */
  precisionLenient: number | null;
  /** 95 % Wilson interval of the lenient precision, for labels on a sample. */
  precisionLenientCi: [number, number] | null;
  /** Planted heuristic issues summed over runs, and how many of them were found. */
  heuristicIssues: number;
  heuristicIssuesFound: number;
  /** Null until every problem is labeled: an unlabeled problem may still be a match. */
  recall: number | null;
}

/**
 * Precision from the labels; recall over the planted heuristic issues, per run (an issue
 * found twice in one run counts once). Planted rule issues the AI also reported count as
 * valid matches for precision but not for recall, which is about what the AI is asked for.
 */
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
