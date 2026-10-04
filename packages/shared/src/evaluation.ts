import { z } from "zod";

/** Nielsen's 10 usability heuristics, H1–H10. */
export const NIELSEN_HEURISTICS = [
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "H7",
  "H8",
  "H9",
  "H10",
] as const;
export const heuristicIdSchema = z.enum(NIELSEN_HEURISTICS);
export type HeuristicId = z.infer<typeof heuristicIdSchema>;

/**
 * The rubric the model evaluates against (apps/worker/src/evaluate/prompts/<version>/
 * rubric.json). Part of a prompt version: changing it means a new version.
 */
export const rubricSchema = z.object({
  version: z.string(),
  /** What each severity means; 1–4 as in Nielsen's severity ratings (0 "not a problem" is dropped). */
  severityScale: z.record(z.enum(["1", "2", "3", "4"]), z.string()),
  heuristics: z.array(
    z.object({
      id: heuristicIdSchema,
      name: z.string(),
      /** What can be judged from screenshots of a single page. */
      lookFor: z.array(z.string()).min(1),
    }),
  ),
  /** Heuristics evaluated together in one model call. */
  groups: z.array(z.object({ id: z.string(), heuristics: z.array(heuristicIdSchema).min(1) })),
});
export type Rubric = z.infer<typeof rubricSchema>;

/**
 * What the model must return. Deliberately loose (plain integer, plain strings): one bad
 * value should not throw away a whole call, so each finding is checked separately after
 * parsing (severity range, known selector) and invalid ones are dropped and counted.
 */
export const aiEvaluationOutputSchema = z.object({
  findings: z.array(
    z.object({
      heuristic: heuristicIdSchema,
      severity: z.int(),
      title: z.string(),
      description: z.string(),
      recommendation: z.string(),
      /** Copied from the element list given to the model; null for page-level issues. */
      selector: z.string().nullable(),
      /** 1-based number of the screenshot that shows the issue; null if none does. */
      screenshot: z.int().nullable(),
      /** What exactly is visible that supports the finding. */
      evidence: z.string(),
    }),
  ),
});
export type AiEvaluationOutput = z.infer<typeof aiEvaluationOutputSchema>;

export const AI_PROVIDERS = ["google", "mock"] as const;
export const aiProviderSchema = z.enum(AI_PROVIDERS);
export type AiProvider = z.infer<typeof aiProviderSchema>;

/** How much the model thinks; sent to Gemini as `thinkingLevel`. */
export const AI_EFFORTS = ["minimal", "low", "medium", "high"] as const;
export const aiEffortSchema = z.enum(AI_EFFORTS);
export type AiEffort = z.infer<typeof aiEffortSchema>;
