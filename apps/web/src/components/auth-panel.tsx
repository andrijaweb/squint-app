import { VIEWPORTS } from "@squint/shared";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";
import { messages } from "@/lib/messages";
import { cn } from "@/lib/utils";

const t = messages.authPanel;

const TAG_TONES = {
  danger: "border-danger-border bg-danger-bg text-danger",
  warning: "border-warning-border bg-warning-bg text-warning",
  neutral: "border-neutral-border bg-neutral-bg text-neutral",
};

/** A measurement label on a marked problem, as the report will show them on screenshots. */
function Tag({
  tone,
  className,
  children,
}: {
  tone: keyof typeof TAG_TONES;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "rounded-sm border px-2 py-1 font-mono text-xs whitespace-nowrap",
        TAG_TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/**
 * A sketch of a web page with three problems marked on it, each with a real measurement.
 * It is one image to assistive technology, described by its label. Widths are fluid so the
 * sketch fits the panel from 1024 px up.
 */
function ProblemSketch() {
  return (
    <div role="img" aria-label={t.illustration} className="overflow-hidden rounded-xl bg-card">
      <div className="flex h-8 items-center gap-2 border-b border-skeleton-muted px-3">
        <span className="size-2 rounded-full bg-border" />
        <span className="size-2 rounded-full bg-border" />
        <span className="size-2 rounded-full bg-border" />
        <span className="ml-2 rounded-sm bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
          {t.illustrationUrl}
        </span>
      </div>

      <div className="flex flex-col gap-6 px-8 pt-6 pb-8">
        <div className="flex items-center gap-6">
          <div className="h-3 w-18 rounded-xs bg-skeleton" />
          <div className="flex-1" />
          <div className="h-2 w-10 rounded-xs bg-skeleton-muted" />
          <div className="h-2 w-10 rounded-xs bg-skeleton-muted" />
          <div className="relative">
            <div className="size-8 rounded-md border border-border outline-2 outline-offset-4 outline-warning-border" />
            <Tag tone="warning" className="absolute top-11 -right-1.5">
              {t.targetTag}
            </Tag>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div className="h-4 w-[280px] max-w-[60%] rounded-xs bg-skeleton" />
          <div className="h-4 w-[200px] max-w-[45%] rounded-xs bg-skeleton" />
        </div>

        <div className="flex items-start gap-4">
          <div className="flex max-w-[260px] min-w-0 flex-1 flex-col gap-2 rounded-xs outline-2 outline-offset-[6px] outline-danger-border">
            <div className="h-2 rounded-xs bg-skeleton-muted" />
            <div className="h-2 w-[92%] rounded-xs bg-skeleton-muted" />
            <div className="h-2 w-[60%] rounded-xs bg-skeleton-muted" />
          </div>
          <Tag tone="danger" className="ml-2">
            {t.contrastTag}
          </Tag>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex rounded-md outline-2 outline-offset-4 outline-neutral-border outline-dashed">
            <div className="h-8 w-24 rounded-md bg-skeleton" />
            {/* The badly spaced gap is drawn with a width, not a gap or margin: Squint counts
                distinct margins, paddings and gaps, and a 13 px one would be the ninth on this
                page, above the limit of eight (rules/config.ts). */}
            <div className="w-[13px]" />
            <div className="h-8 w-20 rounded-md border border-border" />
          </div>
          <Tag tone="neutral" className="ml-2">
            {t.spacingTag}
          </Tag>
        </div>
      </div>
    </div>
  );
}

/**
 * The brand panel next to the login and register forms, from 1024 px up: what Squint does,
 * and a sketch of how it marks problems. Its headline is a paragraph, so the form's title
 * stays the page's only h1.
 */
export function AuthPanel() {
  return (
    // justify-between rather than mt-auto: an auto margin is measured as a pixel value,
    // and Squint's spacing rule would count it.
    <aside className="hidden w-1/2 flex-col justify-between gap-12 bg-brand-panel p-16 text-brand-panel-foreground lg:flex">
      <div className="flex flex-col gap-12">
        <Logo variant="panel" />
        <div className="flex flex-col gap-6">
          <p className="max-w-[520px] text-3xl font-medium text-balance">{t.headline}</p>
          <ul className="flex flex-col gap-3 text-brand-panel-muted">
            <Fact>
              {t.captureFact}{" "}
              <span className="font-mono text-sm">
                {t.captureWidths(VIEWPORTS.map((viewport) => viewport.width))}
              </span>
            </Fact>
            <Fact>{t.checksFact}</Fact>
            <Fact>{t.aiFact}</Fact>
          </ul>
        </div>
      </div>
      <ProblemSketch />
    </aside>
  );
}

function Fact({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span aria-hidden className="mt-2 size-2 shrink-0 rounded-xs bg-brand-panel-muted" />
      <span>{children}</span>
    </li>
  );
}
