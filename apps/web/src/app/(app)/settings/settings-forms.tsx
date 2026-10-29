"use client";

import { Tabs } from "@base-ui/react/tabs";
import { CheckIcon, KeyRoundIcon, LoaderCircleIcon, UserIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { FormError } from "@/components/form-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { authClient } from "@/lib/auth-client";
import { passwordChangeErrorCode, profileErrorCode } from "@/lib/auth-validation";
import { formText } from "@/lib/form";
import { authErrorMessage, messages } from "@/lib/messages";

const t = messages.settings;

type Result = { kind: "error" | "success"; text: string } | null;

const tabClasses =
  "flex h-11 cursor-pointer items-center gap-3 rounded-lg border border-transparent px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 data-active:border-border data-active:bg-card data-active:text-foreground [&_svg]:size-5 [&_svg]:shrink-0 data-active:[&_svg]:text-primary";

// The panel itself takes focus after the tab list (Tab key), so it needs a visible outline.
const panelClasses =
  "max-w-[640px] rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2";

/**
 * Profile and password as vertical tabs (Base UI handles the arrow keys and the ARIA roles).
 * Below 768 px the list sits above the panel in a row.
 */
export function SettingsTabs({ name, email }: { name: string; email: string }) {
  return (
    <Tabs.Root
      defaultValue="profile"
      orientation="vertical"
      className="grid items-start gap-8 md:grid-cols-[240px_minmax(0,1fr)]"
    >
      <Tabs.List aria-label={t.sections} className="flex gap-2 md:flex-col">
        <Tabs.Tab value="profile" className={tabClasses}>
          <UserIcon aria-hidden />
          {t.profileTitle}
        </Tabs.Tab>
        <Tabs.Tab value="password" className={tabClasses}>
          <KeyRoundIcon aria-hidden />
          {t.passwordTitle}
        </Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="profile" className={panelClasses}>
        <ProfileForm name={name} email={email} />
      </Tabs.Panel>
      <Tabs.Panel value="password" className={panelClasses}>
        <PasswordForm />
      </Tabs.Panel>
    </Tabs.Root>
  );
}

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-6 rounded-xl border bg-card p-6 sm:p-8"
    >
      <div className="flex flex-col gap-2">
        <h2 id={id} className="text-xl font-semibold">
          {title}
        </h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  );
}

function Outcome({ result }: { result: Result }) {
  if (!result) return null;
  if (result.kind === "error") return <FormError>{result.text}</FormError>;
  return (
    <p role="status" className="flex items-start gap-2 text-sm text-success">
      <CheckIcon aria-hidden className="size-5 shrink-0" />
      {result.text}
    </p>
  );
}

function SubmitButton({
  pending,
  label,
  pendingLabel,
}: {
  pending: boolean;
  label: string;
  pendingLabel: string;
}) {
  return (
    <Button type="submit" aria-busy={pending} className="self-start">
      {pending && (
        <LoaderCircleIcon aria-hidden className="animate-spin motion-reduce:animate-none" />
      )}
      {pending ? pendingLabel : label}
    </Button>
  );
}

/** The name can be changed; the email cannot, because that would need a confirmation email. */
export function ProfileForm({ name, email }: { name: string; email: string }) {
  const router = useRouter();
  const [result, setResult] = useState<Result>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const input = { name: formText(new FormData(event.currentTarget), "name").trim() };

    const invalid = profileErrorCode(input);
    if (invalid) {
      setResult({ kind: "error", text: authErrorMessage(invalid) });
      return;
    }

    setPending(true);
    setResult(null);
    const response = await authClient.updateUser(input).catch(() => null);
    setPending(false);
    if (!response || response.error) {
      setResult({ kind: "error", text: authErrorMessage(response?.error?.code) });
      return;
    }
    setResult({ kind: "success", text: t.saved });
    // The header shows the initials of the name.
    router.refresh();
  }

  return (
    <Section id="profile" title={t.profileTitle} description={t.profileDescription}>
      <form
        noValidate
        onSubmit={(event) => void handleSubmit(event)}
        onChange={() => setResult(null)}
        className="flex flex-col gap-6"
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="name">{messages.auth.name}</Label>
            <Input
              id="name"
              name="name"
              autoComplete="name"
              defaultValue={name}
              readOnly={pending}
              required
            />
          </div>
          {/* Disabled and without a name: shown for reference, never sent with the form. */}
          <div className="flex flex-col gap-2">
            <Label htmlFor="email">{messages.auth.email}</Label>
            <Input
              id="email"
              type="email"
              value={email}
              aria-describedby="email-note"
              disabled
              readOnly
            />
            <p id="email-note" className="text-sm text-muted-foreground">
              {t.emailNote}
            </p>
          </div>
        </div>
        <Outcome result={result} />
        <SubmitButton pending={pending} label={t.save} pendingLabel={t.saving} />
      </form>
    </Section>
  );
}

/** Changing the password signs the account out on every other device. */
export function PasswordForm() {
  const [result, setResult] = useState<Result>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const input = {
      currentPassword: formText(form, "currentPassword"),
      newPassword: formText(form, "newPassword"),
    };

    const invalid = passwordChangeErrorCode(input);
    if (invalid) {
      setResult({ kind: "error", text: authErrorMessage(invalid) });
      return;
    }

    setPending(true);
    setResult(null);
    const response = await authClient
      .changePassword({ ...input, revokeOtherSessions: true })
      .catch(() => null);
    setPending(false);
    if (!response || response.error) {
      setResult({ kind: "error", text: authErrorMessage(response?.error?.code) });
      return;
    }
    formElement.reset();
    setResult({ kind: "success", text: t.changed });
  }

  return (
    <Section id="password" title={t.passwordTitle} description={t.passwordDescription}>
      <form
        noValidate
        onSubmit={(event) => void handleSubmit(event)}
        onChange={() => setResult(null)}
        className="flex flex-col gap-6"
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="current-password">{t.currentPassword}</Label>
            <PasswordInput
              id="current-password"
              name="currentPassword"
              autoComplete="current-password"
              readOnly={pending}
              required
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="new-password">{t.newPassword}</Label>
            <PasswordInput
              id="new-password"
              name="newPassword"
              autoComplete="new-password"
              aria-describedby="new-password-hint"
              readOnly={pending}
              required
            />
            <p id="new-password-hint" className="text-sm text-muted-foreground">
              {messages.auth.passwordHint}
            </p>
          </div>
        </div>
        <Outcome result={result} />
        <SubmitButton pending={pending} label={t.changePassword} pendingLabel={t.changing} />
      </form>
    </Section>
  );
}
