// Capture settings. Constants, not env variables, because they affect the results.

// Until the HTML is parsed; after that the audit fails.
export const PAGE_LOAD_TIMEOUT_MS = 30_000;

// Then wait for the `load` event. Pages with many ads may never reach it,
// so they are captured as shown, with a warning.
export const LOAD_EVENT_TIMEOUT_MS = 15_000;

export const NETWORK_IDLE_TIMEOUT_MS = 5_000;

// Scroll in half-viewport steps with a pause, so lazy-loaded content appears.
export const SCROLL_STEP_FRACTION = 0.5;
export const SCROLL_STEP_DELAY_MS = 400;

export const SCROLL_END_IDLE_TIMEOUT_MS = 2_000;

export const SETTLE_DELAY_MS = 500;

// Longer pages are captured only down to this height (storage and AI cost).
export const MAX_SEGMENTS = 8;

export const MAX_ELEMENTS = 1500;

export const MAX_TEXT_LENGTH = 80;

// Fixed, so date formats do not vary between runs.
export const LOCALE = "sr-RS";
export const TIMEZONE = "Europe/Belgrade";

// Language of Lighthouse's audit titles, which end up in the findings.
export const LIGHTHOUSE_LOCALE = "sr-Latn";

// Lighthouse's default is 45 s; heavy pages otherwise ran past 90 s.
export const LIGHTHOUSE_MAX_WAIT_FOR_LOAD_MS = 30_000;

// After this the audit continues without Lighthouse.
export const LIGHTHOUSE_TIMEOUT_MS = 120_000;
