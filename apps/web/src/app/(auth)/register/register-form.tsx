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
import { INVITE_CODE_HEADER, registerErrorCode } from "@/lib/auth-validation";
import { formText } from "@/lib/form";
import { authErrorMessage, messages } from "@/lib/messages";

const t = messages.auth;

/** `inviteRequired`: SIGNUP_INVITE_CODE is set, so the form asks for the invite code. */
export function RegisterForm({ inviteRequired }: { inviteRequired: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const input = {
      name: formText(form, "name").trim(),
      email: formText(form, "email").trim(),
      password: formText(form, "password"),
    };
    const inviteCode = inviteRequired ? formText(form, "inviteCode").trim() : undefined;

    const invalid = registerErrorCode({ ...input, inviteCode });
    if (invalid) {
      setError(authErrorMessage(invalid));
      return;
    }

    setPending(true);
    setError(null);
    // autoSignIn is on, so a successful sign-up also creates the session. A network failure
    // rejects instead of returning an error; both get the generic message.
    const result = await authClient.signUp
      .email(input, inviteCode ? { headers: { [INVITE_CODE_HEADER]: inviteCode } } : undefined)
      .catch(() => null);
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
          <Label htmlFor="name">
            <span>
              {t.name}
              <span aria-hidden className="text-danger">
                *
              </span>
            </span>
          </Label>
          <Input id="name" name="name" autoComplete="name" readOnly={pending} required />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">
            <span>
              {t.email}
              <span aria-hidden className="text-danger">
                *
              </span>
            </span>
          </Label>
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
          <Label htmlFor="password">
            <span>
              {t.password}
              <span aria-hidden className="text-danger">
                *
              </span>
            </span>
          </Label>
          <PasswordInput
            id="password"
            name="password"
            autoComplete="new-password"
            aria-describedby="password-hint"
            readOnly={pending}
            required
          />
          <p id="password-hint" className="text-sm text-muted-foreground">
            {t.passwordHint}
          </p>
        </div>
        {inviteRequired && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="inviteCode">
              <span>
                {t.inviteCode}
                <span aria-hidden className="text-danger">
                  *
                </span>
              </span>
            </Label>
            <Input
              id="inviteCode"
              name="inviteCode"
              autoComplete="off"
              aria-describedby="invite-code-hint"
              readOnly={pending}
              required
            />
            <p id="invite-code-hint" className="text-sm text-muted-foreground">
              {t.inviteCodeHint}
            </p>
          </div>
        )}
      </div>
      {error && <FormError>{error}</FormError>}
      <Button type="submit" aria-busy={pending}>
        {pending && (
          <LoaderCircleIcon aria-hidden className="animate-spin motion-reduce:animate-none" />
        )}
        {pending ? t.registerPending : t.registerSubmit}
      </Button>
    </form>
  );
}
