import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { buttonVariants } from "@/components/ui/button";
import { messages } from "@/lib/messages";
import { cn } from "@/lib/utils";

const t = messages.notFound;

/**
 * The 404 content on the dark brand surface, like the login panel and the start page band.
 * `standalone`: an unknown address, rendered without the app header, so the page brings its
 * own logo and fills the screen; inside the signed-in layout the header already has both.
 * It links to "/", which sends a signed-in user to the start page and anyone else to login.
 */
export function NotFoundView({ standalone }: { standalone: boolean }) {
  return (
    <main
      className={cn(
        "flex flex-1 flex-col bg-brand-panel text-brand-panel-foreground",
        standalone && "min-h-dvh",
      )}
    >
      {standalone && (
        <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6">
          {/* h-11: the link must be a 44 px target, the logo alone is 32 px tall. */}
          <Link
            href="/"
            className="flex h-11 w-fit items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-panel-muted"
          >
            <Logo variant="panel" />
          </Link>
        </div>
      )}
      <div
        className={cn(
          "mx-auto flex w-full max-w-[1200px] flex-1 flex-col justify-center gap-8 px-4 sm:px-6",
          standalone ? "pb-16" : "py-16",
        )}
      >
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
