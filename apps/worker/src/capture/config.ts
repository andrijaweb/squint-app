// Capture settings. They are constants in code, not env variables, because they shape the
// results: a run is reproducible from the commit alone. See docs/decisions.md.

/** Maximum time until the page's `load` event. */
export const PAGE_LOAD_TIMEOUT_MS = 30_000;

/** After `load`, wait up to this long for the network to go quiet (best effort). */
export const NETWORK_IDLE_TIMEOUT_MS = 5_000;

/** Pause between scroll steps, so lazy-loaded content can start loading. */
export const SCROLL_STEP_DELAY_MS = 150;

/** Pause after scrolling back to the top, so scroll-triggered effects settle. */
export const SETTLE_DELAY_MS = 500;

/**
 * At most this many viewport-height segments per viewport. Longer pages are captured
 * only down to this height, which bounds storage and the cost of the AI evaluation.
 */
export const MAX_SEGMENTS = 8;

/** At most this many elements in a DOM summary. */
export const MAX_ELEMENTS = 1500;

/** Element text is shortened to this many characters. */
export const MAX_TEXT_LENGTH = 80;

/** Fixed locale and time zone, so date formats and translations do not vary between runs. */
export const LOCALE = "sr-RS";
export const TIMEZONE = "Europe/Belgrade";

/** Language of Lighthouse's audit titles, which end up in the findings. */
export const LIGHTHOUSE_LOCALE = "sr-Latn";

/** A Lighthouse run that takes longer is stopped; the audit continues without it. */
export const LIGHTHOUSE_TIMEOUT_MS = 90_000;
