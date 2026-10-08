"use client";

import { ArrowRightIcon, ClockIcon, GlobeIcon, LoaderCircleIcon, LockIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuditPreview } from "@/components/audit-preview";
import { FormError } from "@/components/form-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { messages } from "@/lib/messages";

const t = messages.dashboard;
const ta = messages.audit;

/**
 * The top of the start page, on the dark brand surface: the new-audit form on the left and,
 * on the right, a browser window whose address bar repeats what the user types.
 */
export function NewAuditHero() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);

    // The server validates the address (createAuditInputSchema) and assumes https when the
    // scheme is missing, so "primer.rs" is accepted.
    const response = await fetch("/api/audits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    }).catch(() => null);

    if (response?.status === 201) {
      const { id } = (await response.json()) as { id: string };
      // Stays pending while the audit page loads, so the form cannot be sent twice.
      router.push(`/audits/${id}`);
      return;
    }
    setPending(false);
    setError(response?.status === 400 ? ta.invalidUrl : ta.submitFailed);
  }

  return (
    <section aria-labelledby="new-audit" className="bg-brand-panel text-brand-panel-foreground">
      <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:py-16">
        <div className="flex min-w-0 flex-col gap-8">
          <div className="flex flex-col gap-3">
            <p className="text-sm font-medium text-brand-panel-muted">{t.eyebrow}</p>
            <h1 id="new-audit" className="text-3xl font-semibold tracking-[-0.01em]">
              {t.heading}
            </h1>
            <p className="max-w-[480px] text-brand-panel-muted">{t.intro}</p>
          </div>

          <form
            noValidate
            onSubmit={(event) => void handleSubmit(event)}
            className="flex flex-col gap-4"
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor="url" className="text-brand-panel-foreground">
                {ta.urlLabel}
              </Label>
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative min-w-0 flex-1">
                  <GlobeIcon
                    aria-hidden
                    className="pointer-events-none absolute top-3 left-3 size-5 text-muted-foreground"
                  />
                  {/* type="text" rather than "url": the scheme may be omitted (https is assumed). */}
                  <Input
                    id="url"
                    name="url"
                    type="text"
                    inputMode="url"
                    autoComplete="url"
                    placeholder={ta.urlPlaceholder}
                    value={url}
                    onChange={(event) => {
                      setUrl(event.target.value);
                      setError(null);
                    }}
                    readOnly={pending}
                    aria-invalid={error !== null}
                    aria-describedby={error ? "url-error" : undefined}
                    // The evergreen focus outline would not show on the evergreen surface.
                    className="pl-12 font-mono focus-visible:outline-brand-panel-muted"
                  />
                </div>
                <Button type="submit" variant="onBrand" aria-busy={pending}>
                  {pending && (
                    <LoaderCircleIcon
                      aria-hidden
                      className="animate-spin motion-reduce:animate-none"
                    />
                  )}
                  {pending ? ta.submitPending : ta.submit}
                  {!pending && <ArrowRightIcon aria-hidden />}
                </Button>
              </div>
            </div>

            {error && <FormError id="url-error">{error}</FormError>}

            <div className="flex flex-col gap-2 text-sm text-brand-panel-muted">
              <p className="flex items-start gap-2">
                <ClockIcon aria-hidden className="size-5 shrink-0" />
                {t.durationHint}
              </p>
              <p className="flex items-start gap-2">
                <LockIcon aria-hidden className="size-5 shrink-0" />
                {t.publicHint}
              </p>
            </div>
          </form>
        </div>

        <AuditPreview url={url} />
      </div>
    </section>
  );
}
