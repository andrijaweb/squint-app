import { z } from "zod";

export const AUDIT_QUEUE_NAME = "audits";

// The job carries only the audit ID; the worker reads the rest from the database.
export const auditJobPayloadSchema = z.object({
  auditId: z.uuid(),
});
export type AuditJobPayload = z.infer<typeof auditJobPayloadSchema>;
