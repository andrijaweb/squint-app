import { PRIORITIES } from "@squint/shared";
import { describe, expect, it } from "vitest";
import {
  checkedViewports,
  mergeFindings,
  priorityOf,
  type CheckCoverage,
  type MergeInput,
} from "./merge-findings";

const ALL = [1440, 768, 390];

let counter = 0;
function finding(overrides: Partial<MergeInput> = {}): MergeInput {
  counter += 1;
  return {
    id: `f${counter}`,
    source: "rule",
    category: "color-contrast",
    severity: 3,
    viewport: 1440,
    selector: "#note",
    checkedViewports: ALL,
    ...overrides,
  };
}

describe("mergeFindings", () => {
  it("marks the same rule problem at other viewports as duplicates of one primary finding", () => {
    const desktop = finding({ viewport: 1440 });
    const tablet = finding({ viewport: 768 });
    const phone = finding({ viewport: 390 });

    expect(mergeFindings([phone, desktop, tablet])).toEqual([
      { id: phone.id, duplicateOfId: desktop.id, priority: null },
      { id: desktop.id, duplicateOfId: null, priority: PRIORITIES.high },
      { id: tablet.id, duplicateOfId: desktop.id, priority: null },
    ]);
  });

  it("picks the most severe finding as primary, then the widest viewport, then the first", () => {
    const desktop = finding({ viewport: 1440, severity: 2 });
    const phone = finding({ viewport: 390, severity: 3 });
    expect(mergeFindings([desktop, phone]).find((r) => r.duplicateOfId === null)?.id).toBe(
      phone.id,
    );

    // Two AI findings about the same element under the same heuristic in one call.
    const first = finding({ source: "ai", category: "nielsen-h4", severity: 2 });
    const second = finding({ source: "ai", category: "nielsen-h4", severity: 2 });
    expect(mergeFindings([first, second])[1]).toMatchObject({ duplicateOfId: first.id });
  });

  it("keeps different elements, different categories and different sources apart", () => {
    const results = mergeFindings([
      finding({ selector: "#a" }),
      finding({ selector: "#b" }),
      finding({ selector: "#a", category: "image-alt" }),
      finding({ selector: "#a", source: "ai" }),
    ]);
    expect(results.every((r) => r.duplicateOfId === null)).toBe(true);
  });

  it("never merges page-level findings", () => {
    const results = mergeFindings([
      finding({ source: "ai", category: "nielsen-h1", selector: null, viewport: 1440 }),
      finding({ source: "ai", category: "nielsen-h1", selector: null, viewport: 390 }),
    ]);
    expect(results.map((r) => r.duplicateOfId)).toEqual([null, null]);
  });

  it("raises the priority when the problem shows at every viewport its check ran at", () => {
    const at = (viewports: number[], severity: number, checked = ALL) => {
      const selector = `#${viewports.join("-")}-${severity}-${checked.join("-")}`;
      const group = viewports.map((viewport) =>
        finding({ viewport, severity, selector, checkedViewports: checked }),
      );
      return mergeFindings(group).find((r) => r.duplicateOfId === null)?.priority;
    };

    expect(at(ALL, 3)).toBe(PRIORITIES.high); // 3 + 1
    expect(at([1440, 768], 3)).toBe(PRIORITIES.medium); // 3
    expect(at(ALL, 2)).toBe(PRIORITIES.medium); // 2 + 1
    expect(at([390], 2)).toBe(PRIORITIES.low); // 2
    expect(at([390], 4)).toBe(PRIORITIES.high); // 4
    // A phone-only rule: shown at the only viewport it checks.
    expect(at([390], 2, [390])).toBe(PRIORITIES.medium); // 2 + 1
    expect(at([390], 1, [390])).toBe(PRIORITIES.low); // 1 + 1
  });
});

describe("priorityOf", () => {
  it("maps score 4–5 to high, 3 to medium and 1–2 to low", () => {
    expect([1, 2, 3, 4].map((s) => priorityOf(s, false))).toEqual([3, 3, 2, 1]);
    expect([1, 2, 3, 4].map((s) => priorityOf(s, true))).toEqual([3, 2, 1, 1]);
  });
});

describe("checkedViewports", () => {
  const coverage: CheckCoverage = {
    axeViewports: ALL,
    // The 390 px call of the "errors" group failed.
    aiViewportsByGroup: new Map([
      ["clarity", [1440, 390]],
      ["errors", [1440]],
    ]),
  };

  it("uses the viewports of the successful AI calls of the finding's heuristic group", () => {
    const ai = { source: "ai" as const, category: "nielsen-h5", viewport: 1440 };
    expect(checkedViewports(ai, "clarity", coverage)).toEqual([1440, 390]);
    expect(checkedViewports(ai, "errors", coverage)).toEqual([1440]);
  });

  it("uses the axe viewports for axe rules and the finding's own viewport for the others", () => {
    const rule = (category: string, viewport: number) =>
      checkedViewports({ source: "rule", category, viewport }, null, coverage);
    expect(rule("color-contrast", 768)).toEqual(ALL);
    expect(rule("touch-target-size", 390)).toEqual([390]);
    expect(rule("lighthouse-performance", 412)).toEqual([412]);
  });

  it("lets an AI problem seen only where the other call failed reach the higher priority", () => {
    const desktopOnly = {
      id: "ai-1",
      source: "ai" as const,
      category: "nielsen-h5",
      severity: 3,
      viewport: 1440,
      selector: "#form",
    };
    const [result] = mergeFindings([
      { ...desktopOnly, checkedViewports: checkedViewports(desktopOnly, "errors", coverage) },
    ]);
    expect(result?.priority).toBe(PRIORITIES.high);
  });
});
