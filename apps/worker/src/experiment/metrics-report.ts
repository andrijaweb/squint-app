import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  experimentPlanSchema,
  findingSourceSchema,
  fixtureExpectationSchema,
  LIGHTHOUSE_CATEGORIES,
  PIPELINE_STAGES,
  type FixtureExpectation,
} from "@squint/shared";
import { parseCsvRecords } from "./csv";
import {
  CHECK_GROUPS,
  countAiLabels,
  keyedRun,
  matchRuleProblems,
  parseLabels,
  problemsOf,
  ratio,
  stability,
  summarize,
  wilson,
  type FindingRow,
  type Label,
  type Problem,
  type Stability,
  type Summary,
} from "./metrics";
import { experimentDir } from "./paths";

const num = (value: string | undefined) =>
  value === undefined || value === "" ? null : Number(value);
const numbers = (values: (number | null)[]) => values.filter((v): v is number => v !== null);

/**
 * `pnpm experiment metrics <name>`: computes the metrics from the exported files only (not
 * the database), so anyone with the folder can recompute them. metrics.json and metrics.md
 * are derived files and are overwritten on every run, e.g. after more labels were added.
 */
export async function reportMetrics(name: string): Promise<void> {
  const dir = experimentDir(name);
  const read = (file: string) =>
    readFile(path.join(dir, file), "utf8").catch(() => {
      throw new Error(`Missing ${file} in ${dir}; run \`pnpm experiment export ${name}\` first`);
    });

  const experiment = JSON.parse(await read("experiment.json")) as {
    plan: unknown;
    config: unknown;
  };
  const plan = experimentPlanSchema.parse(experiment.plan);

  const runs = parseCsvRecords(await read("runs.csv"), ["audit_id", "target", "rep", "complete"]);
  const complete = runs.filter((r) => r.complete === "true");
  const completeIds = new Set(complete.map((r) => r.audit_id));
  const targetOfAudit = new Map(runs.map((r) => [r.audit_id ?? "", r.target ?? ""]));

  const findingRows: FindingRow[] = parseCsvRecords(await read("findings.csv"), [
    "audit_id",
    "finding_id",
    "problem_key",
  ])
    .filter((f) => completeIds.has(f.audit_id ?? ""))
    .map((f) => ({
      id: f.finding_id ?? "",
      auditId: f.audit_id ?? "",
      source: findingSourceSchema.parse(f.source),
      category: f.category ?? "",
      heuristic: f.heuristic || null,
      severity: Number(f.severity),
      viewport: Number(f.viewport),
      selector: f.selector || null,
      duplicateOfId: f.duplicate_of_id || null,
      problemKey: f.problem_key ?? "",
    }));
  const problemsByAudit = new Map<string, Problem[]>();
  for (const problem of problemsOf(findingRows)) {
    problemsByAudit.set(problem.auditId, [
      ...(problemsByAudit.get(problem.auditId) ?? []),
      problem,
    ]);
  }

  const aiRunRows = parseCsvRecords(await read("ai-runs.csv"), ["audit_id", "input_sha256"]);

  const expected = new Map<string, FixtureExpectation>();
  for (const target of plan.targets) {
    if (!("fixture" in target)) continue;
    expected.set(
      target.id,
      fixtureExpectationSchema.parse(
        JSON.parse(await read(path.join("expected", `${target.id}.json`))),
      ),
    );
  }

  // Labels: every AI problem of a complete run has a row; verdicts may still be empty.
  const aiProblems = new Map(
    [...problemsByAudit.values()]
      .flat()
      .filter((p) => p.group === "ai")
      .map((p) => [p.id, { target: targetOfAudit.get(p.auditId) ?? "", autoKey: p.key }]),
  );
  const labels = parseLabels(
    parseCsvRecords(await read("labels.csv"), ["finding_id", "cluster", "verdict", "matches"]),
    aiProblems,
    new Map([...expected].map(([id, e]) => [id, new Set(e.issues.map((i) => i.id))])),
  );

  const targets = plan.targets.map((target) =>
    targetMetrics(target.id, {
      runs: complete
        .filter((r) => r.target === target.id)
        .sort((a, b) => num(a.rep)! - num(b.rep)!),
      attempts: runs.filter((r) => r.target === target.id).length,
      problemsByAudit,
      aiRuns: aiRunRows.filter((r) => r.target === target.id),
      labels,
      expected: expected.get(target.id) ?? null,
    }),
  );

  const metrics = {
    experiment: name,
    computedAt: new Date(),
    config: experiment.config,
    labels: {
      aiProblems: aiProblems.size,
      labeled: [...labels.values()].filter((l) => l.verdict !== null).length,
    },
    overall: overall(targets),
    targets,
  };
  await writeFile(path.join(dir, "metrics.json"), JSON.stringify(metrics, null, 2) + "\n");
  await writeFile(path.join(dir, "metrics.md"), markdown(metrics));
  console.log(
    `[experiment] metrics for ${name} written (${metrics.labels.labeled} of ` +
      `${metrics.labels.aiProblems} AI problems labeled)`,
  );
}

