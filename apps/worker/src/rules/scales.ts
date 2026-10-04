import type { DomSummary, FindingDraft } from "@squint/shared";
import { MAX_FONT_SIZES, MAX_SPACING_VALUES, MIN_SPACING_PX } from "./config";
import { ruleTexts } from "./texts";

/** Too many distinct font sizes among elements that show text. One page-level finding. */
export function typeScaleFindings(summary: DomSummary): FindingDraft[] {
  const counts = new Map<number, number>();
  for (const element of summary.elements) {
    if (element.text === "") continue;
    // Half-pixel steps, so 15.98px and 16px (rem rounding) count as one size.
    const size = Math.round(element.fontSize * 2) / 2;
    counts.set(size, (counts.get(size) ?? 0) + 1);
  }
  if (counts.size <= MAX_FONT_SIZES) return [];

  const sizes = [...counts.keys()].sort((a, b) => a - b);
  return [
    {
      category: "type-scale",
      heuristic: null,
      severity: 2,
      viewport: summary.viewport.width,
      selector: null,
      bbox: null,
      ...ruleTexts.typeScale(sizes, MAX_FONT_SIZES),
      evidence: {
        limit: MAX_FONT_SIZES,
        sizes: sizes.map((size) => ({ size, count: counts.get(size) })),
      },
    },
  ];
}

/**
 * Too many distinct spacing values (margins, paddings, gaps). Values are rounded to whole
 * pixels (12.7 and 13 are the same step to a reader) and tiny ones are ignored. One
 * page-level finding.
 */
export function spacingScaleFindings(summary: DomSummary): FindingDraft[] {
  const counts = new Map<number, number>();
  for (const { value, count } of summary.spacing) {
    if (value < MIN_SPACING_PX) continue;
    const px = Math.round(value);
    counts.set(px, (counts.get(px) ?? 0) + count);
  }
  if (counts.size <= MAX_SPACING_VALUES) return [];

  const values = [...counts.keys()].sort((a, b) => a - b);

  return [
    {
      category: "spacing-scale",
      heuristic: null,
      severity: 1,
      viewport: summary.viewport.width,
      selector: null,
      bbox: null,
      ...ruleTexts.spacingScale(values, MAX_SPACING_VALUES),
      evidence: {
        limit: MAX_SPACING_VALUES,
        ignoredBelow: MIN_SPACING_PX,
        values: values.map((value) => ({ value, count: counts.get(value) })),
      },
    },
  ];
}
