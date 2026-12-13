import { z } from "zod";
import { bboxSchema } from "./finding";

// The part of an axe-core run that is kept: violations and the elements they were found on.
export const axeReportSchema = z.object({
  engine: z.object({ name: z.string(), version: z.string() }),
  url: z.string(),
  tags: z.array(z.string()),
  violations: z.array(
    z.object({
      // Used as the finding category
      id: z.string(),
      impact: z.enum(["minor", "moderate", "serious", "critical"]).nullable(),
      tags: z.array(z.string()),
      help: z.string(),
      description: z.string(),
      helpUrl: z.string(),
      nodes: z.array(
        z.object({
          // Parts inside iframes or shadow roots are joined with " >>> "
          selector: z.string(),
          html: z.string(),
          failureSummary: z.string().nullable(),
          bbox: bboxSchema.nullable(),
          // e.g. { contrastRatio, fgColor, bgColor }
          data: z.record(z.string(), z.unknown()),
        }),
      ),
    }),
  ),
  // Results axe could not decide; not turned into findings
  incompleteCount: z.int().nonnegative(),
});
export type AxeReport = z.infer<typeof axeReportSchema>;
