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
    // Until this page is redesigned it keeps its narrow column; the layout no longer adds one.
    <main className="mx-auto grid w-full max-w-3xl gap-8 px-4 py-8">
      <Link href="/dashboard" className="text-sm text-muted-foreground hover:underline">
        ← {messages.audit.backToDashboard}
      </Link>
      <AuditProgressView initial={progress} />
    </main>
  );
}
