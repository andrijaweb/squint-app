import { readFileSync } from "node:fs";
import { bboxSchema, domSummarySchema, type Bbox } from "@squint/shared";
import type { Page } from "playwright";
import { z } from "zod";

// Plain JavaScript that runs inside the page; see the comment at the top of that file.
const source = readFileSync(new URL("./page-scripts.browser.js", import.meta.url), "utf8");

/** Script text that defines the browser functions and calls one of them. */
const call = (fn: string, options: unknown) => `${source}\n${fn}(${JSON.stringify(options)})`;

export async function scrollThroughPage(
  page: Page,
  options: { stepDelayMs: number; maxHeight: number },
): Promise<void> {
  await page.evaluate(call("scrollThroughPage", options));
}

// Results are validated on the way out of the page, so a bug in the browser script fails
// loudly here instead of producing bad data. The page knows everything but its URL and
// viewport, which the caller adds.
const pageDomSchema = domSummarySchema.omit({ url: true, viewport: true });
export type PageDom = z.infer<typeof pageDomSchema>;

export async function collectDomSummary(
  page: Page,
  options: { maxElements: number; maxTextLength: number },
): Promise<PageDom> {
  return pageDomSchema.parse(await page.evaluate(call("collectDomSummary", options)));
}

export async function boxesOf(page: Page, selectors: string[]): Promise<(Bbox | null)[]> {
  if (selectors.length === 0) return [];
  return z.array(bboxSchema.nullable()).parse(await page.evaluate(call("boxesOf", { selectors })));
}
