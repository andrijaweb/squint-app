// Thresholds of the custom rules. Constants in code, like the capture settings, because
// they change results. The reasoning behind each value is in docs/decisions.md.

/** Recommended minimum touch target (WCAG 2.5.5, Apple and Google guidelines). */
export const MIN_TOUCH_TARGET_PX = 44;

/** Below this a target also fails WCAG 2.2 SC 2.5.8 (level AA), so it is more severe. */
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
