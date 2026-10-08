import { describe, expect, it } from "vitest";
import type { FindingView } from "./audits";
import { buildReport, deviceOf, isMerged } from "./report";

let counter = 0;
function finding(overrides: Partial<FindingView> = {}): FindingView {
  counter += 1;
  return {
    id: `f${counter}`,
    source: "rule",
    category: "color-contrast",
    heuristic: null,
    severity: 3,
    viewport: 1440,
    selector: `#e${counter}`,
    bbox: null,
    title: "Nedovoljan kontrast teksta",
    description: `Opis ${counter}`,
    recommendation: "Potamnite tekst.",
    duplicateOfId: null,
    priority: 2,
    ...overrides,
  };
}

describe("buildReport", () => {
  it("lists each problem once, with the viewports of its duplicates", () => {
    const primary = finding({ viewport: 768, priority: 1 });
    const findings = [
      finding({ id: "d1", viewport: 390, duplicateOfId: primary.id, priority: null }),
      primary,
      finding({ id: "d2", viewport: 1440, duplicateOfId: primary.id, priority: null }),
    ];
    const report = buildReport(findings);

    expect(report.items).toHaveLength(1);
    expect(report.items[0]?.elements).toEqual([
      {
        findingId: primary.id,
        selector: primary.selector,
        description: primary.description,
        viewports: [1440, 768, 390],
        boxes: [
          { viewport: 1440, bbox: null },
          { viewport: 768, bbox: null },
          { viewport: 390, bbox: null },
        ],
      },
    ]);
    expect(report).toMatchObject({ findingCount: 3, problemCount: 1 });
    expect(report.counts[1]).toEqual({ rule: 1, ai: 0 });
  });

  it("keeps where the element is at every viewport, duplicates included", () => {
    const desktop = { x: 10, y: 20, width: 30, height: 40 };
    const phone = { x: 1, y: 2, width: 3, height: 4 };
    const primary = finding({ viewport: 1440, bbox: desktop });
    const report = buildReport([
      primary,
      finding({ viewport: 390, bbox: phone, duplicateOfId: primary.id, priority: null }),
    ]);
    expect(report.items[0]?.elements[0]?.boxes).toEqual([
      { viewport: 1440, bbox: desktop },
      { viewport: 390, bbox: phone },
    ]);
  });

  it("groups rule problems by priority and kind, but keeps every AI problem separate", () => {
    const report = buildReport([
      finding({ priority: 1 }),
      finding({ priority: 1 }),
      finding({ priority: 2 }),
      finding({ source: "ai", category: "nielsen-h4", heuristic: "H4", priority: 2 }),
      finding({ source: "ai", category: "nielsen-h4", heuristic: "H4", priority: 2 }),
    ]);

    expect(report.items.map((i) => [i.priority, i.source, i.elements.length])).toEqual([
      [1, "rule", 2],
      [2, "rule", 1],
      [2, "ai", 1],
      [2, "ai", 1],
    ]);
    expect(report.counts).toEqual({
      1: { rule: 2, ai: 0 },
      2: { rule: 1, ai: 2 },
      3: { rule: 0, ai: 0 },
    });
  });

  it("orders entries of one priority by number of problems, then by severity", () => {
    const report = buildReport([
      finding({ category: "a", title: "A", severity: 4 }),
      finding({ category: "b", title: "B", severity: 2 }),
      finding({ category: "b", title: "B", severity: 2 }),
      finding({ category: "c", title: "C", severity: 3 }),
    ]);
    expect(report.items.map((i) => i.title)).toEqual(["B", "A", "C"]);
  });
});

describe("isMerged", () => {
  it("is false for audits made before the merge stage", () => {
    expect(isMerged([finding({ priority: null })])).toBe(false);
    expect(isMerged([finding({ priority: null }), finding({ priority: 3 })])).toBe(true);
  });
});

describe("deviceOf", () => {
  it.each([
    [1440, "desktop"],
    [768, "tablet"],
    [390, "mobile"],
  ] as const)("%i px is %s", (width, device) => {
    expect(deviceOf(width)).toBe(device);
  });
});
