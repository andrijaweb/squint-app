"use client";

import { CopyIcon, EllipsisIcon, RotateCwIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { messages } from "@/lib/messages";

const t = messages.dashboard;

/** The "⋯" menu of one audit in the list. Opening the report is a click on the row itself. */
export function AuditRowMenu({ url, host }: { url: string; host: string }) {
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 3000);
    return () => clearTimeout(timer);
  }, [notice]);

  // A new audit of the same address, e.g. after the client fixed what the last one found.
  async function rerun() {
    const response = await fetch("/api/audits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    }).catch(() => null);
    if (response?.status === 201) {
      const { id } = (await response.json()) as { id: string };
      router.push(`/audits/${id}`);
      return;
    }
    setNotice(messages.audit.submitFailed);
  }

  async function copy() {
    const copied = await navigator.clipboard.writeText(url).then(
      () => true,
      () => false,
    );
    setNotice(copied ? t.copied : messages.auth.errors.unknown);
  }

  return (
    <>
      <DropdownMenu>
        {/* 44 px target with a 36 px visible square, like the password toggle. z-10 keeps it
            above the link that makes the whole row clickable. */}
        <DropdownMenuTrigger
          aria-label={t.rowMenu(host)}
          className="group relative z-10 flex size-11 items-center justify-center text-muted-foreground focus-visible:outline-none"
        >
          <span className="flex size-9 items-center justify-center rounded-lg transition-colors group-hover:bg-muted group-hover:text-foreground group-focus-visible:outline-2 group-focus-visible:-outline-offset-2 group-data-popup-open:bg-muted group-data-popup-open:text-foreground">
            <EllipsisIcon aria-hidden className="size-5" />
          </span>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-56">
          <DropdownMenuItem onClick={() => void rerun()}>
            <RotateCwIcon aria-hidden />
            {t.rerun}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => void copy()}>
            <CopyIcon aria-hidden />
            {t.copyUrl}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {notice && (
        <p
          role="status"
          className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-foreground px-4 py-3 text-sm text-background shadow-lg"
        >
          {notice}
        </p>
      )}
    </>
  );
}
