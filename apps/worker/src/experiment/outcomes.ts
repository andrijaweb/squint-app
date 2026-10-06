import { aiRuns, audits, inArray, type Db } from "@squint/db";
import { AI_VIEWPORT_WIDTHS, PROMPT_VERSION } from "../evaluate/config";
import { loadPrompt } from "../evaluate/prompt";
import type { RunOutcome } from "./slots";

/** AI calls a complete audit makes: one per AI viewport and heuristic group (6 with prompt v1). */
export function expectedAiCalls(): number {
  return AI_VIEWPORT_WIDTHS.length * loadPrompt(PROMPT_VERSION).rubric.groups.length;
}

export interface AuditOutcome extends RunOutcome {
  /** The first failed AI call's error, to show why a run stopped. */
  firstAiError: string | null;
}

/** Status and AI call results of the given audits, read from audits and ai_runs. */
export async function loadOutcomes(db: Db, auditIds: string[]): Promise<Map<string, AuditOutcome>> {
  const outcomes = new Map<string, AuditOutcome>();
  if (auditIds.length === 0) return outcomes;

  const auditRows = await db
    .select({ id: audits.id, status: audits.status })
    .from(audits)
    .where(inArray(audits.id, auditIds));
  for (const row of auditRows) {
    outcomes.set(row.id, {
      status: row.status,
      aiCallsOk: 0,
      aiCallsFailed: 0,
      firstAiError: null,
    });
  }

  const runRows = await db
    .select({ auditId: aiRuns.auditId, error: aiRuns.error })
    .from(aiRuns)
    .where(inArray(aiRuns.auditId, auditIds))
    .orderBy(aiRuns.createdAt);
  for (const run of runRows) {
    const outcome = outcomes.get(run.auditId);
    if (!outcome) continue;
    if (run.error === null) {
      outcome.aiCallsOk += 1;
    } else {
      outcome.aiCallsFailed += 1;
      outcome.firstAiError ??= run.error;
    }
  }
  return outcomes;
}
