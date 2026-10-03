import type { CaptureWarning } from "@squint/shared";
import { integer, jsonb, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { audits } from "./audits";

/**
 * One row per captured viewport. Screenshots and the DOM summary live in storage; this
 * table keeps their keys and the facts measured while loading the page.
 */
export const captures = pgTable(
  "captures",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    auditId: uuid("audit_id")
      .notNull()
      .references(() => audits.id, { onDelete: "cascade" }),
    viewportWidth: integer("viewport_width").notNull(),
    viewportHeight: integer("viewport_height").notNull(),
    /** URL after redirects. */
    finalUrl: text("final_url").notNull(),
    /** HTTP status of the main document; null when there was no HTTP response. */
    httpStatus: integer("http_status"),
    pageHeight: integer("page_height").notNull(),
    capturedHeight: integer("captured_height").notNull(),
    screenshotKey: text("screenshot_key").notNull(),
    segmentKeys: jsonb("segment_keys").$type<string[]>().notNull(),
    domSummaryKey: text("dom_summary_key").notNull(),
    /** axe-core report; null for captures made before the rules milestone. */
    axeReportKey: text("axe_report_key"),
    elementCount: integer("element_count").notNull(),
    /** Null when the load event did not fire in time (warning page-load-incomplete). */
    loadMs: integer("load_ms"),
    warnings: jsonb("warnings").$type<CaptureWarning[]>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("captures_audit_id_viewport_width_unique").on(t.auditId, t.viewportWidth)],
);
