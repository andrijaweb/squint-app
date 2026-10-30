import type { Metadata } from "next";
import { Avatar } from "@/components/avatar";
import { initials } from "@/lib/audit-list";
import { messages } from "@/lib/messages";
import { requireSession } from "@/lib/session";
import { SettingsTabs } from "./settings-forms";

export const metadata: Metadata = { title: messages.settings.title };

/**
 * The account on the dark brand band, like the top of the start page, then the sections
 * as vertical tabs on the muted surface, so only one form is on screen at a time.
 */
export default async function SettingsPage() {
  const { user } = await requireSession();

  return (
    <main className="flex-1 bg-muted">
      <section className="bg-brand-panel text-brand-panel-foreground">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-12 sm:px-6">
          <h1 className="text-3xl font-semibold tracking-[-0.01em]">{messages.settings.title}</h1>
          <div className="flex items-center gap-4">
            <Avatar initials={initials(user.name, user.email)} className="size-12 text-xl" />
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-medium">{user.name}</span>
              <span className="truncate text-sm text-brand-panel-muted">{user.email}</span>
            </div>
          </div>
        </div>
      </section>
      <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6">
        <SettingsTabs name={user.name} email={user.email} />
      </div>
    </main>
  );
}
