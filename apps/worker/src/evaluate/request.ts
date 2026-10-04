import type { DomElement, DomSummary } from "@squint/shared";
import type { ModelMessage } from "ai";
import { MAX_AI_ELEMENTS } from "./config";
import { heuristicsText, type Prompt } from "./prompt";

export interface Screenshot {
  key: string;
  data: Buffer;
}

export interface EvaluationRequestInput {
  prompt: Prompt;
  groupId: string;
  summary: DomSummary;
  /** Only elements above this height are listed; the screenshots end there too. */
  capturedHeight: number;
  /** Viewport-height segments, top to bottom. */
  screenshots: Screenshot[];
}

export interface EvaluationRequest {
  system: string;
  messages: ModelMessage[];
  /** The text parts of the user message, stored in ai_runs.request for traceability. */
  text: string[];
  /** Elements the model was shown, by selector; only these may appear in findings. */
  elements: Map<string, DomElement>;
}

/** One element per line; this is how the model sees the DOM summary. */
export function elementLine(element: DomElement): string {
  const { x, y, width, height } = element.bbox;
  return [
    element.selector,
    element.tag,
    element.role ?? "-",
    JSON.stringify(element.text),
    `${Math.round(x)},${Math.round(y)} ${Math.round(width)}×${Math.round(height)}`,
    `${element.fontSize}px`,
    `${element.color} on ${element.backgroundColor}`,
  ].join(" | ");
}

/** Elements inside the captured height, in page order, at most MAX_AI_ELEMENTS. */
export function visibleElements(summary: DomSummary, capturedHeight: number): DomElement[] {
  return summary.elements
    .filter((element) => element.bbox.y < capturedHeight)
    .sort((a, b) => a.bbox.y - b.bbox.y || a.bbox.x - b.bbox.x)
    .slice(0, MAX_AI_ELEMENTS);
}

/**
 * Builds one request. Order matters for prompt caching: everything that is the same for all
 * heuristic groups of a viewport (system prompt, screenshots, element list) comes first and
 * ends in a cache breakpoint; only the heuristics to evaluate come after it. The second and
 * third call for a viewport then read the screenshots from the cache at a tenth of the price.
 */
export function buildRequest(input: EvaluationRequestInput): EvaluationRequest {
  const { summary, screenshots, capturedHeight, prompt, groupId } = input;
  const { width, height, mobile } = summary.viewport;
  const elements = visibleElements(summary, capturedHeight);

  const intro =
    `Page: ${summary.url}\n` +
    `Viewport: ${width}×${height} CSS px (${mobile ? "phone" : "desktop"}). ` +
    `${screenshots.length} screenshot(s) follow, top to bottom, each ${height} px tall` +
    (summary.pageHeight > capturedHeight
      ? `; the page is ${summary.pageHeight} px tall, only the top ${capturedHeight} px are shown.`
      : ".");
  const labels = screenshots.map(
    (_, i) => `Screenshot ${i + 1} (y ${i * height}–${Math.min((i + 1) * height, capturedHeight)})`,
  );
  const elementList =
    `Visible elements (${elements.length}${
      elements.length < summary.elements.length ? ` of ${summary.elements.length}` : ""
    }), one per line: selector | tag | role | text | x,y width×height | font size | color on background\n` +
    elements.map(elementLine).join("\n");
  const task = heuristicsText(prompt.rubric, groupId);

  return {
    system: prompt.system,
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: intro },
          ...screenshots.flatMap((screenshot, i) => [
            { type: "text" as const, text: labels[i] ?? "" },
            { type: "file" as const, mediaType: "image/png", data: screenshot.data },
          ]),
          {
            type: "text",
            text: elementList,
            providerOptions: { anthropic: { cacheControl: { type: "ephemeral" } } },
          },
          { type: "text", text: task },
        ],
      },
    ],
    text: [intro, ...labels, elementList, task],
    elements: new Map(elements.map((element) => [element.selector, element])),
  };
}
