import type { Metadata } from "next";
import { messages } from "@/lib/messages";
import { requireSession } from "@/lib/session";
import { PasswordForm, ProfileForm } from "./settings-forms";

export const metadata: Metadata = { title: messages.settings.title };

export default async function SettingsPage() {
  const { user } = await requireSession();

  return (
    <main className="mx-auto flex w-full max-w-[640px] flex-col gap-8 px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-[-0.01em]">{messages.settings.title}</h1>
      <ProfileForm name={user.name} email={user.email} />
      <PasswordForm />
    </main>
  );
}