interface TargetInput {
  runs: Record<string, string>[];
  attempts: number;
  problemsByAudit: Map<string, Problem[]>;
  aiRuns: Record<string, string>[];
  labels: Map<string, Label>;
  expected: FixtureExpectation | null;
}

function targetMetrics(id: string, input: TargetInput) {
  const { runs, labels, expected } = input;
  const perRun = runs.map((r) => input.problemsByAudit.get(r.audit_id ?? "") ?? []);
  const ofGroup = (group: string) =>
    perRun.map((problems) => problems.filter((p) => p.group === group));

  const stabilityByGroup: Record<string, Stability> = {};
  for (const group of CHECK_GROUPS) {
    stabilityByGroup[group] = stability(ofGroup(group).map((ps) => keyedRun(ps, (p) => p.key)));
  }
  stabilityByGroup["ai-clusters"] = stability(
    ofGroup("ai").map((ps) => keyedRun(ps, (p) => labels.get(p.id)?.cluster ?? p.key)),
  );

  let rulesPR = null;
  if (expected) {
    const ruleIssues = expected.issues.filter((i) => i.heuristic === undefined);
    const results = ofGroup("rules").map((ps) => matchRuleProblems(ps, ruleIssues));
    const sum = (field: "tp" | "fp" | "fn") => results.reduce((s, r) => s + r[field], 0);
    const tally = (lists: string[][]) =>
      Object.fromEntries(
        [...new Set(lists.flat())].map((key) => [key, lists.filter((l) => l.includes(key)).length]),
      );
    rulesPR = {
      tp: sum("tp"),
      fp: sum("fp"),
      fn: sum("fn"),
      precision: ratio(sum("tp"), sum("tp") + sum("fp")),
      recall: ratio(sum("tp"), sum("tp") + sum("fn")),
      /** In how many runs each planted issue was missed / each unplanned problem appeared. */
      missed: tally(results.map((r) => r.missed)),
      extra: tally(results.map((r) => r.extra)),
    };
  }
  const heuristicIssueIds =
    expected?.issues.filter((i) => i.heuristic !== undefined).map((i) => i.id) ?? [];
  const ai = countAiLabels(ofGroup("ai"), labels, heuristicIssueIds);

  // Same input = same request text and screenshots for a viewport and heuristic group in
  // every complete run, so differences in AI findings come from the model alone.
  const completeIds = new Set(runs.map((r) => r.audit_id));
  const hashes = new Map<string, Set<string>>();
  for (const run of input.aiRuns.filter((r) => completeIds.has(r.audit_id))) {
    const key = `${run.viewport} ${run.heuristic_group}`;
    hashes.set(key, (hashes.get(key) ?? new Set()).add(run.input_sha256 ?? ""));
  }

  const seconds = (column: string) =>
    summarize(numbers(runs.map((r) => num(r[column]))).map((v) => v / 1000));
  return {
    target: id,
    kind: expected ? "fixture" : "page",
    attempts: input.attempts,
    completeRuns: runs.length,
    stability: stabilityByGroup,
    rulesPrecisionRecall: rulesPR,
    aiLabels: { ...ai, heuristicIssueIds },
    sameAiInput: {
      combinations: hashes.size,
      identical: [...hashes.values()].filter((s) => s.size === 1).length,
    },
    lighthouse: Object.fromEntries(
      LIGHTHOUSE_CATEGORIES.map((category) => [
        category,
        summarize(
          numbers(runs.map((r) => num(r[`lh_${category.replace("-", "_")}`]))).map((v) => v * 100),
        ),
      ]),
    ),
    durationsSeconds: {
      total: seconds("total_ms"),
      ...Object.fromEntries(PIPELINE_STAGES.map((stage) => [stage, seconds(`${stage}_ms`)])),
    },
    aiCalls: {
      calls: input.aiRuns.length,
      failed: input.aiRuns.filter((r) => r.error !== "").length,
      durationSeconds: summarize(
        numbers(input.aiRuns.map((r) => num(r.duration_ms))).map((v) => v / 1000),
      ),
      inputTokens: summarize(numbers(input.aiRuns.map((r) => num(r.input_tokens)))),
      cachedInputTokens: summarize(numbers(input.aiRuns.map((r) => num(r.cached_input_tokens)))),
      outputTokens: summarize(numbers(input.aiRuns.map((r) => num(r.output_tokens)))),
      reasoningTokens: summarize(numbers(input.aiRuns.map((r) => num(r.reasoning_tokens)))),
      droppedFindings: numbers(input.aiRuns.map((r) => num(r.dropped_findings))).reduce(
        (a, b) => a + b,
        0,
      ),
      unknownSelectors: numbers(input.aiRuns.map((r) => num(r.unknown_selectors))).reduce(
        (a, b) => a + b,
        0,
      ),
    },
  };
}

