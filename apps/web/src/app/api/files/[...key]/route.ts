import { auditIdFromKey } from "@squint/storage";
import type { NextRequest } from "next/server";
import { userOwnsAudit } from "@/lib/audits";
import { getSession } from "@/lib/session";
import { storage } from "@/lib/storage";

const notFound = () => Response.json({ error: "not_found" }, { status: 404 });

/**
 * Serves a stored file (e.g. a screenshot) to the owner of the audit it belongs to.
 * LocalStorage.getReadUrl points here.
 */
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/files/[...key]">) {
  const session = await getSession();
  if (!session) return Response.json({ error: "unauthorized" }, { status: 401 });

  const key = (await ctx.params).key.join("/");
  const auditId = auditIdFromKey(key);
  if (!auditId || !(await userOwnsAudit(auditId, session.user.id))) return notFound();

  // An invalid key (e.g. containing "..") throws; treat it as missing.
  const file = await storage.get(key).catch(() => null);
  if (!file) return notFound();

  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.contentType,
      "Cache-Control": "private, no-cache",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
