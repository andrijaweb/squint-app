import { z } from "zod";

/**
 * fixtures/<name>/expected.json: every issue deliberately planted in a fixture page. It is
 * the ground truth for the integration tests and the experiment.
 */
export const fixtureExpectationSchema = z.object({
  fixture: z.string(),
  description: z.string(),
  issues: z.array(
    z.object({
      id: z.string(),
      /** Same as the finding category, e.g. "color-contrast" or "touch-target-size". */
      category: z.string(),
      /** Null for issues about the whole page. */
      selector: z.string().nullable(),
      /** Only for issues that exist at one viewport width, e.g. touch targets at 390. */
      viewport: z.int().positive().optional(),
      description: z.string(),
      wcag: z.string().optional(),
      evidence: z.record(z.string(), z.unknown()).optional(),
    }),
  ),
});
export type FixtureExpectation = z.infer<typeof fixtureExpectationSchema>;
