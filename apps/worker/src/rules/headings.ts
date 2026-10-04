import type { DomSummary, FindingDraft } from "@squint/shared";
import { ruleTexts } from "./texts";

const headingsOf = (summary: DomSummary) =>
  summary.elements.filter((element) => element.headingLevel !== null);

/** More than one level-1 heading. Reported once, on the second h1. */
export function multipleH1Findings(summary: DomSummary): FindingDraft[] {
  const h1s = headingsOf(summary).filter((element) => element.headingLevel === 1);
  const second = h1s[1];
  if (!second) return [];
  return [
    {
      category: "multiple-h1",
      heuristic: null,
      severity: 2,
      viewport: summary.viewport.width,
      selector: second.selector,
      bbox: second.bbox,
      ...ruleTexts.multipleH1(h1s.length),
      evidence: { count: h1s.length, selectors: h1s.map((h) => h.selector) },
    },
  ];
}

/** A heading more than one level deeper than the heading before it, e.g. h2 then h4. */
export function skippedHeadingLevelFindings(summary: DomSummary): FindingDraft[] {
  const findings: FindingDraft[] = [];
  let previous: number | null = null;
  for (const heading of headingsOf(summary)) {
    const level = heading.headingLevel ?? 0;
    if (previous !== null && level > previous + 1) {
      findings.push({
        category: "skipped-heading-level",
        heuristic: null,
        severity: 2,
        viewport: summary.viewport.width,
        selector: heading.selector,
        bbox: heading.bbox,
        ...ruleTexts.skippedHeadingLevel(previous, level),
        evidence: { previousLevel: previous, level, text: heading.text },
      });
    }
    previous = level;
  }
  return findings;
}
