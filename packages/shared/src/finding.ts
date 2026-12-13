import { z } from "zod";

export const FINDING_SOURCES = ["rule", "ai"] as const;
export const findingSourceSchema = z.enum(FINDING_SOURCES);
export type FindingSource = z.infer<typeof findingSourceSchema>;

// 1 = minor, 2 = moderate, 3 = serious, 4 = critical (as in axe-core)
export const severitySchema = z.int().min(1).max(4);
export type Severity = z.infer<typeof severitySchema>;

// Priority in the report, set by the merge stage: 1 = high, 2 = medium, 3 = low.
export const PRIORITIES = { high: 1, medium: 2, low: 3 } as const;
export const prioritySchema = z.literal([PRIORITIES.high, PRIORITIES.medium, PRIORITIES.low]);
export type Priority = z.infer<typeof prioritySchema>;

// In CSS pixels, from the top-left corner of the full page.
export const bboxSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number().nonnegative(),
  height: z.number().nonnegative(),
});
export type Bbox = z.infer<typeof bboxSchema>;

// Without the cross-field checks, because Zod does not allow .omit() after .refine().
const findingFields = z.object({
  id: z.uuid(),
  auditId: z.uuid(),
  // Null for rule findings
  aiRunId: z.uuid().nullable(),
  source: findingSourceSchema,
  category: z.string().min(1),
  heuristic: z.string().nullable(),
  severity: severitySchema,
  viewport: z.int().positive(),
  // Null for findings about the whole page
  selector: z.string().nullable(),
  bbox: bboxSchema.nullable(),
  title: z.string().min(1),
  description: z.string(),
  recommendation: z.string(),
  // Measured facts, e.g. a contrast ratio
  evidence: z.record(z.string(), z.unknown()),
  promptVersion: z.string().nullable(),
  // Set by the merge stage on duplicates. Duplicates are kept, not deleted.
  duplicateOfId: z.uuid().nullable(),
  // Set by the merge stage on findings that are not duplicates
  priority: prioritySchema.nullable(),
});

export const findingSchema = findingFields
  // An AI finding must point to the call and the prompt that produced it.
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

// A finding before it is stored, as a rule or the AI evaluation returns it.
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
