import { AUDIT_QUEUE_NAME, type AuditJobPayload } from "@squint/shared";
import { Queue } from "bullmq";
import { env } from "./env";

// Kept on globalThis for the same reason as the database client (see db.ts).
const globalForQueue = globalThis as unknown as { squintAuditQueue?: Queue<AuditJobPayload> };

export const auditQueue =
  globalForQueue.squintAuditQueue ??
  new Queue<AuditJobPayload>(AUDIT_QUEUE_NAME, {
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

if (process.env.NODE_ENV !== "production") {
  globalForQueue.squintAuditQueue = auditQueue;
}
