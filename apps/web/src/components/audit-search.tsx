"use client";

import { LoaderCircleIcon, SearchIcon, XIcon } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { listHref, type ListParams } from "@/lib/audit-list";
import { messages } from "@/lib/messages";
import { cn } from "@/lib/utils";

const t = messages.dashboard;

/** How long typing must pause before the list is searched. */
const DEBOUNCE_MS = 300;

/**
 * Searches the list while the user types, once typing pauses. The search still lives in
 * the address (?q=), and without JavaScript the form submits on Enter. The field is
 * controlled: Base UI warns when an uncontrolled field's default value changes, which
 * happened after every search when the value came from the address.
 */
export function AuditSearch({ params }: { params: ListParams }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [value, setValue] = useState(params.query);
  // The last search this field sent, and the last search seen in the address.
  const [sent, setSent] = useState(params.query);
  const [seen, setSeen] = useState(params.query);

  // The address changed: when it is not our own search (the clear button, back, a link),
  // the field shows it. Our own search must not overwrite letters typed in the meantime.
  if (params.query !== seen) {
    setSeen(params.query);
    if (params.query !== sent) {
      setValue(params.query);
      setSent(params.query);
    }
  }

  const { status } = params;
  useEffect(() => {
    const query = value.trim();
    if (query === sent) return;
    const timer = setTimeout(() => {
      setSent(query);
      // replace: typing should not add a history entry per pause.
      startTransition(() => {
        router.replace(listHref({ page: 1, query, status }, {}), { scroll: false });
      });
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [value, sent, status, router]);

  const Icon = isPending ? LoaderCircleIcon : SearchIcon;

  return (
    <Form role="search" action="/dashboard" scroll={false} className="relative min-w-0 sm:w-72">
      <Icon
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-3 left-3 size-5 text-muted-foreground",
          isPending && "animate-spin motion-reduce:animate-none",
        )}
      />
      <Input
        type="text"
        name="q"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        aria-label={t.searchLabel}
        placeholder={t.searchPlaceholder}
        enterKeyHint="search"
        autoComplete="off"
        className={cn("pl-12", value !== "" && "pr-12")}
      />
      {status !== "all" && <input type="hidden" name="status" value={status} />}
      {value !== "" && (
        <Link
          href={listHref(params, { query: "", page: 1 })}
          scroll={false}
          aria-label={t.clearSearch}
          onClick={() => setValue("")}
          className="group absolute top-0 right-0 flex size-11 items-center justify-center text-muted-foreground focus-visible:outline-none"
        >
          <span className="flex size-9 items-center justify-center rounded-sm group-hover:bg-muted group-hover:text-foreground group-focus-visible:outline-2 group-focus-visible:-outline-offset-2">
            <XIcon aria-hidden className="size-5" />
          </span>
        </Link>
      )}
    </Form>
  );
}
