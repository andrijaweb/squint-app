// Evaluation settings. Constants, not env variables, because they affect the results.

// Prompt and rubric version used for new AI calls
export const PROMPT_VERSION = "v2";

// Desktop and phone; the tablet is left to the rules.
export const AI_VIEWPORT_WIDTHS = [1440, 390];

export const MAX_AI_ELEMENTS = 400;

// Thinking counts toward this limit too.
export const MAX_OUTPUT_TOKENS = 16_000;

// A call is aborted after this long and stored as failed.
export const AI_CALL_TIMEOUT_MS = 300_000;
