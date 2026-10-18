import { describe, expect, it } from "vitest";
import {
  countAiLabels,
  jaccard,
  keyedRun,
  matchRuleProblems,
  parseLabels,
  problemsOf,
  stability,
  summarize,
  wilson,
  type FindingRow,
  type Problem,
} from "./metrics";

const row = (overrides: Partial<FindingRow>): FindingRow => ({
  id: "f1",
  auditId: "a1",
  source: "rule",
  category: "color-contrast",
  heuristic: null,
  severity: 3,
  viewport: 1440,
  selector: "#note",
  duplicateOfId: null,
  problemKey: "color-contrast|#note",
  ...overrides,
});

const problem = (overrides: Partial<Problem>): Problem => ({
  id: "p1",
  auditId: "a1",
  group: "ai",
  key: "H6|#email",
  category: "nielsen-h6",
  heuristic: "H6",
  selector: "#email",
  severity: 2,
  viewports: [1440],
  ...overrides,
});

describe("summarize and jaccard", () => {
  it("gives the mean and the sample standard deviation", () => {
    expect(summarize([2, 4, 4, 4, 5, 5, 7, 9])).toMatchObject({ n: 8, mean: 5, min: 2, max: 9 });
    expect(summarize([2, 4, 4, 4, 5, 5, 7, 9]).sd).toBeCloseTo(2.138, 3);
    expect(summarize([3])).toEqual({ n: 1, mean: 3, sd: null, min: 3, max: 3 });
    expect(summarize([]).mean).toBeNull();
  });

  it("treats two empty sets as identical", () => {
    expect(jaccard(new Set(["a", "b"]), new Set(["b", "c"]))).toBeCloseTo(1 / 3);
    expect(jaccard(new Set(), new Set())).toBe(1);
    expect(jaccard(new Set(["a"]), new Set())).toBe(0);
  });
});

describe("wilson", () => {
  it("gives the 95 % Wilson interval and stays within [0, 1]", () => {
    const [low, high] = wilson(8, 10) ?? [];
    expect(low).toBeCloseTo(0.49, 2);
    expect(high).toBeCloseTo(0.943, 3);
    expect(wilson(10, 10)?.[1]).toBe(1);
    expect(wilson(0, 10)?.[0]).toBe(0);
    expect(wilson(0, 0)).toBeNull();
  });
});

describe("problemsOf", () => {
  it("keeps primary findings with the viewports of their duplicates", () => {
    const problems = problemsOf([
      row({}),
      row({ id: "f2", viewport: 390, duplicateOfId: "f1" }),
      row({ id: "f3", category: "lighthouse-seo", selector: null, viewport: 412 }),
      row({ id: "f4", source: "ai", category: "nielsen-h6", heuristic: "H6" }),
    ]);
    expect(problems.map((p) => [p.id, p.group, p.viewports])).toEqual([
      ["f1", "rules", [1440, 390]],
      ["f3", "lighthouse", [412]],
      ["f4", "ai", [1440]],
    ]);
  });
});

describe("stability", () => {
  it("compares every pair of runs", () => {
    const result = stability([
      new Map([
        ["a", 2],
        ["b", 3],
      ]),
      new Map([
        ["a", 2],
        ["b", 2],
      ]),
      new Map([["a", 2]]),
    ]);
    // pairs: {a,b}-{a,b} = 1, {a,b}-{a} = 0.5, {a,b}-{a} = 0.5
    expect(result.jaccard.n).toBe(3);
    expect(result.jaccard.mean).toBeCloseTo(2 / 3);
    expect(result.problemsPerRun.mean).toBeCloseTo(5 / 3);
    expect(result).toMatchObject({ runs: 3, distinctProblems: 2, inAllRuns: 1, inOneRun: 0 });
    // "a" always has severity 2, "b" has 3 and 2
    expect(result.severityAgreement).toBe(0.5);
  });

  it("is fully stable for identical runs and has no pairs for one run", () => {
    const run = new Map([["a", 1]]);
    expect(stability([run, run]).jaccard.mean).toBe(1);
    expect(stability([run]).jaccard.n).toBe(0);
  });

  it("keys a run by any key function, keeping the highest severity", () => {
    const run = keyedRun(
      [problem({ severity: 2 }), problem({ id: "p2", key: "H6|#name", severity: 3 })],
      () => "cluster-1",
    );
    expect([...run]).toEqual([["cluster-1", 3]]);
  });
});

