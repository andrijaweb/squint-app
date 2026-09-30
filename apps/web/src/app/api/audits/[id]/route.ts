import type { NextRequest } from "next/server";
import { getAuditProgress } from "@/lib/audits";
import { getSession } from "@/lib/session";

/** Polled by the progress page every ~2 s. Other users' audits look like missing ones. */
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/audits/[id]">) {
  const session = await getSession();
  if (!session) return Response.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await ctx.params;
  const progress = await getAuditProgress(id, session.user.id);
  if (!progress) return Response.json({ error: "not_found" }, { status: 404 });

  return Response.json(progress, { headers: { "Cache-Control": "no-store" } });
}
