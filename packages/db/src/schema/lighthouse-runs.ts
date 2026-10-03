import type { LighthouseScores } from "@squint/shared";
import { integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { audits } from "./audits";

/** One Lighthouse run per audit. The compact report is in storage; scores are kept here. */
export const lighthouseRuns = pgTable("lighthouse_runs", {
  id: uuid("id").primaryKey().defaultRandom(),
  auditId: uuid("audit_id")
    .notNull()
    .unique()
    .references(() => audits.id, { onDelete: "cascade" }),
  reportKey: text("report_key").notNull(),
  lighthouseVersion: text("lighthouse_version").notNull(),
  formFactor: text("form_factor").notNull(),
  /** 0–1 per category, null where Lighthouse could not score. */
  scores: jsonb("scores").$type<LighthouseScores>().notNull(),
  /** Why Lighthouse could not audit the page; the rest of the audit still continues. */
  runtimeError: text("runtime_error"),
  /** Lighthouse's own warnings (e.g. the page loaded too slowly); shown next to the scores. */
  runWarnings: jsonb("run_warnings").$type<string[]>().notNull().default([]),
  durationMs: integer("duration_ms").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
