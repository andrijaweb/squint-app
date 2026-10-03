// Capture settings. They are constants in code, not env variables, because they shape the
// results: a run is reproducible from the commit alone. See docs/decisions.md.

/** Maximum time until the HTML document is parsed (DOMContentLoaded); after that it fails. */
export const PAGE_LOAD_TIMEOUT_MS = 30_000;

/**
 * Then wait up to this long for the `load` event. Pages with many ads or trackers may not
 * reach it for half a minute or more (blic.rs on a phone: 24 s, 2,000+ requests), so the
 * page is captured as shown and gets a page-load-incomplete warning instead of failing.
 */
export const LOAD_EVENT_TIMEOUT_MS = 15_000;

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

/**
 * Lighthouse waits at most this long for the page to load (its default is 45 s), then
 * scores what it has and adds a warning. Heavy pages (blic.rs) otherwise ran past 90 s.
 */
export const LIGHTHOUSE_MAX_WAIT_FOR_LOAD_MS = 30_000;

/** A Lighthouse run that takes longer is stopped; the audit continues without it. */
export const LIGHTHOUSE_TIMEOUT_MS = 120_000;
