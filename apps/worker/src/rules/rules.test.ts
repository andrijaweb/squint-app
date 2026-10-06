import { findingDraftSchema } from "@squint/shared";
import { describe, expect, it } from "vitest";
import { axeFindings } from "./axe-findings";
import { MAX_FONT_SIZES, MAX_SPACING_VALUES } from "./config";
import { multipleH1Findings, skippedHeadingLevelFindings } from "./headings";
import { ruleCheckedViewports, runRules } from "./run-rules";
import { spacingScaleFindings, typeScaleFindings } from "./scales";
import {
  axeReport,
  button,
  DESKTOP,
  element,
  heading,
  lighthouseReport,
  PHONE,
  summary,
} from "./test-helpers";
import { touchTargetFindings } from "./touch-targets";

describe("touchTargetFindings", () => {
  it("flags interactive elements under 44×44 px, more severely under 24 px", () => {
    const small = button(40, 40, { selector: "#small" });
    const tiny = button(20, 20, { selector: "#tiny" });
    const findings = touchTargetFindings(summary([small, tiny, button(44, 44)], PHONE));

    expect(findings.map((f) => [f.selector, f.severity])).toEqual([
      ["#small", 2],
      ["#tiny", 3],
    ]);
    expect(findings[0]?.evidence).toMatchObject({ width: 40, height: 40, minimum: 44 });
  });

  it("skips links inside running text and non-interactive elements", () => {
    const inline = element({
      tag: "a",
      role: "link",
      inlineInText: true,
      bbox: { x: 0, y: 0, width: 30, height: 18 },
    });
    const text = element({ bbox: { x: 0, y: 0, width: 30, height: 18 } });
    const anchorWithoutHref = element({
      tag: "a",
      role: null,
      bbox: { x: 0, y: 0, width: 30, height: 18 },
    });

    expect(touchTargetFindings(summary([inline, text, anchorWithoutHref], PHONE))).toEqual([]);
  });

  it("counts elements with an interactive role, not only interactive tags", () => {
    const fakeButton = element({
      tag: "div",
      role: "button",
      bbox: { x: 0, y: 0, width: 30, height: 30 },
    });
    expect(touchTargetFindings(summary([fakeButton], PHONE))).toHaveLength(1);
  });
});

describe("multipleH1Findings", () => {
  it("reports a second h1 once, on that heading", () => {
    const first = heading(1, { selector: "#first" });
    const second = heading(1, { selector: "#second" });
    const third = heading(1, { selector: "#third" });
    const findings = multipleH1Findings(summary([first, second, third]));

    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ selector: "#second", evidence: { count: 3 } });
  });

  it("accepts a single h1", () => {
    expect(multipleH1Findings(summary([heading(1), heading(2)]))).toEqual([]);
  });
});

describe("skippedHeadingLevelFindings", () => {
  it("flags a heading that skips a level", () => {
    const skipped = heading(4, { selector: "#deep" });
    const findings = skippedHeadingLevelFindings(summary([heading(1), heading(2), skipped]));

    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      selector: "#deep",
      evidence: { previousLevel: 2, level: 4 },
    });
  });

  it("allows going back up and does not judge the first heading", () => {
    const levels = [2, 3, 4, 2, 3, 1, 2];
    expect(skippedHeadingLevelFindings(summary(levels.map((l) => heading(l))))).toEqual([]);
  });
});

describe("typeScaleFindings", () => {
  const withSizes = (sizes: number[]) => summary(sizes.map((fontSize) => element({ fontSize })));

  it(`flags more than ${MAX_FONT_SIZES} distinct font sizes`, () => {
    const findings = typeScaleFindings(withSizes([12, 13, 14, 16, 18, 20, 24, 24]));

    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ category: "type-scale", selector: null });
    expect(findings[0]?.evidence.sizes).toEqual([
      { size: 12, count: 1 },
      { size: 13, count: 1 },
      { size: 14, count: 1 },
      { size: 16, count: 1 },
      { size: 18, count: 1 },
      { size: 20, count: 1 },
      { size: 24, count: 2 },
    ]);
  });

  it(`accepts ${MAX_FONT_SIZES} sizes and merges sizes that differ by rem rounding`, () => {
    expect(typeScaleFindings(withSizes([12, 14, 15.98, 16, 20, 24, 32]))).toEqual([]);
  });

  it("ignores elements without text", () => {
    const icons = [10, 11, 13, 17, 19, 21, 23].map((fontSize) => element({ fontSize, text: "" }));
    expect(typeScaleFindings(summary(icons))).toEqual([]);
  });
});

