import { createDb } from "@squint/db";
import { AUDIT_QUEUE_NAME, auditJobPayloadSchema, type AuditJobPayload } from "@squint/shared";
import { createStorage } from "@squint/storage";
import { Worker } from "bullmq";
import { env } from "./env";
import { runAudit } from "./pipeline/run-audit";

const db = createDb(env.DATABASE_URL);
const storage = createStorage({ driver: env.STORAGE_DRIVER, localDir: env.STORAGE_LOCAL_DIR });

const worker = new Worker<AuditJobPayload>(
  AUDIT_QUEUE_NAME,
  async (job) => {
    const { auditId } = auditJobPayloadSchema.parse(job.data);
    await runAudit({ db, storage, auditId, failAt: env.NOOP_FAIL_AT });
  },
  {
    connection: { url: env.REDIS_URL },
    // One audit at a time: the capture stage will run a real browser, which is heavy.
    concurrency: 1,
  },
);

worker.on("active", (job) => console.log(`[worker] audit ${job.data.auditId} started`));
worker.on("completed", (job) => console.log(`[worker] audit ${job.data.auditId} done`));
worker.on("failed", (job, error) =>
  console.error(`[worker] audit ${job?.data.auditId ?? "?"} failed: ${error.message}`),
);
worker.on("error", (error) => console.error("[worker] error:", error));

console.log(`[worker] waiting for jobs on queue "${AUDIT_QUEUE_NAME}"`);

async function shutdown(signal: string) {
  console.log(`[worker] ${signal} received, finishing the current job and shutting down`);
  await worker.close();
  await db.$client.end();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
