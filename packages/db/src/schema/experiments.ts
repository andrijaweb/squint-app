import type { ExperimentConfig, ExperimentPlan } from "@squint/shared";
import { jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/**
 * One row per experiment (`pnpm experiment run`). Its audits point here through
 * audits.experiment_id; each repetition of a page is a separate audit.
 */
export const experiments = pgTable("experiments", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Folder name under experiments/, e.g. "2026-10-08-fixtures". */
  name: text("name").notNull().unique(),
  /** plan.json as it was when the experiment started; a later run must use the same plan. */
  plan: jsonb("plan").$type<ExperimentPlan>().notNull(),
  /** Git commit and AI settings that produced the results. */
  config: jsonb("config").$type<ExperimentConfig>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
