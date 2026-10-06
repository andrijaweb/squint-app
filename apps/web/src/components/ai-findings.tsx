import type { HeuristicId } from "@squint/shared";
import { SeverityBadge } from "@/components/audit-findings";
import type { AiEvaluationView, FindingView } from "@/lib/audits";
import { messages } from "@/lib/messages";

const t = messages.ai;
const tf = messages.findings;

export const heuristicName = (id: string | null) =>
  id && id in t.heuristics ? `${id} · ${t.heuristics[id as HeuristicId]}` : (id ?? "");

/**
 * How the AI evaluation ran: model and prompt version, a demo notice for the mock model and
 * a notice when calls failed. Shown wherever AI findings are shown.
 */
export function AiEvaluationInfo({ ai }: { ai: AiEvaluationView }) {
  const allFailed = ai.failedRuns === ai.runs;

  return (
    <div className="grid gap-3">
      <div className="grid gap-1">
        {/* Only true when a real model actually answered. */}
        {ai.provider !== "mock" && !allFailed && (
          <p className="text-sm text-muted-foreground">{t.intro}</p>
        )}
        <p className="text-xs text-muted-foreground">
          {t.config(ai.modelId, ai.effort, ai.promptVersion)}
        </p>
      </div>

      {ai.provider === "mock" && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
          {t.demo}
        </p>
      )}

      {ai.failedRuns > 0 && (
        <div className="grid gap-1 text-sm">
          <p>{allFailed ? t.allFailed : t.someFailed(ai.failedRuns, ai.runs)}</p>
          {ai.firstError && (
            <details className="text-muted-foreground">
              <summary className="cursor-pointer">{messages.audit.technicalDetails}</summary>
              <p className="mt-1 break-words">{ai.firstError}</p>
            </details>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Findings of the AI heuristic evaluation while the audit runs (and for audits made before
 * the merge stage). Unlike rule findings, each one is its own problem with its own text, so
 * they are listed one by one (most severe first), not grouped.
 */
export function AiFindings({ ai, findings }: { ai: AiEvaluationView; findings: FindingView[] }) {
  const aiFindings = findings.filter((finding) => finding.source === "ai");
  const allFailed = ai.failedRuns === ai.runs;

  return (
    <section aria-labelledby="ai-findings" className="grid gap-4">
      <h2 id="ai-findings" className="text-lg font-medium">
        {t.title}
      </h2>
      <AiEvaluationInfo ai={ai} />

      {aiFindings.length === 0 ? (
        !allFailed && <p className="text-sm text-muted-foreground">{t.none}</p>
      ) : (
        <ul className="grid gap-3">
          {aiFindings.map((finding) => (
            <li key={finding.id} className="grid gap-2 rounded-lg border p-4">
              <div className="flex flex-wrap items-center gap-2">
                <SeverityBadge severity={finding.severity} />
                <h3 className="font-medium">{finding.title}</h3>
              </div>
              <p className="text-sm">{finding.description}</p>
              <p className="text-sm">
                <span className="font-medium">{tf.recommendation}:</span> {finding.recommendation}
              </p>
              <p className="text-xs break-all text-muted-foreground">
                {heuristicName(finding.heuristic)} · {tf.viewports([finding.viewport])} ·{" "}
                <code>{finding.selector ?? tf.wholePage}</code>
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
