import type { CaptureResult, CaptureWarning, DomSummary, Viewport } from "@squint/shared";
import { auditFileKey, type StorageProvider } from "@squint/storage";
import type { Browser } from "playwright";
import {
  LOAD_EVENT_TIMEOUT_MS,
  LOCALE,
  MAX_ELEMENTS,
  MAX_SEGMENTS,
  MAX_TEXT_LENGTH,
  NETWORK_IDLE_TIMEOUT_MS,
  PAGE_LOAD_TIMEOUT_MS,
  SCROLL_STEP_DELAY_MS,
  SETTLE_DELAY_MS,
  TIMEZONE,
} from "./config";
import { AuditError } from "../pipeline/audit-error";
import { runAxe } from "./axe";
import { collectDomSummary, scrollThroughPage } from "./page-scripts";

interface CaptureViewportOptions {
  browser: Browser;
  storage: StorageProvider;
  auditId: string;
  url: string;
  viewport: Viewport;
  /** Override of LOAD_EVENT_TIMEOUT_MS, so tests do not have to wait 15 s. */
  loadEventTimeoutMs?: number;
}

/**
 * Loads the page at one viewport in a fresh browser context, then stores a full-page
 * screenshot, viewport-height segments of it and the DOM summary.
 */
export async function captureViewport({
  browser,
  storage,
  auditId,
  url,
  viewport,
  loadEventTimeoutMs = LOAD_EVENT_TIMEOUT_MS,
}: CaptureViewportOptions): Promise<CaptureResult> {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    // One screenshot pixel = one CSS pixel, so element boxes line up with the images.
    deviceScaleFactor: 1,
    isMobile: viewport.mobile,
    hasTouch: viewport.mobile,
    locale: LOCALE,
    timezoneId: TIMEZONE,
    // Fewer animations in flight means more repeatable screenshots.
    reducedMotion: "reduce",
  });

  try {
    const page = await context.newPage();

    const startedAt = performance.now();
    const response = await page.goto(url, {
      waitUntil: "domcontentloaded",
      timeout: PAGE_LOAD_TIMEOUT_MS,
    });
    const httpStatus = response?.status() ?? null;
    if (httpStatus !== null && httpStatus >= 400) {
      throw new AuditError("http-error", `The page returned HTTP ${httpStatus}`);
    }

    const warnings: CaptureWarning[] = [];
    const loadMs = await page.waitForLoadState("load", { timeout: loadEventTimeoutMs }).then(
      () => Math.round(performance.now() - startedAt),
      () => null,
    );
    if (loadMs === null) warnings.push("page-load-incomplete");
    const networkIdle = await page
      .waitForLoadState("networkidle", { timeout: NETWORK_IDLE_TIMEOUT_MS })
      .then(
        () => true,
        () => false,
      );
    if (!networkIdle) warnings.push("network-not-idle");

    const maxHeight = viewport.height * MAX_SEGMENTS;
    await scrollThroughPage(page, { stepDelayMs: SCROLL_STEP_DELAY_MS, maxHeight });
    await page.waitForTimeout(SETTLE_DELAY_MS);

    const dom = await collectDomSummary(page, {
      maxElements: MAX_ELEMENTS,
      maxTextLength: MAX_TEXT_LENGTH,
    });
    const capturedHeight = Math.min(dom.pageHeight, maxHeight);
    if (dom.pageHeight > capturedHeight) warnings.push("page-height-truncated");
    if (dom.truncated) warnings.push("elements-truncated");
    if (dom.cookieBannerDetected) warnings.push("cookie-banner-detected");
    if (dom.pageWidth > viewport.width) warnings.push("horizontal-overflow");

    // With fullPage, clip coordinates are relative to the top of the page, not the viewport.
    const screenshot = (y: number, height: number) =>
      page.screenshot({
        fullPage: true,
        clip: { x: 0, y, width: viewport.width, height },
        animations: "disabled",
      });

    const folder = `capture/${viewport.width}`;
    const screenshotKey = auditFileKey(auditId, `${folder}/full.png`);
    await storage.put(screenshotKey, await screenshot(0, capturedHeight));

    const segmentKeys: string[] = [];
    for (let y = 0; y < capturedHeight; y += viewport.height) {
      const number = String(segmentKeys.length + 1).padStart(2, "0");
      const key = auditFileKey(auditId, `${folder}/segment-${number}.png`);
      await storage.put(key, await screenshot(y, Math.min(viewport.height, capturedHeight - y)));
      segmentKeys.push(key);
    }

    const summary: DomSummary = { url: page.url(), viewport, ...dom };
    const domSummaryKey = auditFileKey(auditId, `${folder}/dom-summary.json`);
    await storage.put(domSummaryKey, Buffer.from(JSON.stringify(summary)));

    // axe runs last, on the same loaded page, so its results match the screenshots and the
    // DOM summary. The rules stage turns the stored report into findings.
    const axeReport = await runAxe(page);
    const axeReportKey = auditFileKey(auditId, `${folder}/axe-report.json`);
    await storage.put(axeReportKey, Buffer.from(JSON.stringify(axeReport)));

    return {
      viewport,
      finalUrl: page.url(),
      httpStatus,
      pageHeight: dom.pageHeight,
      capturedHeight,
      screenshotKey,
      segmentKeys,
      domSummaryKey,
      axeReportKey,
      elementCount: dom.elements.length,
      loadMs,
      warnings,
    };
  } finally {
    await context.close();
  }
}
