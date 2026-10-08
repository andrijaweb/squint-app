import {
  aiRuns,
  and,
  asc,
  auditStages,
  audits,
  captures,
  desc,
  eq,
  findings,
  lighthouseRuns,
  sql,
} from "@squint/db";
import type {
  AiProvider,
  AuditErrorCode,
  Bbox,
  FindingSource,
  AuditStatus,
  Priority,
  CaptureWarning,
  LighthouseScores,
  PipelineStage,
} from "@squint/shared";
import { z } from "zod";
import {
  escapeLike,
  FILTER_STATUSES,
  PAGE_SIZE,
  pageCount,
  priorityCounts,
  type ListParams,
  type StatusFilter,
} from "./audit-list";
import { db } from "./db";
import { storage } from "./storage";

/** A captured viewport as the browser needs it; the screenshot URL is access-checked. */
export interface CaptureView {
  viewportWidth: number;
  pageHeight: number;
  capturedHeight: number;
  screenshotUrl: string;
  warnings: CaptureWarning[];
}

/** Lighthouse scores, 0–1 per category. */
export interface LighthouseView {
  formFactor: string;
  scores: LighthouseScores;
  /** Technical reason when Lighthouse could not audit the page. */
  runtimeError: string | null;
  /** Lighthouse's own warnings, already in Serbian (locale sr-Latn). */
  runWarnings: string[];
}

/** A stored finding, as the audit page shows it. */
export interface FindingView {
  id: string;
  source: FindingSource;
  category: string;
  /** Nielsen heuristic (H1–H10), only for AI findings. */
  heuristic: string | null;
  severity: number;
  viewport: number;
  selector: string | null;
  /** Where the element is on the full-page screenshot of its viewport, in CSS px of the page. */
  bbox: Bbox | null;
  title: string;
  description: string;
  recommendation: string;
  /** Set by the merge stage on the same problem found again (usually at another viewport). */
  duplicateOfId: string | null;
  /** 1 = high … 3 = low; null on duplicates and on audits made before the merge stage. */
  priority: Priority | null;
}

/** Summary of the AI calls of an audit; the details stay in ai_runs. */
export interface AiEvaluationView {
  /** "mock" means demo findings, which the page must label as such. */
  provider: AiProvider;
  modelId: string;
  effort: string | null;
  promptVersion: string;
  rubricVersion: string;
  runs: number;
  failedRuns: number;
  /** Technical message of the first failed call, for debugging. */
  firstError: string | null;
}

/** What the progress page needs; returned by GET /api/audits/:id and used for the first render. */
export interface AuditProgress {
  id: string;
  url: string;
  status: AuditStatus;
  /** Technical message, for debugging. */
  error: string | null;
  /** What the user is told; null while the audit has not failed. */
  errorCode: AuditErrorCode | null;
  substepDone: number | null;
  substepTotal: number | null;
  createdAt: string;
  finishedAt: string | null;
  stages: { stage: PipelineStage; startedAt: string; finishedAt: string | null }[];
  /** Widest viewport first; empty until the capture stage has finished. */
  captures: CaptureView[];
  /** Most severe first; empty until the checking stage has finished. */
  findings: FindingView[];
  /** Null until the capture stage has finished. */
  lighthouse: LighthouseView | null;
  /** Null until the first AI call has been stored. */
  ai: AiEvaluationView | null;
  /** Lets the browser correct for its own clock when it shows elapsed time. */
  serverTime: string;
}

// An invalid UUID would make Postgres throw, so it is treated like "not found".
const isUuid = (value: string) => z.uuid().safeParse(value).success;

