"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Input } from "@/components/ui/input";
import { pageFromInput, pageHref, type ListParams } from "@/lib/audit-list";
import { messages } from "@/lib/messages";
import { cn } from "@/lib/utils";

const t = messages.dashboard;

// "Strana [3] od 12": type a page and press Enter. Leaving the field restores the current page.
export function PageJump({
  id,
  page,
  pages,
  params,
  compact = false,
}: {
  id: string;
  page: number;
  pages: number;
  params: ListParams;
  // Smaller, for the table; otherwise a 44 px touch target
  compact?: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState(String(page));

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const target = pageFromInput(value, pages);
    setValue(String(target ?? page));
    if (target !== null && target !== page) router.push(pageHref(params, target));
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex items-center gap-2 text-sm text-muted-foreground tabular-nums"
    >
      <label htmlFor={id}>{t.pageLabel}</label>
      {/* Not type="number": no spinner arrows; pageFromInput checks the value. */}
      <Input
        id={id}
        inputMode="numeric"
        enterKeyHint="go"
        autoComplete="off"
        aria-describedby={`${id}-hint`}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onBlur={() => setValue(String(page))}
        onFocus={(event) => event.target.select()}
        className={cn("w-16 text-center tabular-nums", compact && "h-9 w-12 px-2 text-sm")}
      />
      <span>{t.pageOfTotal(pages)}</span>
      <span id={`${id}-hint`} className="sr-only">
        {t.pageHint}
      </span>
    </form>
  );
}
