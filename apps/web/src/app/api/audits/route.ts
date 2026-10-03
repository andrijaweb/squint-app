import { audits, eq } from "@squint/db";
import { createAuditInputSchema } from "@squint/shared";
import { db } from "@/lib/db";
import { auditQueue } from "@/lib/queue";
import { getSession } from "@/lib/session";

/** Creates an audit and enqueues it. The web app never runs the analysis itself. */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return Response.json({ error: "unauthorized" }, { status: 401 });

  const body: unknown = await request.json().catch(() => null);
  const input = createAuditInputSchema.safeParse(body);
  if (!input.success) return Response.json({ error: "invalid_url" }, { status: 400 });

  const [audit] = await db
    .insert(audits)
    .values({ userId: session.user.id, url: input.data.url })
    .returning({ id: audits.id });
  if (!audit) throw new Error("Insert returned no audit");

  try {
    // The audit ID doubles as the job ID, so the same audit cannot be queued twice.
    await auditQueue.add("audit", { auditId: audit.id }, { jobId: audit.id });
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