describe("matchRuleProblems", () => {
  const issues = [
    { id: "i1", category: "color-contrast", selector: "#note", description: "" },
    { id: "i2", category: "touch-target-size", selector: "#prev", viewport: 390, description: "" },
  ];

  it("counts true positives, false positives and missed issues", () => {
    const result = matchRuleProblems(
      [
        problem({ group: "rules", category: "color-contrast", selector: "#note", key: "k1" }),
        problem({ group: "rules", category: "image-alt", selector: "#img", key: "k2" }),
      ],
      issues,
    );
    expect(result).toEqual({ tp: 1, fp: 1, fn: 1, missed: ["i2"], extra: ["k2"] });
  });

  it("requires the viewport an issue names", () => {
    const atDesktop = problem({
      category: "touch-target-size",
      selector: "#prev",
      viewports: [1440],
    });
    expect(matchRuleProblems([atDesktop], issues).tp).toBe(0);
    expect(matchRuleProblems([{ ...atDesktop, viewports: [390] }], issues).tp).toBe(1);
  });
});

describe("parseLabels", () => {
  const problems = new Map([
    ["p1", { target: "order-form", autoKey: "H6|#email" }],
    ["p2", { target: "order-form", autoKey: "H5|#date" }],
  ]);
  const issueIds = new Map([["order-form", new Set(["order-form-1", "order-form-2"])]]);

  it("reads verdicts, matches and clusters, defaulting the cluster to the key", () => {
    const labels = parseLabels(
      [
        { finding_id: "p1", cluster: "", verdict: "Valid", matches: "order-form-1, order-form-2" },
        { finding_id: "p2", cluster: "date-format", verdict: "", matches: "" },
      ],
      problems,
      issueIds,
    );
    expect(labels.get("p1")).toEqual({
      cluster: "H6|#email",
      verdict: "valid",
      matches: ["order-form-1", "order-form-2"],
    });
    expect(labels.get("p2")).toEqual({ cluster: "date-format", verdict: null, matches: [] });
  });

  it("collects every error with its row number", () => {
    expect(() =>
      parseLabels(
        [
          { finding_id: "p1", verdict: "maybe", matches: "" },
          { finding_id: "p2", verdict: "invalid", matches: "order-form-9" },
          { finding_id: "zz", verdict: "valid", matches: "" },
        ],
        problems,
        issueIds,
      ),
    ).toThrow(
      [
        "labels.csv:",
        'row 2: verdict "maybe" is not one of valid, invalid, unsure',
        'row 3: "order-form-9" is not a planted issue of order-form',
        'row 3: a problem that matches a planted issue must be "valid"',
        'row 4: unknown finding_id "zz"',
      ].join("\n"),
    );
  });

  it("requires a row for every AI problem", () => {
    expect(() =>
      parseLabels([{ finding_id: "p1", verdict: "", matches: "" }], problems, issueIds),
    ).toThrow("no row for 1 AI problems, e.g. p2");
  });
});

describe("countAiLabels", () => {
  it("computes strict and lenient precision and per-run recall", () => {
    const runs = [
      [problem({ id: "a" }), problem({ id: "b" }), problem({ id: "c" })],
      [problem({ id: "d" }), problem({ id: "e" })],
    ];
    const labels = new Map([
      ["a", { cluster: "x", verdict: "valid" as const, matches: ["h1"] }],
      ["b", { cluster: "x", verdict: "valid" as const, matches: ["h1"] }], // same issue again
      ["c", { cluster: "y", verdict: "invalid" as const, matches: [] }],
      ["d", { cluster: "z", verdict: "valid" as const, matches: [] }],
      ["e", { cluster: "w", verdict: "unsure" as const, matches: [] }],
    ]);
    expect(countAiLabels(runs, labels, ["h1", "h2"])).toEqual({
      problems: 5,
      labeled: 5,
      valid: 3,
      invalid: 1,
      unsure: 1,
      matched: 2,
      precisionStrict: 2 / 4,
      precisionLenient: 3 / 4,
      precisionLenientCi: wilson(3, 4),
      heuristicIssues: 4,
      heuristicIssuesFound: 1,
      recall: 1 / 4,
    });
  });

  it("counts unlabeled problems but leaves them out of precision", () => {
    const counts = countAiLabels([[problem({ id: "a" })]], new Map(), []);
    expect(counts).toMatchObject({ problems: 1, labeled: 0, precisionLenient: null, recall: null });
  });

  it("gives no recall until every problem is labeled", () => {
    const runs = [[problem({ id: "a" }), problem({ id: "b" })]];
    const partly = new Map([["a", { cluster: "x", verdict: "valid" as const, matches: ["h1"] }]]);
    expect(countAiLabels(runs, partly, ["h1"])).toMatchObject({
      heuristicIssuesFound: 1,
      precisionStrict: 1,
      recall: null,
    });
  });
});
