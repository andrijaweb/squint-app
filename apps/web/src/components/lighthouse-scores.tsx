import { LIGHTHOUSE_CATEGORIES } from "@squint/shared";
import { TriangleAlertIcon } from "lucide-react";
import type { LighthouseView } from "@/lib/audits";
import { messages } from "@/lib/messages";
import { cn } from "@/lib/utils";

const t = messages.lighthouse;

/** Lighthouse's own bands: 90–100 passes, 50–89 needs work, below 50 is poor. */
function band(score: number): string {
  if (score >= 90) return "border-emerald-600 text-emerald-800";
  if (score >= 50) return "border-amber-500 text-amber-800";
  return "border-red-600 text-red-800";
}

export function LighthouseScores({ lighthouse }: { lighthouse: LighthouseView }) {
  return (
    <section aria-labelledby="lighthouse" className="grid gap-3">
      <h2 id="lighthouse" className="text-lg font-medium">
        {t.title}
      </h2>
      {lighthouse.runtimeError ? (
        <div className="grid gap-1 text-sm">
          <p>{t.failed}</p>
          <details className="text-muted-foreground">
            <summary className="cursor-pointer">{messages.audit.technicalDetails}</summary>
            <p className="mt-1 break-words">{lighthouse.runtimeError}</p>
          </details>
        </div>
      ) : (
        <>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {LIGHTHOUSE_CATEGORIES.map((category) => {
              const raw = lighthouse.scores[category];
              const score = raw === null || raw === undefined ? null : Math.round(raw * 100);
              return (
                <li key={category} className="grid justify-items-center gap-2 text-center">
                  <span
                    className={cn(
                      "flex size-16 items-center justify-center rounded-full border-4 text-xl font-semibold tabular-nums",
                      score === null ? "border-muted text-muted-foreground" : band(score),
                    )}
                  >
                    {score ?? "–"}
                  </span>
                  <span className="text-sm">{t.categories[category]}</span>
                </li>
              );
            })}
          </ul>
          {lighthouse.runWarnings.length > 0 && (
            <ul className="grid gap-1 text-sm text-muted-foreground">
              {lighthouse.runWarnings.map((warning) => (
                <li key={warning} className="flex gap-2">
                  <TriangleAlertIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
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
