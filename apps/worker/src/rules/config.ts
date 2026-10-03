// Thresholds of the custom rules. Constants in code, like the capture settings, because
// they change results. The reasoning behind each value is in docs/decisions.md.

/** Touch target size required by WCAG 2.2 SC 2.5.5 Target Size (Enhanced), level AAA. */
export const MIN_TOUCH_TARGET_PX = 44;

/**
 * WCAG 2.2 SC 2.5.8 Target Size (Minimum), level AA. Below this the finding is more
 * severe. The criterion's spacing exception (small targets far enough apart) is not
 * checked, so such a finding means "likely fails 2.5.8", not a proven failure.
 */
export const WCAG_AA_TARGET_PX = 24;

/** A consistent type scale rarely needs more distinct font sizes than this. */
export const MAX_FONT_SIZES = 6;

/**
 * Spacing values below this are fine-tuning (hairline paddings, browser defaults on form
 * controls), not part of a layout's spacing rhythm, so the spacing rule ignores them.
 */
export const MIN_SPACING_PX = 4;

/** A consistent spacing scale (e.g. 4, 8, 12, 16, 24, 32, 48, 64 px) has about this many steps. */
export const MAX_SPACING_VALUES = 8;

/** Lighthouse shows category scores below 0.5 in red; such findings are more severe. */
export const LIGHTHOUSE_LOW_SCORE = 0.5;

/** How many of the audits that lowered a Lighthouse score are named in the finding. */
export const MAX_LISTED_AUDITS = 3;
