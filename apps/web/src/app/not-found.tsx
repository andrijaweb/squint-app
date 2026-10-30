import { ArrowLeftIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { buttonVariants } from "@/components/ui/button";
import { messages } from "@/lib/messages";
import { cn } from "@/lib/utils";

const t = messages.notFound;

export const metadata: Metadata = { title: t.title };

/**
 * The 404 page for unknown addresses and for notFound() (an audit that does not exist or is
 * not the user's). On the dark brand surface, like the login panel and the start page band.
 * It links to "/", which sends a signed-in user to the start page and anyone else to login.
 */
export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col bg-brand-panel text-brand-panel-foreground">
      <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6">
        {/* h-11: the link must be a 44 px target, the logo alone is 32 px tall. */}
        <Link
          href="/"
          className="flex h-11 w-fit items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-panel-muted"
        >
          <Logo variant="panel" />
        </Link>
      </div>
      <div className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col justify-center gap-8 px-4 pb-16 sm:px-6">
        <div className="flex max-w-[560px] flex-col gap-3">
          <p className="text-sm font-medium text-brand-panel-muted">{t.eyebrow}</p>
          <h1 className="text-3xl font-semibold tracking-[-0.01em]">{t.heading}</h1>
          <p className="text-brand-panel-muted">{t.text}</p>
        </div>
        <Link href="/" className={cn(buttonVariants({ variant: "onBrand" }), "self-start")}>
          <ArrowLeftIcon aria-hidden />
          {t.back}
        </Link>
      </div>
    </main>
  );
}
