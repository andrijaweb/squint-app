import { createGoogle } from "@ai-sdk/google";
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

  // The shared part comes first so it can be cached; only the heuristics differ per call.
  it("puts screenshots and elements first and the heuristics last", () => {
    const types = parts.map((part) => part.type);
    expect(types.filter((t) => t === "file")).toHaveLength(2);
    const textOf = (part: (typeof parts)[number] | undefined) =>
      part?.type === "text" ? part.text : "";
    expect(textOf(parts.at(-2))).toMatch(/^Visible elements/);
    expect(textOf(parts.at(-1))).toMatch(/^Evaluate these heuristics:/);
  });

  it("describes the viewport and labels each screenshot with its page area", () => {
    // The model's own sense of today is its training cutoff (prompt v2).
    expect(request.text[0]).toMatch(/^Date of the audit: 2026-10-30\n/);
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
      provider: "google",
      modelId: "test-model",
      promptVersion: "v2",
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
      rawResponse: { responseId: "resp_test" },
      request: {
        screenshotKeys: ["audits/a/segments/390-0.png", "audits/a/segments/390-1.png"],
        providerOptions: { google: { thinkingConfig: { thinkingLevel: "medium" } } },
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
        doGenerate: () => Promise.reject(new Error("Resource has been exhausted")),
      }),
    };
    const { run, findings } = await runEvaluationCall(failing, requestInput());
    expect(findings).toEqual([]);
    expect(run).toMatchObject({ error: "Resource has been exhausted", rawResponse: null });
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

// The request the Google provider would send, captured by a fake fetch: no network, no
// quota. Shows that the thinking level, image resolution, structured output and the images
// reach the API, and that no temperature is sent.
describe("Gemini request", () => {
  it("sends the thinking level, the output schema and the images, without temperature", async () => {
    let url = "";
    let body: Record<string, unknown> = {};
    const google = createGoogle({
      apiKey: "test-key",
      fetch: (input, init) => {
        url = input instanceof Request ? input.url : input.toString();
        body = JSON.parse(typeof init?.body === "string" ? init.body : "{}") as Record<
          string,
          unknown
        >;
        const response = {
          candidates: [
            {
              content: {
                role: "model",
                parts: [{ text: JSON.stringify({ findings: [finding()] }) }],
              },
              finishReason: "STOP",
            },
          ],
          usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5, totalTokenCount: 15 },
        };
        return Promise.resolve(Response.json(response));
      },
    });
    const model = createEvaluationModel({
      provider: "google",
      modelId: "gemini-3.5-flash-lite",
      effort: "medium",
      apiKey: "test-key",
    });

    const { run, findings } = await runEvaluationCall(
      { ...model, model: google("gemini-3.5-flash-lite") },
      requestInput(),
    );

    expect(run.error).toBeNull();
    expect(findings).toHaveLength(1);
    expect(url).toContain("/models/gemini-3.5-flash-lite:generateContent");
    const config = body.generationConfig as Record<string, unknown>;
    expect(config).not.toHaveProperty("temperature");
    expect(config).toMatchObject({
      responseMimeType: "application/json",
      thinkingConfig: { thinkingLevel: "medium" },
      mediaResolution: "MEDIA_RESOLUTION_HIGH",
      maxOutputTokens: 16_000,
    });
    expect(config.responseJsonSchema).toBeDefined();
    expect(body.systemInstruction).toBeDefined();
    const [content] = body.contents as { parts: Record<string, unknown>[] }[];
    const images = (content?.parts ?? []).filter((part) => part.inlineData !== undefined) as {
      inlineData: { mimeType: string; data: string };
    }[];
    expect(images.map((image) => image.inlineData)).toEqual([
      { mimeType: "image/png", data: PNG.toString("base64") },
      { mimeType: "image/png", data: PNG.toString("base64") },
    ]);
  });
});
