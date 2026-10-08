import type { Metadata } from "next";
import { AuditTable } from "@/components/audit-table";
import { parseListParams } from "@/lib/audit-list";
import { listAudits } from "@/lib/audits";
import { messages } from "@/lib/messages";
import { requireSession } from "@/lib/session";
import { NewAuditHero } from "./new-audit-hero";

export const metadata: Metadata = { title: messages.dashboard.title };

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  // Checked here as well as in the layout, because layouts are not re-rendered on every
  // client-side navigation.
  const { user } = await requireSession();
  const params = parseListParams(await searchParams);
  const list = await listAudits(user.id, params);

  return (
    <main className="flex-1">
      <NewAuditHero />
      <AuditTable list={list} params={params} now={new Date()} />
    </main>
  );
}
