import type { AiEvaluationOutput } from "@squint/shared";
import { MockLanguageModelV4 } from "ai/test";
import { button, element, summary, PHONE } from "../rules/test-helpers";
import { PROMPT_VERSION } from "./config";
import type { EvaluationModel } from "./model";
import { loadPrompt } from "./prompt";
import type { EvaluationRequestInput } from "./request";

/** A real 1×1 PNG, so providers that inspect image bytes accept it. */
export const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

export const prompt = loadPrompt(PROMPT_VERSION);

/** A phone page with a heading, a button and an element below the captured height. */
export function requestInput(
  overrides: Partial<EvaluationRequestInput> = {},
): EvaluationRequestInput {
  const page = summary(
    [
      element({ selector: "#below", bbox: { x: 0, y: 1900, width: 100, height: 20 } }),
      button(120, 48, {
        selector: "#buy",
        text: "Kupi",
        bbox: { x: 20, y: 300, width: 120, height: 48 },
      }),
      element({
        selector: "h1",
        tag: "h1",
        text: "Naslov",
        bbox: { x: 20, y: 40, width: 300, height: 40 },
      }),
    ],
    PHONE,
  );
  return {
    prompt,
    groupId: "control-and-consistency",
    auditDate: "2026-10-30",
    summary: page,
    capturedHeight: 1688,
    screenshots: [
      { key: "audits/a/segments/390-0.png", data: PNG },
      { key: "audits/a/segments/390-1.png", data: PNG },
    ],
    ...overrides,
  };
}

/** An evaluation model whose answer is the given text, as if the model had written it. */
export function modelAnswering(text: string): EvaluationModel {
  return {
    provider: "google",
    modelId: "test-model",
    effort: "medium",
    providerOptions: { google: { thinkingConfig: { thinkingLevel: "medium" } } },
    minCallIntervalMs: 0,
    model: new MockLanguageModelV4({
      doGenerate: () =>
        Promise.resolve({
          content: [{ type: "text", text }],
          finishReason: { unified: "stop", raw: "STOP" },
          usage: {
            inputTokens: { total: 1200, noCache: 200, cacheRead: 1000, cacheWrite: 0 },
            outputTokens: { total: 300, text: 100, reasoning: 200 },
          },
          response: { body: { responseId: "resp_test" } },
          warnings: [],
        }),
    }),
  };
}

export function finding(
  overrides: Partial<AiEvaluationOutput["findings"][number]> = {},
): AiEvaluationOutput["findings"][number] {
  return {
    heuristic: "H4",
    severity: 3,
    title: "Dugmad izgledaju različito",
    description: "Opis.",
    recommendation: "Preporuka.",
    selector: "#buy",
    screenshot: 1,
    evidence: "Dugme Kupi je sivo.",
    ...overrides,
  };
}
