/** Why an audit could not be started: a malformed address, an internal one, or anything else. */
export type StartAuditError = "invalid-url" | "blocked-url" | "failed";

/**
 * Starts an audit of an address from the browser (POST /api/audits). Used by the new-audit
 * form and by every "run again" button. The server validates the address and assumes https
 * when the scheme is missing.
 */
export async function startAudit(
  url: string,
): Promise<{ ok: true; id: string } | { ok: false; error: StartAuditError }> {
  const response = await fetch("/api/audits", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  }).catch(() => null);

  if (response?.status === 201) {
    const { id } = (await response.json()) as { id: string };
    return { ok: true, id };
  }
  if (response?.status === 400) {
    const { error } = (await response.json().catch(() => ({}))) as { error?: string };
    return { ok: false, error: error === "blocked_url" ? "blocked-url" : "invalid-url" };
  }
  return { ok: false, error: "failed" };
}
