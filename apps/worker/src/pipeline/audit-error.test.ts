import { errors } from "playwright";
import { describe, expect, it } from "vitest";
import { AuditError, auditErrorCode, browserErrorCode } from "./audit-error";

const goto = (detail: string) => new Error(`page.goto: ${detail} at https://example.com/`);

describe("browserErrorCode", () => {
  it.each([
    ["net::ERR_NAME_NOT_RESOLVED", "site-not-found"],
    ["net::ERR_CONNECTION_REFUSED", "connection-failed"],
    ["net::ERR_CONNECTION_RESET", "connection-failed"],
    ["net::ERR_ADDRESS_UNREACHABLE", "connection-failed"],
    ["net::ERR_EMPTY_RESPONSE", "connection-failed"],
    ["net::ERR_UNSAFE_PORT", "connection-failed"],
    ["net::ERR_CERT_DATE_INVALID", "certificate-error"],
    ["net::ERR_SSL_PROTOCOL_ERROR", "certificate-error"],
    ["net::ERR_TIMED_OUT", "page-load-timeout"],
    ["something we have never seen", "internal"],
  ])("%s → %s", (detail, code) => {
    expect(browserErrorCode(goto(detail))).toBe(code);
  });

  it("recognizes Playwright timeouts and keeps codes of AuditErrors", () => {
    expect(browserErrorCode(new errors.TimeoutError("Timeout 30000ms exceeded."))).toBe(
      "page-load-timeout",
    );
    expect(browserErrorCode(new AuditError("http-error", "The page returned HTTP 404"))).toBe(
      "http-error",
    );
  });
});

describe("auditErrorCode", () => {
  it("treats anything that is not an AuditError as our own problem", () => {
    expect(auditErrorCode(new Error("connection to database lost"))).toBe("internal");
    expect(auditErrorCode(new AuditError("site-not-found", "…"))).toBe("site-not-found");
  });
});
