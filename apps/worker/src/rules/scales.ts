import type { DomSummary, RuleFinding } from "@squint/shared";
import { MAX_FONT_SIZES, MAX_SPACING_VALUES } from "./config";
import { ruleTexts } from "./texts";

/** Too many distinct font sizes among elements that show text. One page-level finding. */
export function typeScaleFindings(summary: DomSummary): RuleFinding[] {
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

/** Too many distinct spacing values (margins, paddings, gaps). One page-level finding. */
export function spacingScaleFindings(summary: DomSummary): RuleFinding[] {
  if (summary.spacing.length <= MAX_SPACING_VALUES) return [];

  return [
    {
      category: "spacing-scale",
      heuristic: null,
      severity: 1,
      viewport: summary.viewport.width,
      selector: null,
      bbox: null,
      ...ruleTexts.spacingScale(
        summary.spacing.map((s) => s.value),
        MAX_SPACING_VALUES,
      ),
      evidence: { limit: MAX_SPACING_VALUES, values: summary.spacing },
    },
  ];
}
