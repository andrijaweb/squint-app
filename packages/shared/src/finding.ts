import { z } from "zod";

export const FINDING_SOURCES = ["rule", "ai"] as const;
export const findingSourceSchema = z.enum(FINDING_SOURCES);
export type FindingSource = z.infer<typeof findingSourceSchema>;

/** Bounding box in CSS pixels, relative to the top-left corner of the full page. */
export const bboxSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number().nonnegative(),
  height: z.number().nonnegative(),
});
export type Bbox = z.infer<typeof bboxSchema>;

export const findingSchema = z
  .object({
    id: z.uuid(),
    auditId: z.uuid(),
    /** The AI call that produced this finding; null for rule findings. */
    aiRunId: z.uuid().nullable(),
    source: findingSourceSchema,
    category: z.string().min(1),
    /** Nielsen heuristic, only for AI findings. */
    heuristic: z.string().nullable(),
    severity: z.int().min(1).max(4),
    /** Viewport width in CSS pixels (1440, 768 or 390). */
    viewport: z.int().positive(),
    selector: z.string().nullable(),
    bbox: bboxSchema.nullable(),
    title: z.string().min(1),
    description: z.string(),
    recommendation: z.string(),
    /** Measured facts behind the finding, e.g. a contrast ratio. */
    evidence: z.record(z.string(), z.unknown()),
    promptVersion: z.string().nullable(),
  })
  // Traceability: an AI finding must point to the exact call and prompt that produced it.
  .refine((f) => f.source === "rule" || (f.aiRunId !== null && f.promptVersion !== null), {
    message: "AI findings need aiRunId and promptVersion",
    path: ["aiRunId"],
  })
  .refine((f) => f.source === "ai" || f.aiRunId === null, {
    message: "Rule findings cannot have aiRunId",
    path: ["aiRunId"],
  });
export type Finding = z.infer<typeof findingSchema>;
