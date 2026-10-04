// Evaluation settings that shape the results; like the capture settings they are constants
// in code (a run is reproducible from the commit). Model, provider and effort come from env
// variables and are stored with every call in ai_runs. See docs/decisions.md.

/** Prompt and rubric version used for new AI calls (see prompts/README.md). */
export const PROMPT_VERSION = "v1";

/** Viewports sent to the model: desktop and phone. The tablet layout is left to the rules. */
export const AI_VIEWPORT_WIDTHS = [1440, 390];

/** At most this many DOM-summary elements go into one request, in page order. */
export const MAX_AI_ELEMENTS = 400;

/** Room for adaptive thinking plus the JSON answer; thinking counts toward this limit. */
export const MAX_OUTPUT_TOKENS = 16_000;

/**
 * A single model call (including the SDK's retries) is aborted after this long and stored
 * as a failed run. A full MAX_OUTPUT_TOKENS answer at roughly 70 tokens/s takes about 230 s.
 */
export const AI_CALL_TIMEOUT_MS = 300_000;
