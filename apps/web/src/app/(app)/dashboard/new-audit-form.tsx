"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formText } from "@/lib/form";
import { messages } from "@/lib/messages";

const t = messages.audit;

export function NewAuditForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);

    const response = await fetch("/api/audits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: formText(form, "url") }),
    }).catch(() => null);

    if (response?.status === 201) {
      const { id } = (await response.json()) as { id: string };
      router.push(`/audits/${id}`);
      return;
    }
    setPending(false);
    setError(response?.status === 400 ? t.invalidUrl : t.submitFailed);
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="grid gap-2">
      <Label htmlFor="url">{t.urlLabel}</Label>
      <div className="flex flex-col gap-2 sm:flex-row">
        {/* type="text" rather than "url": the scheme may be omitted (https is assumed). */}
        <Input
          id="url"
          name="url"
          type="text"
          inputMode="url"
          autoComplete="url"
          placeholder={t.urlPlaceholder}
          aria-invalid={error !== null}
          aria-describedby={error ? "url-error" : undefined}
          required
        />
        <Button type="submit" disabled={pending}>
          {t.submit}
        </Button>
      </div>
      {error && (
        <p id="url-error" role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}
