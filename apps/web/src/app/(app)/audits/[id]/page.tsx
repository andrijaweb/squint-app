import Link from "next/link";
import { notFound } from "next/navigation";
import { AuditProgressView } from "@/components/audit-progress";
import { getAuditProgress } from "@/lib/audits";
import { messages } from "@/lib/messages";
import { requireSession } from "@/lib/session";

export default async function AuditPage({ params }: PageProps<"/audits/[id]">) {
  const { user } = await requireSession();
  const { id } = await params;

  const progress = await getAuditProgress(id, user.id);
  if (!progress) notFound();

  return (
    <div className="grid gap-8">
      <Link href="/dashboard" className="text-sm text-muted-foreground hover:underline">
        ← {messages.audit.backToDashboard}
      </Link>
      <AuditProgressView initial={progress} />
    </div>
  );
}
