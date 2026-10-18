import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { AuditView } from "@/components/audit-view";
import { splitUrl } from "@/lib/audit-list";
import { getAuditProgress } from "@/lib/audits";
import { messages } from "@/lib/messages";
import { requireSession } from "@/lib/session";

// The tab title and the page need the same audit; cache() loads it once per request.
const loadAudit = cache(getAuditProgress);

export async function generateMetadata({ params }: PageProps<"/audits/[id]">): Promise<Metadata> {
  const { user } = await requireSession();
  const progress = await loadAudit((await params).id, user.id);
  return { title: progress ? splitUrl(progress.url).host : messages.dashboard.title };
}

export default async function AuditPage({ params }: PageProps<"/audits/[id]">) {
  const { user } = await requireSession();
  const { id } = await params;

  const progress = await loadAudit(id, user.id);
  if (!progress) notFound();

  return (
    <main className="mx-auto w-full max-w-[1200px] px-4 pt-4 pb-16 sm:px-6">
      <AuditView initial={progress} />
    </main>
  );
}
