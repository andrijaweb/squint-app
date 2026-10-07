"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { FormError } from "@/components/form-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { authClient } from "@/lib/auth-client";
import { loginErrorCode } from "@/lib/auth-validation";
import { formText } from "@/lib/form";
import { authErrorMessage, messages } from "@/lib/messages";

const t = messages.auth;

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const input = { email: formText(form, "email").trim(), password: formText(form, "password") };

    const invalid = loginErrorCode(input);
    if (invalid) {
      setError(authErrorMessage(invalid));
      return;
    }

    setPending(true);
    setError(null);
    // A network failure rejects instead of returning an error; both get the generic message.
    const result = await authClient.signIn.email(input).catch(() => null);
    if (!result || result.error) {
      setPending(false);
      setError(authErrorMessage(result?.error?.code));
      return;
    }
    // Stays pending while the dashboard loads, so the form cannot be sent twice.
    router.push("/dashboard");
    router.refresh();
  }

  return (
    // noValidate: lib/auth-validation.ts gives Serbian messages instead of browser bubbles.
    // Any edit clears the error, which may no longer be true.
    <form
      noValidate
      onSubmit={(event) => void handleSubmit(event)}
      onChange={() => setError(null)}
      className="flex flex-col gap-6"
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">{t.email}</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder={t.emailPlaceholder}
            readOnly={pending}
            required
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="password">{t.password}</Label>
          <PasswordInput
            id="password"
            name="password"
            autoComplete="current-password"
            readOnly={pending}
            required
          />
        </div>
      </div>
      {error && <FormError>{error}</FormError>}
      <Button type="submit" aria-busy={pending}>
        {pending && (
          <LoaderCircleIcon aria-hidden className="animate-spin motion-reduce:animate-none" />
        )}
        {pending ? t.loginPending : t.loginSubmit}
      </Button>
    </form>
  );
}
