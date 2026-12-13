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
  // Without it the model reports a copyright year like 2026 as a date in the future.
  auditDate: string;
  summary: DomSummary;
  capturedHeight: number;
  screenshots: Screenshot[];
}

export interface EvaluationRequest {
  system: string;
  messages: ModelMessage[];
  // Stored in ai_runs.request
  text: string[];
  // Only these selectors may appear in findings
  elements: Map<string, DomElement>;
}

// One element per line, as the model sees it.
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

export function visibleElements(summary: DomSummary, capturedHeight: number): DomElement[] {
  return summary.elements
    .filter((element) => element.bbox.y < capturedHeight)
    .sort((a, b) => a.bbox.y - b.bbox.y || a.bbox.x - b.bbox.x)
    .slice(0, MAX_AI_ELEMENTS);
}

// The shared part (system prompt, screenshots, elements) goes first and the heuristics last,
// so Gemini can cache the shared prefix for the next calls of the same viewport.
export function buildRequest(input: EvaluationRequestInput): EvaluationRequest {
  const { summary, screenshots, capturedHeight, prompt, groupId, auditDate } = input;
  const { width, height, mobile } = summary.viewport;
  const elements = visibleElements(summary, capturedHeight);

  const intro =
    `Date of the audit: ${auditDate}\n` +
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
          { type: "text", text: elementList },
          { type: "text", text: task },
        ],
      },
    ],
    text: [intro, ...labels, elementList, task],
    elements: new Map(elements.map((element) => [element.selector, element])),
  };
}
