import { AUDIT_QUEUE_NAME, type AuditJobPayload } from "@squint/shared";
import { Queue } from "bullmq";
import { env } from "./env";

// Kept on globalThis for the same reason as the database client (see db.ts).
const globalForQueue = globalThis as unknown as { squintAuditQueue?: Queue<AuditJobPayload> };

/**
 * The queue the worker takes audits from. Created on first use rather than on import, because
 * a BullMQ queue connects to Redis right away and `next build` imports this module too.
 */
export function auditQueue(): Queue<AuditJobPayload> {
  globalForQueue.squintAuditQueue ??= new Queue<AuditJobPayload>(AUDIT_QUEUE_NAME, {
    // Fail fast when Redis is down instead of holding the request open until it comes
    // back (BullMQ "Going to production" guide). Workers keep the default and wait.
    connection: { url: env.REDIS_URL, enableOfflineQueue: false },
    defaultJobOptions: {
      // No automatic retries: a failed audit stays failed with its error message, and
      // real stages will call a paid AI API that should not run twice by accident.
      attempts: 1,
      removeOnComplete: 1000,
      removeOnFail: 5000,
    },
  });
  return globalForQueue.squintAuditQueue;
}
