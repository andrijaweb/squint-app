import { and, asc, auditStages, audits, captures, desc, eq } from "@squint/db";
import type { AuditStatus, CaptureWarning, PipelineStage } from "@squint/shared";
import { z } from "zod";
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

/** What the progress page needs; returned by GET /api/audits/:id and used for the first render. */
export interface AuditProgress {
  id: string;
  url: string;
  status: AuditStatus;
  error: string | null;
  substepDone: number | null;
  substepTotal: number | null;
  createdAt: string;
  finishedAt: string | null;
  stages: { stage: PipelineStage; startedAt: string; finishedAt: string | null }[];
  /** Widest viewport first; empty until the capture stage has finished. */
  captures: CaptureView[];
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

  return {
    id: audit.id,
    url: audit.url,
    status: audit.status,
    error: audit.error,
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

export async function listRecentAudits(userId: string, limit = 10) {
  return db
    .select({ id: audits.id, url: audits.url, status: audits.status, createdAt: audits.createdAt })
    .from(audits)
    .where(eq(audits.userId, userId))
    .orderBy(desc(audits.createdAt))
    .limit(limit);
}
