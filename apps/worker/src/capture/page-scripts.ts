import { readFileSync } from "node:fs";
import { bboxSchema, domSummarySchema, type Bbox } from "@squint/shared";
import type { Page } from "playwright";
import { z } from "zod";

const source = readFileSync(new URL("./page-scripts.browser.js", import.meta.url), "utf8");

const call = (fn: string, options: unknown) => `${source}\n${fn}(${JSON.stringify(options)})`;

// Runs in an isolated world: same DOM, but its own JavaScript built-ins,
// so a page that replaces them (e.g. Array.from) cannot break our code.
export async function evaluateIsolated(page: Page, expression: string): Promise<unknown> {
  const cdp = await page.context().newCDPSession(page);
  try {
    const { frameTree } = await cdp.send("Page.getFrameTree");
    const { executionContextId } = await cdp.send("Page.createIsolatedWorld", {
      frameId: frameTree.frame.id,
      worldName: "squint-capture",
    });
    const { result, exceptionDetails } = await cdp.send("Runtime.evaluate", {
      expression,
      contextId: executionContextId,
      returnByValue: true,
      awaitPromise: true,
    });
    if (exceptionDetails) {
      const detail = exceptionDetails.exception?.description ?? exceptionDetails.text;
      throw new Error(`Page script failed: ${detail.split("\n")[0]}`);
    }
    return result.value as unknown;
  } finally {
    await cdp.detach();
  }
}

export async function scrollThroughPage(
  page: Page,
  options: { stepFraction: number; stepDelayMs: number; maxHeight: number },
): Promise<void> {
  await evaluateIsolated(page, call("scrollThroughPage", options));
}

export async function scrollToTop(page: Page): Promise<void> {
  await evaluateIsolated(page, call("scrollToTop", null));
}

export async function unfixBackgrounds(page: Page): Promise<number> {
  return z.number().parse(await evaluateIsolated(page, call("unfixBackgrounds", null)));
}

// Validated, so a bug in the browser script fails loudly.
const pageDomSchema = domSummarySchema.omit({ url: true, viewport: true });
export type PageDom = z.infer<typeof pageDomSchema>;

export async function collectDomSummary(
  page: Page,
  options: { maxElements: number; maxTextLength: number },
): Promise<PageDom> {
  return pageDomSchema.parse(await evaluateIsolated(page, call("collectDomSummary", options)));
}

export async function boxesOf(page: Page, selectors: string[]): Promise<(Bbox | null)[]> {
  if (selectors.length === 0) return [];
  return z
    .array(bboxSchema.nullable())
    .parse(await evaluateIsolated(page, call("boxesOf", { selectors })));
}
