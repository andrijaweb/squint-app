/**
 * Starts an audit of an address from the browser (POST /api/audits). Used by the new-audit
 * form and by every "run again" button. The server validates the address and assumes https
 * when the scheme is missing.
 */
export async function startAudit(
  url: string,
): Promise<{ ok: true; id: string } | { ok: false; invalidUrl: boolean }> {
  const response = await fetch("/api/audits", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  }).catch(() => null);

  if (response?.status === 201) {
    const { id } = (await response.json()) as { id: string };
    return { ok: true, id };
  }
  return { ok: false, invalidUrl: response?.status === 400 };
}
