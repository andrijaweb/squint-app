import { readFileSync } from "node:fs";
import { domElementSchema } from "@squint/shared";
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

// Validated on the way out of the page, so a bug in the browser script fails loudly here.
const pageDomSchema = z.object({
  pageHeight: z.int(),
  pageWidth: z.int(),
  elements: z.array(domElementSchema),
  truncated: z.boolean(),
  cookieBannerDetected: z.boolean(),
});
export type PageDom = z.infer<typeof pageDomSchema>;

export async function collectDomSummary(
  page: Page,
  options: { maxElements: number; maxTextLength: number },
): Promise<PageDom> {
  return pageDomSchema.parse(await page.evaluate(call("collectDomSummary", options)));
}
