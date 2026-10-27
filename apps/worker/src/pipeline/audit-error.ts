import type { AuditErrorCode } from "@squint/shared";
import { errors } from "playwright";

/** An error with a code the web app can explain to the user (see AUDIT_ERROR_CODES). */
export class AuditError extends Error {
  constructor(
    readonly code: AuditErrorCode,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "AuditError";
  }
}

/** Chromium network errors (net::ERR_…) grouped into the codes users see. */
const NETWORK_ERRORS: [RegExp, AuditErrorCode][] = [
  [/net::ERR_NAME_NOT_RESOLVED/, "site-not-found"],
  [/net::ERR_(CERT_|SSL_)/, "certificate-error"],
  [/net::ERR_TIMED_OUT/, "page-load-timeout"],
  [
    // UNSAFE_PORT: Chromium refuses some ports outright (e.g. 1, 9, 25). TUNNEL_CONNECTION_FAILED:
    // the egress proxy could not reach the site (a blocked address is recognized before this).
    /net::ERR_(CONNECTION_|ADDRESS_UNREACHABLE|INTERNET_DISCONNECTED|EMPTY_RESPONSE|NETWORK_|UNSAFE_PORT|TUNNEL_CONNECTION_FAILED)/,
    "connection-failed",
  ],
];

/** Code for an error thrown while loading a page in the browser. */
export function browserErrorCode(error: unknown): AuditErrorCode {
  if (error instanceof AuditError) return error.code;
  if (error instanceof errors.TimeoutError) return "page-load-timeout";
  const message = error instanceof Error ? error.message : String(error);
  return NETWORK_ERRORS.find(([pattern]) => pattern.test(message))?.[1] ?? "internal";
}

/** Code for any error that ends an audit; unknown errors are our own problem. */
export const auditErrorCode = (error: unknown): AuditErrorCode =>
  error instanceof AuditError ? error.code : "internal";
