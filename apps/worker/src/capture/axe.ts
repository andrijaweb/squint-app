import { AxeBuilder } from "@axe-core/playwright";
import { axeReportSchema, type AxeReport } from "@squint/shared";
import type { Page } from "playwright";
import { boxesOf } from "./page-scripts";

/** WCAG 2.1 levels A and AA, as required by CLAUDE.md. */
export const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

/** Longest HTML snippet kept per element; enough to recognize it in a report. */
const MAX_HTML_LENGTH = 300;

/** axe targets are arrays because of iframes and shadow roots; joined into one string. */
const selectorOf = (part: unknown): string =>
  Array.isArray(part) ? part.map(selectorOf).join(" >>> ") : String(part);

/** axe types check data as `any`; only plain objects are kept. */
const checkData = (check: { data: unknown }): Record<string, unknown> =>
  check.data !== null && typeof check.data === "object"
    ? (check.data as Record<string, unknown>)
    : {};

/** Runs axe-core on the loaded page and keeps the violations (see axeReportSchema). */
export async function runAxe(page: Page): Promise<AxeReport> {
  const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();

  const selectors = results.violations.flatMap((v) => v.nodes.map((n) => selectorOf(n.target)));
  const boxes = await boxesOf(page, selectors);
  let next = 0;

  return axeReportSchema.parse({
    engine: { name: results.testEngine.name, version: results.testEngine.version },
    url: results.url,
    tags: AXE_TAGS,
    violations: results.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact ?? null,
      tags: violation.tags,
      help: violation.help,
      description: violation.description,
      helpUrl: violation.helpUrl,
      nodes: violation.nodes.map((node) => ({
        selector: selectorOf(node.target),
        html: node.html.slice(0, MAX_HTML_LENGTH),
        failureSummary: node.failureSummary ?? null,
        bbox: boxes[next++] ?? null,
        // Data of the failing checks, e.g. { contrastRatio, fgColor, bgColor } for contrast.
        data: [...node.any, ...node.all, ...node.none].reduce<Record<string, unknown>>(
          (all, check) => ({ ...all, ...checkData(check) }),
          {},
        ),
      })),
    })),
    incompleteCount: results.incomplete.length,
  });
}
