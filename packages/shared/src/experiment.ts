import { z } from "zod";
import { auditUrlSchema } from "./audit-input";
import { aiEffortSchema, aiProviderSchema } from "./evaluation";

const slugSchema = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "use lowercase letters, digits and dashes");

/** An experiment's name is its folder under experiments/, e.g. "2026-10-08-fixtures". */
export const experimentNameSchema = slugSchema;

/**
 * One page an experiment audits: a fixture (served by the runner, so its URL is known) or
 * a public URL. The id names the page in every exported row.
 */
export const experimentTargetSchema = z.union([
  z.strictObject({ id: slugSchema, fixture: slugSchema }),
  z.strictObject({ id: slugSchema, url: auditUrlSchema }),
]);
export type ExperimentTarget = z.infer<typeof experimentTargetSchema>;

/** experiments/<name>/plan.json: what to audit and how often. Changing it means a new experiment. */
export const experimentPlanSchema = z
  .strictObject({
    description: z.string().min(1),
    /** How many complete runs each target gets. */
    reps: z.int().min(1).max(20),
    /**
     * Port of the fixture server the runner starts. Fixed, so a fixture has the same URL on
     * every day the experiment runs (audits are matched to targets by URL).
     */
    fixturesPort: z.int().min(1024).max(65_535).optional(),
    targets: z.array(experimentTargetSchema).min(1),
  })
  .refine((plan) => new Set(plan.targets.map((t) => t.id)).size === plan.targets.length, {
    message: "Target ids must be unique",
    path: ["targets"],
  })
  // Audits are matched to targets by URL, so two targets cannot be the same page.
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

/**
 * What produced an experiment's results, stored when it starts. The commit identifies the
 * code (the runner refuses to start with uncommitted changes); the rest are env settings.
 */
export const experimentConfigSchema = z.object({
  gitCommit: z.string(),
  aiProvider: aiProviderSchema,
  aiModel: z.string(),
  aiEffort: aiEffortSchema,
  promptVersion: z.string(),
  aiMinCallIntervalMs: z.int(),
});
export type ExperimentConfig = z.infer<typeof experimentConfigSchema>;
