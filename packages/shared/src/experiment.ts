import { z } from "zod";
import { auditUrlSchema } from "./audit-input";
import { aiEffortSchema, aiProviderSchema } from "./evaluation";

const slugSchema = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "use lowercase letters, digits and dashes");

export const experimentNameSchema = slugSchema;

// A page the experiment audits: a fixture or a public URL.
export const experimentTargetSchema = z.union([
  z.strictObject({ id: slugSchema, fixture: slugSchema }),
  z.strictObject({ id: slugSchema, url: auditUrlSchema }),
]);
export type ExperimentTarget = z.infer<typeof experimentTargetSchema>;

// experiments/<name>/plan.json
export const experimentPlanSchema = z
  .strictObject({
    description: z.string().min(1),
    reps: z.int().min(1).max(20),
    // Fixed, so a fixture has the same URL on every day of the experiment.
    fixturesPort: z.int().min(1024).max(65_535).optional(),
    targets: z.array(experimentTargetSchema).min(1),
  })
  .refine((plan) => new Set(plan.targets.map((t) => t.id)).size === plan.targets.length, {
    message: "Target ids must be unique",
    path: ["targets"],
  })
  // Audits are matched to targets by URL, so URLs must be unique.
  .refine(
    (plan) =>
      new Set(plan.targets.map((t) => ("fixture" in t ? `fixture:${t.fixture}` : t.url))).size ===
      plan.targets.length,
    { message: "Two targets audit the same page", path: ["targets"] },
  )
  .refine(
    (plan) => plan.fixturesPort !== undefined || plan.targets.every((t) => !("fixture" in t)),
    {
      message: "fixturesPort is required when a target is a fixture",
      path: ["fixturesPort"],
    },
  );
export type ExperimentPlan = z.infer<typeof experimentPlanSchema>;

// What produced the results. The runner refuses to start with uncommitted changes.
export const experimentConfigSchema = z.object({
  gitCommit: z.string(),
  aiProvider: aiProviderSchema,
  aiModel: z.string(),
  aiEffort: aiEffortSchema,
  promptVersion: z.string(),
  aiMinCallIntervalMs: z.int(),
});
export type ExperimentConfig = z.infer<typeof experimentConfigSchema>;
