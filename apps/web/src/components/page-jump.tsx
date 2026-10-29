"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Input } from "@/components/ui/input";
import { pageFromInput, pageHref, type ListParams } from "@/lib/audit-list";
import { messages } from "@/lib/messages";

const t = messages.dashboard;

/**
 * "Strana [3] od 12" between the previous and next buttons: type a page and press Enter.
 * Leaving the field without Enter puts the current page back, so the number shown is always
 * the page on screen. The parent gives it `key={page}`, which resets it after a navigation.
 */
export function PageJump({
  id,
  page,
  pages,
  params,
}: {
  id: string;
  page: number;
  pages: number;
  params: ListParams;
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
      {/* Text with a numeric keyboard rather than type="number": no spinner arrows, and the
          field accepts what the user types, which pageFromInput then checks. */}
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
        className="w-16 text-center tabular-nums"
      />
      <span>{t.pageOfTotal(pages)}</span>
      <span id={`${id}-hint`} className="sr-only">
        {t.pageHint}
      </span>
    </form>
  );
}