type TargetMetrics = ReturnType<typeof targetMetrics>;

/** Micro-averages over targets (sums of counts), and the mean Jaccard over targets. */
function overall(targets: TargetMetrics[]) {
  const fixtures = targets.filter((t) => t.kind === "fixture");
  const pages = targets.filter((t) => t.kind === "page");
  const sum = (list: TargetMetrics[], value: (t: TargetMetrics) => number) =>
    list.reduce((s, t) => s + value(t), 0);
  const tp = sum(fixtures, (t) => t.rulesPrecisionRecall?.tp ?? 0);
  const fp = sum(fixtures, (t) => t.rulesPrecisionRecall?.fp ?? 0);
  const fn = sum(fixtures, (t) => t.rulesPrecisionRecall?.fn ?? 0);
  const aiTotals = (list: TargetMetrics[]) => {
    const valid = sum(list, (t) => t.aiLabels.valid);
    const invalid = sum(list, (t) => t.aiLabels.invalid);
    const matched = sum(list, (t) => t.aiLabels.matched);
    const issues = sum(list, (t) => t.aiLabels.heuristicIssues);
    const found = sum(list, (t) => t.aiLabels.heuristicIssuesFound);
    return {
      problems: sum(list, (t) => t.aiLabels.problems),
      labeled: sum(list, (t) => t.aiLabels.labeled),
      valid,
      invalid,
      unsure: sum(list, (t) => t.aiLabels.unsure),
      matched,
      precisionStrict: ratio(matched, valid + invalid),
      precisionLenient: ratio(valid, valid + invalid),
      precisionLenientCi: wilson(valid, valid + invalid),
      heuristicIssues: issues,
      heuristicIssuesFound: found,
      // Only targets with planted heuristic issues have a recall, and all of them must be
      // fully labeled for the total to mean anything.
      recall: list
        .filter((t) => t.aiLabels.heuristicIssues > 0)
        .every((t) => t.aiLabels.recall !== null)
        ? ratio(found, issues)
        : null,
    };
  };
  const meanJaccard = Object.fromEntries(
    Object.keys(targets[0]?.stability ?? {}).map((group) => [
      group,
      summarize(numbers(targets.map((t) => t.stability[group]?.jaccard.mean ?? null))),
    ]),
  );
  return {
    rulesOnFixtures: { tp, fp, fn, precision: ratio(tp, tp + fp), recall: ratio(tp, tp + fn) },
    aiOnFixtures: aiTotals(fixtures),
    aiOnPages: aiTotals(pages),
    meanJaccardOverTargets: meanJaccard,
  };
}

