import {
  AUDIT_STATUSES,
  FINDING_SOURCES,
  PIPELINE_STAGES,
  type AiProvider,
  type AuditErrorCode,
  type Bbox,
  type Priority,
} from "@squint/shared";
import { sql } from "drizzle-orm";
import {
  check,
  type AnyPgColumn,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { experiments } from "./experiments";

// Enum values come from packages/shared, so the database and the Zod schemas cannot drift.
export const auditStatus = pgEnum("audit_status", AUDIT_STATUSES);
export const pipelineStage = pgEnum("pipeline_stage", PIPELINE_STAGES);
export const findingSource = pgEnum("finding_source", FINDING_SOURCES);

const timestampTz = (name: string) => timestamp(name, { withTimezone: true });

export const audits = pgTable(
  "audits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    status: auditStatus("status").notNull().default("queued"),
    /** Technical error message when status is `failed`. The failed stage is the last row in audit_stages. */
    error: text("error"),
    /** Why it failed, as one of AUDIT_ERROR_CODES; the web app shows a message for it. */
    errorCode: text("error_code").$type<AuditErrorCode>(),
    /** Progress inside the current stage, when the number of substeps is known. */
    substepDone: integer("substep_done"),
    substepTotal: integer("substep_total"),
    createdAt: timestampTz("created_at").notNull().defaultNow(),
    updatedAt: timestampTz("updated_at")
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    /** When the worker picked the job up (queue wait = startedAt - createdAt). */
    startedAt: timestampTz("started_at"),
    finishedAt: timestampTz("finished_at"),
    /** Set for audits run by `pnpm experiment`; null for audits started in the web app. */
    experimentId: uuid("experiment_id").references(() => experiments.id),
    /** Which repetition (1…reps) of its page this audit is; a retried repetition reuses it. */
    rep: smallint("rep"),
  },
  (t) => [
    index("audits_user_id_created_at_idx").on(t.userId, t.createdAt),
    index("audits_experiment_id_idx").on(t.experimentId),
    check("audits_experiment_has_rep", sql`(${t.experimentId} is null) = (${t.rep} is null)`),
    check("audits_rep_positive", sql`${t.rep} >= 1`),
  ],
);

/** One row per pipeline stage an audit entered; used to report stage durations. */
export const auditStages = pgTable(
  "audit_stages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    auditId: uuid("audit_id")
      .notNull()
      .references(() => audits.id, { onDelete: "cascade" }),
    stage: pipelineStage("stage").notNull(),
    startedAt: timestampTz("started_at").notNull().defaultNow(),
    finishedAt: timestampTz("finished_at"),
  },
  (t) => [unique("audit_stages_audit_id_stage_unique").on(t.auditId, t.stage)],
);

/** Every AI call, successful or not, with everything needed to reproduce and trace it. */
export const aiRuns = pgTable(
  "ai_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    auditId: uuid("audit_id")
      .notNull()
      .references(() => audits.id, { onDelete: "cascade" }),
    /** "google", or "mock" for the demo model (never part of experiment results). */
    provider: text("provider").$type<AiProvider>().notNull(),
    modelId: text("model_id").notNull(),
    promptVersion: text("prompt_version").notNull(),
    rubricVersion: text("rubric_version").notNull(),
    /** Viewport width of the screenshots sent, and the heuristic group evaluated. */
    viewport: integer("viewport").notNull(),
    heuristicGroup: text("heuristic_group").notNull(),
    /**
     * What was sent, apart from the prompt files (which the version identifies): the text
     * parts of the message, the storage keys of the screenshots and the provider options
     * (e.g. thinking level, image resolution). Runs before 2026-10-04 have no providerOptions.
     */
    request: jsonb("request")
      .$type<{ text: string[]; screenshotKeys: string[]; providerOptions?: unknown }>()
      .notNull(),
    /** Effort level sent to the model; null if the model has no effort setting. */
    effort: text("effort"),
    /** Null when no temperature is sent and the provider's default applies. */
    temperature: doublePrecision("temperature"),
    /** Full raw response; null if the call failed before a response arrived. */
    rawResponse: jsonb("raw_response"),
    inputTokens: integer("input_tokens"),
    outputTokens: integer("output_tokens"),
    /** The full usage object, including cache reads/writes and reasoning tokens. */
    usage: jsonb("usage"),
    /** Why generation stopped, e.g. "stop", "length", "content-filter". */
    finishReason: text("finish_reason"),
    durationMs: integer("duration_ms"),
    /** Findings the model returned that failed validation and were not stored. */
    droppedFindings: integer("dropped_findings").notNull().default(0),
    error: text("error"),
    createdAt: timestampTz("created_at").notNull().defaultNow(),
  },
  (t) => [index("ai_runs_audit_id_idx").on(t.auditId)],
);

export const findings = pgTable(
  "findings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    auditId: uuid("audit_id")
      .notNull()
      .references(() => audits.id, { onDelete: "cascade" }),
    /** The AI call that produced this finding; null for rule findings. */
    aiRunId: uuid("ai_run_id").references(() => aiRuns.id),
    source: findingSource("source").notNull(),
    category: text("category").notNull(),
    heuristic: text("heuristic"),
    severity: smallint("severity").notNull(),
    /** Viewport width in CSS pixels. */
    viewport: integer("viewport").notNull(),
    selector: text("selector"),
    bbox: jsonb("bbox").$type<Bbox>(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    recommendation: text("recommendation").notNull(),
    evidence: jsonb("evidence").$type<Record<string, unknown>>().notNull(),
    promptVersion: text("prompt_version"),
    /** The finding this one duplicates (merge stage); duplicates are kept for traceability. */
    duplicateOfId: uuid("duplicate_of_id").references((): AnyPgColumn => findings.id),
    /** 1 = high, 2 = medium, 3 = low; set by the merge stage on findings that are not duplicates. */
    priority: smallint("priority").$type<Priority>(),
    createdAt: timestampTz("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("findings_audit_id_idx").on(t.auditId),
    check("findings_severity_range", sql`${t.severity} between 1 and 4`),
    // Traceability: AI findings always point to their ai_run, rule findings never do.
    check("findings_ai_run_matches_source", sql`(${t.source} = 'ai') = (${t.aiRunId} is not null)`),
    check("findings_priority_range", sql`${t.priority} between 1 and 3`),
    // The priority belongs to the primary finding of a merged problem, never to a duplicate.
    check(
      "findings_duplicate_has_no_priority",
      sql`${t.duplicateOfId} is null or ${t.priority} is null`,
    ),
  ],
);
