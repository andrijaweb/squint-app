import { and, auditStages, audits, eq, isNull, type Db } from "@squint/db";
import {
  canTransition,
  isFinalStatus,
  PIPELINE_STAGES,
  type AuditErrorCode,
  type AuditStatus,
  type PipelineStage,
} from "@squint/shared";
import type { StorageProvider } from "@squint/storage";
import type { EvaluationModel } from "../evaluate/model";
import { auditErrorCode } from "./audit-error";
import { captureStage } from "./capture-stage";
import { checkingStage } from "./checking-stage";
import { evaluatingStage } from "./evaluating-stage";
import { mergingStage } from "./merging-stage";

/** What a stage gets to work with. */
export interface StageContext {
  auditId: string;
  url: string;
  db: Db;
  storage: StorageProvider;
  evaluationModel: EvaluationModel;
  /** ALLOW_PRIVATE_URLS: capture without the address check and the egress proxy. */
  allowPrivateUrls: boolean;
  /** Writes substep progress to the audit, e.g. 3 of 6 AI calls finished. */
  reportSubsteps(done: number, total: number): Promise<void>;
}

const STAGES: Record<PipelineStage, (ctx: StageContext) => Promise<void>> = {
  capturing: captureStage,
  checking: checkingStage,
  evaluating: evaluatingStage,
  merging: mergingStage,
};

interface RunAuditOptions {
  db: Db;
  storage: StorageProvider;
  evaluationModel: EvaluationModel;
  auditId: string;
  /** ALLOW_PRIVATE_URLS (local development and the experiment); false in production. */
  allowPrivateUrls: boolean;
  /** Walking skeleton only: throw inside this stage (NOOP_FAIL_AT). */
  failAt?: PipelineStage;
}

/**
 * Runs every pipeline stage in order and keeps the audit row up to date after each step,
 * because the web app shows progress only from what is stored in the database.
 */
export async function runAudit({
  db,
  storage,
  evaluationModel,
  auditId,
  allowPrivateUrls,
  failAt,
}: RunAuditOptions): Promise<void> {
  const [audit] = await db.select().from(audits).where(eq(audits.id, auditId));
  if (!audit) throw new Error(`Audit ${auditId} not found`);

  if (isFinalStatus(audit.status)) return;
  if (audit.status !== "queued") {
    // The job was picked up again after the worker stopped in the middle of it.
    await markFailed(
      db,
      auditId,
      "interrupted",
      `Processing was interrupted in status "${audit.status}"`,
    );
    return;
  }

  let status: AuditStatus = "queued";
  const setStatus = async (next: AuditStatus, extra: Partial<typeof audits.$inferInsert> = {}) => {
    if (!canTransition(status, next)) {
      throw new Error(`Invalid status transition: ${status} → ${next}`);
    }
    await db
      .update(audits)
      .set({ status: next, substepDone: null, substepTotal: null, ...extra })
      .where(eq(audits.id, auditId));
    status = next;
  };

  const ctx: StageContext = {
    auditId,
    url: audit.url,
    db,
    storage,
    evaluationModel,
    allowPrivateUrls,
    async reportSubsteps(done, total) {
      await db
        .update(audits)
        .set({ substepDone: done, substepTotal: total })
        .where(eq(audits.id, auditId));
    },
  };

  try {
    await db.update(audits).set({ startedAt: new Date() }).where(eq(audits.id, auditId));

    for (const stage of PIPELINE_STAGES) {
      await setStatus(stage);
      await db.insert(auditStages).values({ auditId, stage });

      await STAGES[stage](ctx);
      if (stage === failAt) {
        throw new Error(`Simulated failure in stage "${stage}" (NOOP_FAIL_AT)`);
      }

      await db
        .update(auditStages)
        .set({ finishedAt: new Date() })
        .where(and(eq(auditStages.auditId, auditId), eq(auditStages.stage, stage)));
    }

    await setStatus("done", { finishedAt: new Date() });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await markFailed(db, auditId, auditErrorCode(error), message);
    throw error;
  }
}

/**
 * Marks the audit as failed and closes the stage that was running. Substep counters are
 * kept, so the UI can still show how far the failed stage got.
 */
export async function markFailed(
  db: Db,
  auditId: string,
  code: AuditErrorCode,
  message: string,
): Promise<void> {
  const now = new Date();
  await db
    .update(audits)
    .set({ status: "failed", error: message, errorCode: code, finishedAt: now })
    .where(eq(audits.id, auditId));
  await db
    .update(auditStages)
    .set({ finishedAt: now })
    .where(and(eq(auditStages.auditId, auditId), isNull(auditStages.finishedAt)));
}