// --- metrics.md

const fixed = (value: number | null | undefined, digits = 2) =>
  value === null || value === undefined ? "—" : value.toFixed(digits);
const withCi = (value: number | null, ci: [number, number] | null) =>
  value === null || ci === null ? "—" : `${fixed(value)} [${fixed(ci[0])}, ${fixed(ci[1])}]`;
const percent = (value: number | null) => (value === null ? "—" : `${(value * 100).toFixed(1)} %`);
const meanSd = (s: Summary, digits = 2) =>
  s.mean === null
    ? "—"
    : s.sd === null
      ? fixed(s.mean, digits)
      : `${fixed(s.mean, digits)} ± ${fixed(s.sd, digits)}`;
const table = (header: string[], rows: (string | number)[][]) =>
  [
    `| ${header.join(" | ")} |`,
    `| ${header.map(() => "---").join(" | ")} |`,
    ...rows.map((row) => `| ${row.join(" | ")} |`),
  ].join("\n");

const GROUP_NAMES: Record<string, string> = {
  rules: "rules (axe + custom)",
  lighthouse: "Lighthouse",
  ai: "AI, automatic key",
  "ai-clusters": "AI, manual clusters",
};

function markdown(metrics: {
  experiment: string;
  computedAt: Date;
  labels: { aiProblems: number; labeled: number };
  overall: ReturnType<typeof overall>;
  targets: TargetMetrics[];
}): string {
  const { overall: o, targets } = metrics;
  const fixtures = targets.filter((t) => t.kind === "fixture");
  const sections = [
    `# Metrics: ${metrics.experiment}`,
    `Computed ${metrics.computedAt.toISOString()} by \`pnpm experiment metrics\` from the exported ` +
      `files; only complete runs count. AI problems labeled: ${metrics.labels.labeled} of ` +
      `${metrics.labels.aiProblems}. Definitions: docs/decisions.md.`,
    "## Runs",
    table(
      ["target", "kind", "complete runs", "audits run"],
      targets.map((t) => [t.target, t.kind, t.completeRuns, t.attempts]),
    ),
  ];

  if (fixtures.length > 0) {
    sections.push(
      "## Rules on fixtures: precision and recall",
      "Automatic matching (category + element, and the viewport where expected.json names one). " +
        "Lighthouse findings are not planted issues and are left out.",
      table(
        ["target", "TP", "FP", "FN", "precision", "recall", "missed (runs)", "extra (runs)"],
        [
          ...fixtures.map((t) => {
            const pr = t.rulesPrecisionRecall;
            const list = (tally: Record<string, number> | undefined) =>
              Object.entries(tally ?? {})
                .map(([key, n]) => `${key} (${n})`)
                .join(", ") || "—";
            return [
              t.target,
              pr?.tp ?? 0,
              pr?.fp ?? 0,
              pr?.fn ?? 0,
              fixed(pr?.precision),
              fixed(pr?.recall),
              list(pr?.missed),
              list(pr?.extra),
            ];
          }),
          [
            "**all**",
            o.rulesOnFixtures.tp,
            o.rulesOnFixtures.fp,
            o.rulesOnFixtures.fn,
            fixed(o.rulesOnFixtures.precision),
            fixed(o.rulesOnFixtures.recall),
            "",
            "",
          ],
        ],
      ),
    );
  }

  sections.push(
    "## AI findings: labels, precision and recall",
    "Strict precision counts only planted issues as correct, lenient precision any real " +
      "problem; unsure labels are left out of both, and the 95 % Wilson interval in brackets " +
      "shows how far a precision from a labeled sample can be off. Recall is over the planted " +
      "heuristic issues, per run, and only shown once every AI problem of the target is labeled.",
    table(
      [
        "target",
        "problems",
        "labeled",
        "valid",
        "invalid",
        "unsure",
        "precision strict",
        "precision lenient",
        "heuristic issues found",
        "recall",
      ],
      [
        ...targets.map((t) => {
          const a = t.aiLabels;
          const isFixture = t.kind === "fixture";
          return [
            t.target,
            a.problems,
            a.labeled,
            a.valid,
            a.invalid,
            a.unsure,
            isFixture ? fixed(a.precisionStrict) : "—",
            withCi(a.precisionLenient, a.precisionLenientCi),
            isFixture && a.recall !== null
              ? `${a.heuristicIssuesFound} / ${a.heuristicIssues}`
              : "—",
            isFixture ? fixed(a.recall) : "—",
          ];
        }),
        ...(["aiOnFixtures", "aiOnPages"] as const).map((key) => {
          const a = o[key];
          const isFixture = key === "aiOnFixtures";
          return [
            isFixture ? "**all fixtures**" : "**all pages**",
            a.problems,
            a.labeled,
            a.valid,
            a.invalid,
            a.unsure,
            isFixture ? fixed(a.precisionStrict) : "—",
            withCi(a.precisionLenient, a.precisionLenientCi),
            isFixture && a.recall !== null
              ? `${a.heuristicIssuesFound} / ${a.heuristicIssues}`
              : "—",
            isFixture ? fixed(a.recall) : "—",
          ];
        }),
      ],
    ),
    "## Stability between repetitions",
    "Problems = findings after merging. Jaccard = |A ∩ B| / |A ∪ B| for every pair of runs; " +
      "severity agreement = share of problems found in at least two runs that had the same severity in all.",
    table(
      [
        "target",
        "checks",
        "runs",
        "problems per run",
        "Jaccard",
        "distinct",
        "in all runs",
        "in one run",
        "severity agreement",
      ],
      targets.flatMap((t) =>
        Object.entries(t.stability).map(([group, s]) => [
          t.target,
          GROUP_NAMES[group] ?? group,
          s.runs,
          meanSd(s.problemsPerRun, 1),
          meanSd(s.jaccard),
          s.distinctProblems,
          s.inAllRuns,
          s.inOneRun,
          percent(s.severityAgreement),
        ]),
      ),
    ),
    table(
      ["checks", "mean Jaccard over targets"],
      Object.entries(o.meanJaccardOverTargets).map(([group, s]) => [
        GROUP_NAMES[group] ?? group,
        meanSd(s),
      ]),
    ),
    "## Same AI input in every repetition",
    "Viewport × heuristic group combinations whose request text and screenshots were byte-identical in all complete runs.",
    table(
      ["target", "identical / combinations"],
      targets.map((t) => [t.target, `${t.sameAiInput.identical} / ${t.sameAiInput.combinations}`]),
    ),
    "## Lighthouse scores (mean ± sd, min–max)",
    table(
      ["target", ...LIGHTHOUSE_CATEGORIES],
      targets.map((t) => [
        t.target,
        ...LIGHTHOUSE_CATEGORIES.map((c) => {
          const s = t.lighthouse[c];
          return s && s.mean !== null
            ? `${meanSd(s, 1)} (${fixed(s.min, 0)}–${fixed(s.max, 0)})`
            : "—";
        }),
      ]),
    ),
    "## Durations in seconds (mean ± sd)",
    table(
      ["target", "total", ...PIPELINE_STAGES],
      targets.map((t) => [
        t.target,
        meanSd(t.durationsSeconds.total, 1),
        ...PIPELINE_STAGES.map((stage) =>
          meanSd((t.durationsSeconds as Record<string, Summary>)[stage]!, 1),
        ),
      ]),
    ),
    "## AI calls (all audits run, also incomplete ones)",
    table(
      [
        "target",
        "calls",
        "failed",
        "seconds",
        "input tokens",
        "cached input",
        "output tokens",
        "reasoning",
        "dropped findings",
        "unknown selectors",
      ],
      targets.map((t) => {
        const c = t.aiCalls;
        return [
          t.target,
          c.calls,
          c.failed,
          meanSd(c.durationSeconds, 1),
          meanSd(c.inputTokens, 0),
          meanSd(c.cachedInputTokens, 0),
          meanSd(c.outputTokens, 0),
          meanSd(c.reasoningTokens, 0),
          c.droppedFindings,
          c.unknownSelectors,
        ];
      }),
    ),
  );
  return sections.join("\n\n") + "\n";
}
