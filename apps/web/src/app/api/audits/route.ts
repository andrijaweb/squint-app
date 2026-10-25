import { audits, eq } from "@squint/db";
import { createAuditInputSchema } from "@squint/shared";
import { checkUrl } from "@squint/shared/net";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { auditQueue } from "@/lib/queue";
import { getSession } from "@/lib/session";

/** Creates an audit and enqueues it. The web app never runs the analysis itself. */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return Response.json({ error: "unauthorized" }, { status: 401 });

  const body: unknown = await request.json().catch(() => null);
  const input = createAuditInputSchema.safeParse(body);
  if (!input.success) return Response.json({ error: "invalid_url" }, { status: 400 });
  if (!env.ALLOW_PRIVATE_URLS && (await leadsToInternalAddress(input.data.url))) {
    return Response.json({ error: "blocked_url" }, { status: 400 });
  }

  const [audit] = await db
    .insert(audits)
    .values({ userId: session.user.id, url: input.data.url })
    .returning({ id: audits.id });
  if (!audit) throw new Error("Insert returned no audit");

  try {
    // The audit ID doubles as the job ID, so the same audit cannot be queued twice.
    await auditQueue().add("audit", { auditId: audit.id }, { jobId: audit.id });
  } catch (error) {
    // Without this the audit would wait in "queued" forever.
    const message = error instanceof Error ? error.message : String(error);
    await db
      .update(audits)
      .set({
        status: "failed",
        error: `Could not enqueue the audit: ${message}`,
        errorCode: "queue-unavailable",
      })
      .where(eq(audits.id, audit.id));
    return Response.json({ error: "queue_unavailable", id: audit.id }, { status: 503 });
  }

  return Response.json({ id: audit.id }, { status: 201 });
}

/**
 * First line of the SSRF protection: refuse an address that points to the server's own
 * network or to a port other than 80/443, so the user gets an answer right away. The worker
 * checks again before it loads the page (DNS can change while the audit waits in the queue).
 * A name that does not resolve is let through, because the worker reports it as "site not
 * found" like before.
 */
async function leadsToInternalAddress(url: string): Promise<boolean> {
  const result = await checkUrl(url).catch(() => null);
  return result !== null && !result.allowed && result.reason !== "not-found";
}
