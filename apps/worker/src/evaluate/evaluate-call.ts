import {
  aiEvaluationOutputSchema,
  type AiEvaluationOutput,
  type FindingDraft,
} from "@squint/shared";
import { generateText, NoObjectGeneratedError, Output } from "ai";
import { AI_CALL_TIMEOUT_MS, MAX_OUTPUT_TOKENS } from "./config";
import type { EvaluationModel } from "./model";
import { buildRequest, type EvaluationRequest, type EvaluationRequestInput } from "./request";

/** Everything stored in ai_runs about one call (except the audit ID). */
export interface AiRunRecord {
  provider: EvaluationModel["provider"];
  modelId: string;
  promptVersion: string;
  rubricVersion: string;
  effort: string;
  /** Not sent: Google recommends the default (1.0) for Gemini 3 models (docs/decisions.md). */
  temperature: null;
  viewport: number;
  heuristicGroup: string;
  request: { text: string[]; screenshotKeys: string[]; providerOptions: unknown };
  rawResponse: unknown;
  inputTokens: number | null;
  outputTokens: number | null;
  usage: unknown;
  finishReason: string | null;
  durationMs: number;
  droppedFindings: number;
  error: string | null;
}

export interface EvaluationCallResult {
  run: AiRunRecord;
  findings: FindingDraft[];
}

/**
 * Checks each finding on its own and turns it into a draft. A finding is dropped (and
 * counted) when its severity is outside 1–4, it is about a heuristic outside the group, or
 * a text field is empty. A selector that is not in the element list the model was shown is
 * not trusted: the finding is kept as page-level and the unknown selector stays in evidence.
 */
export function toFindingDrafts(
  output: AiEvaluationOutput,
  request: EvaluationRequest,
  context: { viewport: number; groupHeuristics: readonly string[] },
): { findings: FindingDraft[]; dropped: number } {
  const findings: FindingDraft[] = [];
  let dropped = 0;
  for (const item of output.findings) {
    const texts = [item.title, item.description, item.recommendation].map((t) => t.trim());
    if (
      item.severity < 1 ||
      item.severity > 4 ||
      !context.groupHeuristics.includes(item.heuristic) ||
      texts.some((t) => t === "")
    ) {
      dropped += 1;
      continue;
    }
    const element = item.selector === null ? undefined : request.elements.get(item.selector);
    const [title = "", description = "", recommendation = ""] = texts;
    findings.push({
      category: `nielsen-${item.heuristic.toLowerCase()}`,
      heuristic: item.heuristic,
      severity: item.severity,
      viewport: context.viewport,
      selector: element ? element.selector : null,
      bbox: element ? element.bbox : null,
      title,
      description,
      recommendation,
      evidence: {
        observed: item.evidence,
        screenshot: item.screenshot,
        ...(item.selector !== null && !element ? { unknownSelector: item.selector } : {}),
      },
    });
  }
  return { findings, dropped };
}

/** One model call: one viewport, one heuristic group. Never throws; failures are recorded. */
export async function runEvaluationCall(
  model: EvaluationModel,
  input: EvaluationRequestInput,
): Promise<EvaluationCallResult> {
  const request = buildRequest(input);
  const group = input.prompt.rubric.groups.find((g) => g.id === input.groupId);
  const base = {
    provider: model.provider,
    modelId: model.modelId,
    promptVersion: input.prompt.version,
    rubricVersion: input.prompt.rubric.version,
    effort: model.effort,
    temperature: null,
    viewport: input.summary.viewport.width,
    heuristicGroup: input.groupId,
    request: {
      text: request.text,
      screenshotKeys: input.screenshots.map((s) => s.key),
      providerOptions: model.providerOptions,
    },
  } as const;
  const startedAt = performance.now();
  const durationMs = () => Math.round(performance.now() - startedAt);

  try {
    const result = await generateText({
      model: model.model,
      system: request.system,
      messages: request.messages,
      output: Output.object({ schema: aiEvaluationOutputSchema }),
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      abortSignal: AbortSignal.timeout(AI_CALL_TIMEOUT_MS),
      providerOptions: model.providerOptions,
      // AI SDK 7 drops the provider's response body by default; ai_runs must keep it.
      include: { responseBody: true },
    });
    const { findings, dropped } = toFindingDrafts(result.output, request, {
      viewport: base.viewport,
      groupHeuristics: group?.heuristics ?? [],
    });
    return {
      run: {
        ...base,
        rawResponse: result.finalStep.response.body ?? null,
        inputTokens: result.usage.inputTokens ?? null,
        outputTokens: result.usage.outputTokens ?? null,
        usage: result.usage,
        finishReason: result.finishReason,
        durationMs: durationMs(),
        droppedFindings: dropped,
        error: null,
      },
      findings,
    };
  } catch (error) {
    // A response that did not match the schema still has text and usage worth keeping.
    const noObject = NoObjectGeneratedError.isInstance(error) ? error : null;
    return {
      run: {
        ...base,
        rawResponse: noObject ? { text: noObject.text ?? null, response: noObject.response } : null,
        inputTokens: noObject?.usage?.inputTokens ?? null,
        outputTokens: noObject?.usage?.outputTokens ?? null,
        usage: noObject?.usage ?? null,
        finishReason: noObject?.finishReason ?? null,
        durationMs: durationMs(),
        droppedFindings: 0,
        error: (error instanceof Error ? error.message : String(error)).split("\n")[0] ?? "",
      },
      findings: [],
    };
  }
}
