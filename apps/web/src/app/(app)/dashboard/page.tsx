import Link from "next/link";
import { listRecentAudits } from "@/lib/audits";
import { messages } from "@/lib/messages";
import { requireSession } from "@/lib/session";
import { NewAuditForm } from "./new-audit-form";

const t = messages.dashboard;
const dateFormat = new Intl.DateTimeFormat("sr-Latn-RS", {
  dateStyle: "short",
  timeStyle: "short",
});

export default async function DashboardPage() {
  // Checked here as well as in the layout, because layouts are not re-rendered on every
  // client-side navigation.
  const { user } = await requireSession();
  const recentAudits = await listRecentAudits(user.id);

  return (
    <div className="grid gap-10">
      <h1 className="text-2xl font-semibold">{t.title}</h1>

      <section aria-labelledby="new-audit" className="grid gap-3">
        <h2 id="new-audit" className="text-lg font-medium">
          {t.newAuditTitle}
        </h2>
        <NewAuditForm />
      </section>

      <section aria-labelledby="recent-audits" className="grid gap-3">
        <h2 id="recent-audits" className="text-lg font-medium">
          {t.recentTitle}
        </h2>
        {recentAudits.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.noAudits}</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {recentAudits.map((audit) => (
              <li key={audit.id}>
                <Link
                  href={`/audits/${audit.id}`}
                  className="flex flex-col gap-1 px-4 py-3 hover:bg-muted sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="truncate font-medium">{audit.url}</span>
                  <span className="shrink-0 text-sm text-muted-foreground">
                    {messages.audit.statuses[audit.status]} · {dateFormat.format(audit.createdAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
