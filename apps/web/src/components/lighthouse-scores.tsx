import { LIGHTHOUSE_CATEGORIES } from "@squint/shared";
import { TriangleAlertIcon } from "lucide-react";
import type { LighthouseView } from "@/lib/audits";
import { messages } from "@/lib/messages";
import { cn } from "@/lib/utils";

const t = messages.lighthouse;

/** Lighthouse's own bands: 90–100 passes, 50–89 needs work, below 50 is poor. */
function band(score: number): string {
  if (score >= 90) return "border-success-border bg-success-bg text-success";
  if (score >= 50) return "border-warning-border bg-warning-bg text-warning";
  return "border-danger-border bg-danger-bg text-danger";
}

/** The four Lighthouse scores of the mobile run, in a card. */
export function LighthouseScores({
  lighthouse,
  className,
}: {
  lighthouse: LighthouseView;
  className?: string;
}) {
  return (
    <section
      aria-labelledby="lighthouse"
      className={cn("flex flex-col gap-4 rounded-xl border p-4 sm:p-6", className)}
    >
      <h2 id="lighthouse" className="text-sm font-medium">
        {t.title}
      </h2>
      {lighthouse.runtimeError ? (
        <div className="flex flex-col gap-1 text-sm">
          <p>{t.failed}</p>
          <details className="text-muted-foreground">
            <summary className="cursor-pointer py-3">{messages.audit.technicalDetails}</summary>
            <p className="break-words">{lighthouse.runtimeError}</p>
          </details>
        </div>
      ) : (
        <>
          <ul className="grid grid-cols-4 gap-2">
            {LIGHTHOUSE_CATEGORIES.map((category) => {
              const raw = lighthouse.scores[category];
              const score = raw === null || raw === undefined ? null : Math.round(raw * 100);
              return (
                <li
                  key={category}
                  className="flex flex-col items-center gap-2 text-center text-xs text-muted-foreground"
                >
                  <span
                    className={cn(
                      "flex size-12 items-center justify-center rounded-full border-4 text-base font-semibold tabular-nums sm:size-14 sm:text-xl",
                      score === null ? "border-border text-muted-foreground" : band(score),
                    )}
                  >
                    {score ?? "?"}
                  </span>
                  {t.categories[category]}
                </li>
              );
            })}
          </ul>
          {lighthouse.runWarnings.length > 0 && (
            <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
              {lighthouse.runWarnings.map((warning) => (
                <li key={warning} className="flex gap-2">
                  <TriangleAlertIcon aria-hidden className="size-4 shrink-0" />
                  {warning}
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-muted-foreground">{t.variability}</p>
        </>
      )}
    </section>
  );
}
