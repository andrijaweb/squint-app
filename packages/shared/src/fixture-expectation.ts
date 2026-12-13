import { z } from "zod";
import { heuristicIdSchema } from "./evaluation";

// fixtures/<name>/expected.json: every issue planted in a fixture page (the ground truth).
export const fixtureExpectationSchema = z.object({
  fixture: z.string(),
  description: z.string(),
  issues: z.array(
    z.object({
      id: z.string(),
      category: z.string(),
      // Only for issues meant for the AI evaluation
      heuristic: heuristicIdSchema.optional(),
      selector: z.string().nullable(),
      // For issues at one viewport only, e.g. touch targets at 390
      viewport: z.int().positive().optional(),
      description: z.string(),
      wcag: z.string().optional(),
      evidence: z.record(z.string(), z.unknown()).optional(),
    }),
  ),
});
export type FixtureExpectation = z.infer<typeof fixtureExpectationSchema>;
