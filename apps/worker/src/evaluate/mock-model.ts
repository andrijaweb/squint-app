import type { AiEvaluationOutput, HeuristicId } from "@squint/shared";
import { MockLanguageModelV4 } from "ai/test";

/** Text of all text parts of the prompt the mock received. */
type Prompt = Parameters<MockLanguageModelV4["doGenerate"]>[0]["prompt"];
const promptText = (prompt: Prompt) =>
  prompt
    .flatMap((message) =>
      typeof message.content === "string"
        ? [message.content]
        : message.content.flatMap((part) => (part.type === "text" ? [part.text] : [])),
    )
    .join("\n");

/**
 * The answer of the demo model: one clearly marked finding per call, for the first
 * heuristic asked and the first button or link in the element list. It exists so the
 * whole pipeline can run without an API key; its output is never a real evaluation.
 */
export function demoAnswer(text: string): AiEvaluationOutput {
  const heuristic = (/^(H\d{1,2}) /m.exec(text.split("Evaluate these heuristics:")[1] ?? "")?.[1] ??
    "H1") as HeuristicId;
  const target = /^(.+?) \| \w+ \| (button|link) \|/m.exec(text);
  return {
    findings: [
      {
        heuristic,
        severity: 2,
        title: "Demo nalaz (nije od pravog AI modela)",
        description:
          "Ovaj nalaz je napravio demo model da bi se mogao proveriti ceo tok analize bez API ključa. Ne opisuje stvaran problem stranice.",
        recommendation:
          "Za pravu AI evaluaciju podesite AI_PROVIDER=google i GOOGLE_GENERATIVE_AI_API_KEY.",
        selector: target?.[1] ?? null,
        screenshot: 1,
        evidence: "Demo podatak.",
      },
    ],
  };
}

/** The AI SDK's mock model, answering with demoAnswer(); used when AI_PROVIDER=mock. */
export function createMockModel(): MockLanguageModelV4 {
  return new MockLanguageModelV4({
    modelId: "mock-demo",
    doGenerate: ({ prompt }) => {
      const answer = JSON.stringify(demoAnswer(promptText(prompt)));
      return Promise.resolve({
        content: [{ type: "text", text: answer }],
        finishReason: { unified: "stop", raw: "end_turn" },
        usage: {
          inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 },
          outputTokens: { total: 0, text: 0, reasoning: 0 },
        },
        response: { body: { mock: true, text: answer } },
        warnings: [],
      });
    },
  });
}
