import { z } from "zod";

export const FINDING_SOURCES = ["rule", "ai"] as const;
export const findingSourceSchema = z.enum(FINDING_SOURCES);
export type FindingSource = z.infer<typeof findingSourceSchema>;

/** 1 = minor, 2 = moderate, 3 = serious, 4 = critical (same scale as axe-core impacts). */
export const severitySchema = z.int().min(1).max(4);
export type Severity = z.infer<typeof severitySchema>;

/**
 * Priority of a problem in the report, set by the merge stage: 1 = high, 2 = medium,
 * 3 = low (as P1–P3 in bug trackers). Computed from severity and how many of the checked
 * viewports show the problem; see apps/worker/src/merge.
 */
export const PRIORITIES = { high: 1, medium: 2, low: 3 } as const;
export const prioritySchema = z.literal([PRIORITIES.high, PRIORITIES.medium, PRIORITIES.low]);
export type Priority = z.infer<typeof prioritySchema>;

/** Bounding box in CSS pixels, relative to the top-left corner of the full page. */
export const bboxSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number().nonnegative(),
  height: z.number().nonnegative(),
});
export type Bbox = z.infer<typeof bboxSchema>;

// Fields without the cross-field checks, so subsets can be derived with .omit()
// (Zod does not allow omit/pick on a schema that has refinements).
const findingFields = z.object({
  id: z.uuid(),
  auditId: z.uuid(),
  /** The AI call that produced this finding; null for rule findings. */
  aiRunId: z.uuid().nullable(),
  source: findingSourceSchema,
  category: z.string().min(1),
  /** Nielsen heuristic, only for AI findings. */
  heuristic: z.string().nullable(),
  severity: severitySchema,
  /** Viewport width in CSS pixels (1440, 768 or 390). */
  viewport: z.int().positive(),
  /** Null for findings about the whole page, e.g. too many font sizes. */
  selector: z.string().nullable(),
  bbox: bboxSchema.nullable(),
  title: z.string().min(1),
  description: z.string(),
  recommendation: z.string(),
  /** Measured facts behind the finding, e.g. a contrast ratio. */
  evidence: z.record(z.string(), z.unknown()),
  promptVersion: z.string().nullable(),
  /**
   * Set by the merge stage when another finding describes the same problem (same source,
   * category and selector, usually at another viewport). Duplicates are kept, not deleted.
   */
  duplicateOfId: z.uuid().nullable(),
  /** Set by the merge stage on findings that are not duplicates; null before merging. */
  priority: prioritySchema.nullable(),
});

export const findingSchema = findingFields
  // Traceability: an AI finding must point to the exact call and prompt that produced it.
  .refine((f) => f.source === "rule" || (f.aiRunId !== null && f.promptVersion !== null), {
    message: "AI findings need aiRunId and promptVersion",
    path: ["aiRunId"],
  })
  .refine((f) => f.source === "ai" || f.aiRunId === null, {
    message: "Rule findings cannot have aiRunId",
    path: ["aiRunId"],
  })
  .refine((f) => f.duplicateOfId === null || f.priority === null, {
    message: "Duplicates have no priority; their primary finding has it",
    path: ["priority"],
  });
export type Finding = z.infer<typeof findingSchema>;

/**
 * A finding before it is stored, as a rule or the AI evaluation returns it. The pipeline
 * adds the IDs, the source and, for AI findings, aiRunId and promptVersion; the merge
 * stage later sets duplicateOfId and priority.
 */
export const findingDraftSchema = findingFields.omit({
  id: true,
  auditId: true,
  aiRunId: true,
  source: true,
  promptVersion: true,
  duplicateOfId: true,
  priority: true,
});
export type FindingDraft = z.infer<typeof findingDraftSchema>;
