import { createAnthropic } from "@ai-sdk/anthropic";
import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it } from "vitest";
import { runEvaluationCall } from "./evaluate-call";
import { createEvaluationModel, type EvaluationModel } from "./model";
import { buildRequest } from "./request";
import { finding, modelAnswering, PNG, requestInput } from "./test-helpers";

describe("buildRequest", () => {
  const request = buildRequest(requestInput());
  const [message] = request.messages;
  const parts = message && Array.isArray(message.content) ? message.content : [];

  it("lists only elements inside the captured height, in page order", () => {
    expect([...request.elements.keys()]).toEqual(["h1", "#buy"]);
    const elementList = request.text.find((t) => t.startsWith("Visible elements"));
    expect(elementList).toContain('#buy | button | button | "Kupi" | 20,300 120×48 | 16px');
    expect(elementList).not.toContain("#below");
  });

  it("puts screenshots and elements before one cache breakpoint, and the task after it", () => {
    const types = parts.map((part) => part.type);
    expect(types.filter((t) => t === "file")).toHaveLength(2);
    const cached = parts.findIndex(
      (part) => "providerOptions" in part && part.providerOptions?.anthropic,
    );
    const textOf = (part: (typeof parts)[number] | undefined) =>
      part?.type === "text" ? part.text : "";
    expect(textOf(parts[cached])).toMatch(/^Visible elements/);
    const afterBreakpoint = parts.slice(cached + 1);
    expect(afterBreakpoint).toHaveLength(1);
    expect(textOf(afterBreakpoint[0])).toMatch(/^Evaluate these heuristics:/);
  });

  it("describes the viewport and labels each screenshot with its page area", () => {
    expect(request.text[0]).toContain("390×844 CSS px (phone). 2 screenshot(s)");
    expect(request.text[0]).toContain("only the top 1688 px are shown");
    expect(request.text.slice(1, 3)).toEqual([
      "Screenshot 1 (y 0–844)",
      "Screenshot 2 (y 844–1688)",
    ]);
  });
});

describe("runEvaluationCall", () => {
  it("turns valid findings into drafts and records the run", async () => {
    const answer = JSON.stringify({
      findings: [
        finding(),
        finding({ heuristic: "H3", selector: "#made-up", title: "Nema zatvaranja" }),
        finding({ severity: 5 }),
        finding({ heuristic: "H1" }),
        finding({ title: "  " }),
      ],
    });
    const { run, findings } = await runEvaluationCall(modelAnswering(answer), requestInput());

    expect(findings).toHaveLength(2);
    expect(findings[0]).toMatchObject({
      category: "nielsen-h4",
      heuristic: "H4",
      severity: 3,
      viewport: 390,
      selector: "#buy",
      bbox: { x: 20, y: 300, width: 120, height: 48 },
      evidence: { observed: "Dugme Kupi je sivo.", screenshot: 1 },
    });
    // An invented selector is not trusted: the finding becomes page-level.
    expect(findings[1]).toMatchObject({
      selector: null,
      bbox: null,
      evidence: { unknownSelector: "#made-up" },
    });
    expect(run).toMatchObject({
      provider: "anthropic",
      modelId: "test-model",
      promptVersion: "v1",
      rubricVersion: "v1",
      effort: "medium",
      temperature: null,
      viewport: 390,
      heuristicGroup: "control-and-consistency",
      inputTokens: 1200,
      outputTokens: 300,
      finishReason: "stop",
      droppedFindings: 3,
      error: null,
      rawResponse: { id: "msg_test" },
      request: {
        screenshotKeys: ["audits/a/segments/390-0.png", "audits/a/segments/390-1.png"],
      },
    });
    expect(run.usage).toMatchObject({ inputTokenDetails: { cacheReadTokens: 1000 } });
  });

  it("records an answer that does not match the schema as a failed run", async () => {
    const { run, findings } = await runEvaluationCall(
      modelAnswering('{"findings": [{"heuristic": "H4"}]}'),
      requestInput(),
    );
    expect(findings).toEqual([]);
    expect(run.error).toMatch(/No object generated/);
    expect(run.rawResponse).toMatchObject({ text: '{"findings": [{"heuristic": "H4"}]}' });
    expect(run.inputTokens).toBe(1200);
  });

  it("records a call that throws, e.g. an API error, without throwing", async () => {
    const failing: EvaluationModel = {
      ...modelAnswering(""),
      model: new MockLanguageModelV4({
        doGenerate: () => Promise.reject(new Error("credit balance is too low")),
      }),
    };
    const { run, findings } = await runEvaluationCall(failing, requestInput());
    expect(findings).toEqual([]);
    expect(run).toMatchObject({ error: "credit balance is too low", rawResponse: null });
  });

  it("returns one marked demo finding with the mock provider", async () => {
    const model = createEvaluationModel({ provider: "mock", modelId: "", effort: "medium" });
    const { run, findings } = await runEvaluationCall(model, requestInput());
    expect(run).toMatchObject({ provider: "mock", modelId: "mock-demo", error: null });
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ heuristic: "H3", selector: "#buy" });
    expect(findings[0]?.title).toContain("Demo");
  });
});

// The request the Anthropic provider would send, captured by a fake fetch: no network, no
// cost. Shows that effort, structured output and the cache breakpoint reach the API.
describe("Anthropic request", () => {
  it("sends effort, the output schema, images and one cache breakpoint, without temperature", async () => {
    let body: Record<string, unknown> = {};
    const anthropic = createAnthropic({
      apiKey: "test-key",
      fetch: (_url, init) => {
        body = JSON.parse(typeof init?.body === "string" ? init.body : "{}") as Record<
          string,
          unknown
        >;
        const message = {
          id: "msg_test",
          type: "message",
          role: "assistant",
          model: "claude-sonnet-5-5",
          content: [{ type: "text", text: JSON.stringify({ findings: [finding()] }) }],
          stop_reason: "end_turn",
          stop_sequence: null,
          usage: { input_tokens: 10, output_tokens: 5 },
        };
        return Promise.resolve(Response.json(message));
      },
    });
    const model: EvaluationModel = {
      provider: "anthropic",
      modelId: "claude-sonnet-5-5",
      effort: "medium",
      model: anthropic("claude-sonnet-5-5"),
    };

    const { run, findings } = await runEvaluationCall(model, requestInput());

    expect(run.error).toBeNull();
    expect(findings).toHaveLength(1);
    expect(body).not.toHaveProperty("temperature");
    expect(body).toMatchObject({
      model: "claude-sonnet-5-5",
      output_config: { effort: "medium", format: { type: "json_schema" } },
    });
    const [userMessage] = body.messages as { content: Record<string, unknown>[] }[];
    const blocks = userMessage?.content ?? [];
    const images = blocks.filter((b) => b.type === "image") as { source: { data: string } }[];
    expect(images.map((image) => image.source.data)).toEqual([
      PNG.toString("base64"),
      PNG.toString("base64"),
    ]);
    const cachedBlocks = blocks.filter((b) => b.cache_control !== undefined);
    expect(cachedBlocks).toHaveLength(1);
    expect(cachedBlocks[0]?.text).toMatch(/^Visible elements/);
  });
});
