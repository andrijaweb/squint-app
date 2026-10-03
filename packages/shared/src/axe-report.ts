import { z } from "zod";
import { bboxSchema } from "./finding";

/**
 * The part of an axe-core run that is kept: violations with the elements they were found
 * on. Passes are dropped (large and not needed); the engine version is kept so results
 * can be traced to the exact axe-core release.
 */
export const axeReportSchema = z.object({
  engine: z.object({ name: z.string(), version: z.string() }),
  url: z.string(),
  /** WCAG tags the run was limited to, e.g. ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]. */
  tags: z.array(z.string()),
  violations: z.array(
    z.object({
      /** axe rule ID, e.g. "color-contrast"; used as the finding category. */
      id: z.string(),
      impact: z.enum(["minor", "moderate", "serious", "critical"]).nullable(),
      tags: z.array(z.string()),
      help: z.string(),
      description: z.string(),
      helpUrl: z.string(),
      nodes: z.array(
        z.object({
          /** CSS selector; parts inside iframes or shadow roots are joined with " >>> ". */
          selector: z.string(),
          html: z.string(),
          failureSummary: z.string().nullable(),
          /** Position on the full page, measured right after the run; null if not found. */
          bbox: bboxSchema.nullable(),
          /** Data the failing checks reported, e.g. { contrastRatio, fgColor, bgColor }. */
          data: z.record(z.string(), z.unknown()),
        }),
      ),
    }),
  ),
  /** Number of results axe could not decide (need manual review); not turned into findings. */
  incompleteCount: z.int().nonnegative(),
});
export type AxeReport = z.infer<typeof axeReportSchema>;
