// Thresholds of the custom rules. Constants, because they affect the results.

// WCAG 2.5.5 Target Size (Enhanced), level AAA
export const MIN_TOUCH_TARGET_PX = 44;

// WCAG 2.5.8 Target Size (Minimum), level AA. Below this the finding is more severe.
export const WCAG_AA_TARGET_PX = 24;

export const MAX_FONT_SIZES = 6;

// Smaller values are fine-tuning, not part of the spacing scale.
export const MIN_SPACING_PX = 4;

// A consistent spacing scale (e.g. 4, 8, 12, 16, 24, 32, 48, 64 px) has about this many steps.
export const MAX_SPACING_VALUES = 8;

// Lighthouse shows scores below 0.5 in red.
export const LIGHTHOUSE_LOW_SCORE = 0.5;

export const MAX_LISTED_AUDITS = 3;
