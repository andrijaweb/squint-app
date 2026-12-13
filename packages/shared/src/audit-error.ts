import { z } from "zod";

// Why an audit failed. The web app shows a Serbian message for each code.
export const AUDIT_ERROR_CODES = [
  "site-not-found",
  "connection-failed",
  "certificate-error",
  "page-load-timeout",
  "http-error",
  // An internal address or a port other than 80/443
  "blocked-address",
  // Redis is unavailable
  "queue-unavailable",
  // The worker stopped while the audit was running
  "interrupted",
  // A bug or an infrastructure problem
  "internal",
] as const;
export const auditErrorCodeSchema = z.enum(AUDIT_ERROR_CODES);
export type AuditErrorCode = z.infer<typeof auditErrorCodeSchema>;
