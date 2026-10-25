import { z } from "zod";

/**
 * Why an audit failed, as a stable code. The web app shows a Serbian message for each
 * code; the technical error text is stored next to it for debugging.
 */
export const AUDIT_ERROR_CODES = [
  /** The domain does not exist (DNS lookup failed). */
  "site-not-found",
  /** The server could not be reached or closed the connection. */
  "connection-failed",
  /** The site's HTTPS certificate is invalid. */
  "certificate-error",
  /** The page did not finish loading in time. */
  "page-load-timeout",
  /** The site answered with an HTTP error (4xx or 5xx). */
  "http-error",
  /** The address, or a redirect, leads to an internal network or another port than 80/443. */
  "blocked-address",
  /** The audit could not be put in the queue (Redis unavailable). */
  "queue-unavailable",
  /** The worker stopped while the audit was running. */
  "interrupted",
  /** Anything else: a bug or an infrastructure problem on our side. */
  "internal",
] as const;
export const auditErrorCodeSchema = z.enum(AUDIT_ERROR_CODES);
export type AuditErrorCode = z.infer<typeof auditErrorCodeSchema>;
