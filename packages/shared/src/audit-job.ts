import { z } from "zod";

export const AUDIT_QUEUE_NAME = "audits";

/**
 * Payload of an audit job. It carries only the audit ID; the worker reads everything
 * else from the database, so the audit row is the single source of truth.
 */
export const auditJobPayloadSchema = z.object({
  auditId: z.uuid(),
});
export type AuditJobPayload = z.infer<typeof auditJobPayloadSchema>;