/** The audit with its stages, or null if it does not exist or belongs to someone else. */
export async function getAuditProgress(
  auditId: string,
  userId: string,
): Promise<AuditProgress | null> {
  if (!isUuid(auditId)) return null;

  const [audit] = await db
    .select()
    .from(audits)
    .where(and(eq(audits.id, auditId), eq(audits.userId, userId)));
  if (!audit) return null;

  const stages = await db
    .select()
    .from(auditStages)
    .where(eq(auditStages.auditId, auditId))
    .orderBy(asc(auditStages.startedAt));

  const captureRows = await db
    .select()
    .from(captures)
    .where(eq(captures.auditId, auditId))
    .orderBy(desc(captures.viewportWidth));

  const findingRows = await db
    .select({
      id: findings.id,
      source: findings.source,
      category: findings.category,
      heuristic: findings.heuristic,
      severity: findings.severity,
      viewport: findings.viewport,
      selector: findings.selector,
      bbox: findings.bbox,
      title: findings.title,
      description: findings.description,
      recommendation: findings.recommendation,
      duplicateOfId: findings.duplicateOfId,
      priority: findings.priority,
    })
    .from(findings)
    .where(eq(findings.auditId, auditId))
    .orderBy(desc(findings.severity), desc(findings.viewport), asc(findings.createdAt));

  const [lighthouse] = await db
    .select({
      formFactor: lighthouseRuns.formFactor,
      scores: lighthouseRuns.scores,
      runtimeError: lighthouseRuns.runtimeError,
      runWarnings: lighthouseRuns.runWarnings,
    })
    .from(lighthouseRuns)
    .where(eq(lighthouseRuns.auditId, auditId));

  const runRows = await db
    .select({
      provider: aiRuns.provider,
      modelId: aiRuns.modelId,
      effort: aiRuns.effort,
      promptVersion: aiRuns.promptVersion,
      rubricVersion: aiRuns.rubricVersion,
      error: aiRuns.error,
    })
    .from(aiRuns)
    .where(eq(aiRuns.auditId, auditId))
    .orderBy(asc(aiRuns.createdAt));
  const [firstRun] = runRows;
  const failedRuns = runRows.filter((run) => run.error !== null);

  return {
    id: audit.id,
    url: audit.url,
    status: audit.status,
    error: audit.error,
    errorCode: audit.errorCode,
    substepDone: audit.substepDone,
    substepTotal: audit.substepTotal,
    createdAt: audit.createdAt.toISOString(),
    finishedAt: audit.finishedAt?.toISOString() ?? null,
    stages: stages.map((s) => ({
      stage: s.stage,
      startedAt: s.startedAt.toISOString(),
      finishedAt: s.finishedAt?.toISOString() ?? null,
    })),
    captures: await Promise.all(
      captureRows.map(async (c) => ({
        viewportWidth: c.viewportWidth,
        pageHeight: c.pageHeight,
        capturedHeight: c.capturedHeight,
        screenshotUrl: await storage.getReadUrl(c.screenshotKey),
        warnings: c.warnings,
      })),
    ),
    findings: findingRows,
    lighthouse: lighthouse ?? null,
    // All calls of one audit use the same configuration, so the first run describes them.
    ai: firstRun
      ? {
          provider: firstRun.provider,
          modelId: firstRun.modelId,
          effort: firstRun.effort,
          promptVersion: firstRun.promptVersion,
          rubricVersion: firstRun.rubricVersion,
          runs: runRows.length,
          failedRuns: failedRuns.length,
          firstError: failedRuns[0]?.error ?? null,
        }
      : null,
    serverTime: new Date().toISOString(),
  };
}

export async function userOwnsAudit(auditId: string, userId: string): Promise<boolean> {
  if (!isUuid(auditId)) return false;
  const [row] = await db
    .select({ id: audits.id })
    .from(audits)
    .where(and(eq(audits.id, auditId), eq(audits.userId, userId)));
  return row !== undefined;
}

/** One row of the start page's list. */
export interface AuditListRow {
  id: string;
  url: string;
  status: AuditStatus;
  errorCode: AuditErrorCode | null;
  substepDone: number | null;
  substepTotal: number | null;
  createdAt: Date;
  /** Problems per priority (high, medium, low); null when there is nothing true to show. */
  counts: [number, number, number] | null;
}

export interface AuditList {
  rows: AuditListRow[];
  /** The page actually shown: a page past the end becomes the last one. */
  page: number;
  /** Audits matching the search, per status filter (the badges next to the filters). */
  filterCounts: Record<StatusFilter, number>;
}

/**
 * One page of the user's audits, newest first, with the number of problems per priority.
 * Search and filter only use helpers @squint/db already exports (and, eq, desc, sql).
 */
export async function listAudits(userId: string, params: ListParams): Promise<AuditList> {
  const owned = and(
    eq(audits.userId, userId),
    params.query === "" ? undefined : sql`${audits.url} ilike ${`%${escapeLike(params.query)}%`}`,
  );

  const [filterCounts] = await db
    .select({
      all: sql<number>`count(*)::int`,
      done: sql<number>`(count(*) filter (where ${audits.status} = 'done'))::int`,
      running: sql<number>`(count(*) filter (where ${audits.status} not in ('done', 'failed')))::int`,
      failed: sql<number>`(count(*) filter (where ${audits.status} = 'failed'))::int`,
    })
    .from(audits)
    .where(owned);
  const counts = filterCounts ?? { all: 0, done: 0, running: 0, failed: 0 };
  const page = Math.min(params.page, pageCount(counts[params.status]));

  const statuses = params.status === "all" ? null : FILTER_STATUSES[params.status];
  const rows = await db
    .select({
      id: audits.id,
      url: audits.url,
      status: audits.status,
      errorCode: audits.errorCode,
      substepDone: audits.substepDone,
      substepTotal: audits.substepTotal,
      createdAt: audits.createdAt,
      // Priority is set on primary findings only; duplicates have none, so they are not counted.
      findings: sql<number>`count(${findings.id})::int`,
      prioritized: sql<number>`count(${findings.priority})::int`,
      high: sql<number>`(count(*) filter (where ${findings.priority} = 1))::int`,
      medium: sql<number>`(count(*) filter (where ${findings.priority} = 2))::int`,
      low: sql<number>`(count(*) filter (where ${findings.priority} = 3))::int`,
    })
    .from(audits)
    .leftJoin(findings, eq(findings.auditId, audits.id))
    .where(
      and(
        owned,
        statuses
          ? sql`${audits.status} in (${sql.join(
              statuses.map((status) => sql`${status}`),
              sql`, `,
            )})`
          : undefined,
      ),
    )
    .groupBy(audits.id)
    .orderBy(desc(audits.createdAt))
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);

  return {
    rows: rows.map(({ findings: findingCount, prioritized, high, medium, low, ...row }) => ({
      ...row,
      counts: priorityCounts(row.status, {
        findings: findingCount,
        prioritized,
        high,
        medium,
        low,
      }),
    })),
    page,
    filterCounts: counts,
  };
}
