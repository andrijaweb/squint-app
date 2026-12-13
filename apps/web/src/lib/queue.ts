import { AUDIT_QUEUE_NAME, type AuditJobPayload } from "@squint/shared";
import { Queue } from "bullmq";
import { env } from "./env";

// Kept on globalThis, as the database client (db.ts).
const globalForQueue = globalThis as unknown as { squintAuditQueue?: Queue<AuditJobPayload> };

// Created on first use, because `next build` imports this module and BullMQ connects right away.
export function auditQueue(): Queue<AuditJobPayload> {
  globalForQueue.squintAuditQueue ??= new Queue<AuditJobPayload>(AUDIT_QUEUE_NAME, {
    // Fail fast when Redis is down instead of holding the request open.
    connection: { url: env.REDIS_URL, enableOfflineQueue: false },
    defaultJobOptions: {
      // No retries: a failed audit stays failed, and AI calls should not run twice.
      attempts: 1,
      removeOnComplete: 1000,
      removeOnFail: 5000,
    },
  });
  return globalForQueue.squintAuditQueue;
}
