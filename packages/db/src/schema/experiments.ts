import type { ExperimentConfig, ExperimentPlan } from "@squint/shared";
import { jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

// One row per experiment; its audits point here through audits.experiment_id.
export const experiments = pgTable("experiments", {
  id: uuid("id").primaryKey().defaultRandom(),
  // Folder name under experiments/
  name: text("name").notNull().unique(),
  // plan.json as it was when the experiment started
  plan: jsonb("plan").$type<ExperimentPlan>().notNull(),
  // Git commit and AI settings
  config: jsonb("config").$type<ExperimentConfig>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