describe("spacingScaleFindings", () => {
  const withValues = (values: number[]) =>
    summary(
      [],
      DESKTOP,
      values.map((value) => ({ value, count: 1 })),
    );

  it(`flags more than ${MAX_SPACING_VALUES} distinct spacing values`, () => {
    const findings = spacingScaleFindings(withValues([4, 7, 8, 12, 15, 16, 22, 24, 31]));
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ category: "spacing-scale", severity: 1, selector: null });
  });

  it(`accepts a scale of ${MAX_SPACING_VALUES} values`, () => {
    expect(spacingScaleFindings(withValues([4, 8, 12, 16, 24, 32, 48, 64]))).toEqual([]);
  });

  it("ignores tiny values and merges values that round to the same pixel", () => {
    const values = [0.5, 1, 2, 3.5, 4, 8, 12, 12.4, 16, 24, 32, 48, 64];
    expect(spacingScaleFindings(withValues(values))).toEqual([]);
  });
});

describe("axeFindings", () => {
  const report = axeReport([
    {
      id: "color-contrast",
      impact: "serious",
      tags: ["cat.color", "wcag2aa", "wcag143"],
      help: "Elements must meet minimum color contrast ratio thresholds",
      description: "Ensure the contrast ...",
      helpUrl: "https://dequeuniversity.com/rules/axe/4.13/color-contrast",
      nodes: [
        {
          selector: "#note",
          html: '<p id="note">Note</p>',
          failureSummary: "Fix any of the following: ...",
          bbox: { x: 10, y: 20, width: 300, height: 24 },
          data: {
            contrastRatio: 2.32,
            fgColor: "#aaaaaa",
            bgColor: "#ffffff",
            expectedContrastRatio: "4.5:1",
          },
        },
      ],
    },
    {
      id: "some-rare-rule",
      impact: "critical",
      tags: ["wcag2a"],
      help: "Rare rule help",
      description: "Rare rule description",
      helpUrl: "https://example.com/rare",
      nodes: [{ selector: "#x", html: "<div id=x>", failureSummary: null, bbox: null, data: {} }],
    },
  ]);

  it("turns each violating element into a finding with severity from the impact", () => {
    const [contrast, rare] = axeFindings(report, 1440);

    expect(contrast).toMatchObject({
      category: "color-contrast",
      severity: 3,
      viewport: 1440,
      selector: "#note",
      bbox: { x: 10, y: 20, width: 300, height: 24 },
      title: "Nedovoljan kontrast teksta",
    });
    expect(contrast?.description).toContain("2.32:1");
    expect(contrast?.evidence).toMatchObject({
      contrastRatio: 2.32,
      engine: "axe-core 4.13.0",
      wcag: ["wcag2aa", "wcag143"],
    });
    expect(rare).toMatchObject({ severity: 4, title: "Rare rule help" });
    expect(rare?.recommendation).toContain("https://example.com/rare");
  });
});

describe("runRules", () => {
  it("runs each rule on the viewports it is defined for, with valid findings", () => {
    const desktop = summary([heading(1), heading(1), button(30, 30)], DESKTOP);
    const phone = summary([heading(1), heading(1), button(30, 30)], PHONE);
    const findings = runRules([
      { summary: phone, axeReport: null },
      { summary: desktop, axeReport: null },
    ]);

    expect(findings.map((f) => `${f.category}@${f.viewport}`).sort()).toEqual([
      "multiple-h1@1440",
      "touch-target-size@390",
    ]);
    for (const finding of findings) expect(findingDraftSchema.parse(finding)).toBeTruthy();
  });
});

describe("ruleCheckedViewports", () => {
  const AXE_VIEWPORTS = [1440, 768, 390];

  it("gives axe findings every viewport with an axe report", () => {
    expect(ruleCheckedViewports("color-contrast", 768, AXE_VIEWPORTS)).toEqual(AXE_VIEWPORTS);
  });

  it("gives every other rule only the viewport of its finding", () => {
    const sizes = [12, 13, 14, 16, 18, 20, 24, 32].map((fontSize) => element({ fontSize }));
    const spacing = [4, 8, 12, 16, 20, 24, 32, 40, 48].map((value) => ({ value, count: 1 }));
    const desktop = summary(
      [heading(1), heading(1), heading(4), ...sizes, button(30, 30)],
      DESKTOP,
      spacing,
    );
    const phone = summary([button(30, 30)], PHONE);
    const lighthouse = lighthouseReport([
      { id: "performance", title: "Performanse", score: 0.4, failingAudits: [] },
      { id: "seo", title: "SEO", score: 0.8, failingAudits: [] },
    ]);
    const findings = runRules(
      [
        { summary: desktop, axeReport: null },
        { summary: phone, axeReport: null },
      ],
      lighthouse,
    );

    // Each custom rule fires once here, so each one is checked against the list.
    expect(new Set(findings.map((f) => f.category))).toEqual(
      new Set([
        "touch-target-size",
        "multiple-h1",
        "skipped-heading-level",
        "type-scale",
        "spacing-scale",
        "lighthouse-performance",
        "lighthouse-seo",
      ]),
    );
    for (const finding of findings) {
      expect(ruleCheckedViewports(finding.category, finding.viewport, AXE_VIEWPORTS)).toEqual([
        finding.viewport,
      ]);
    }
  });
});
