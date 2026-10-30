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
  SCROLL_END_IDLE_TIMEOUT_MS,
  SCROLL_STEP_DELAY_MS,
  SCROLL_STEP_FRACTION,
  SETTLE_DELAY_MS,
  TIMEZONE,
} from "./config";
import { AuditError } from "../pipeline/audit-error";
import { runAxe } from "./axe";
import { BLOCKED_HEADER, type EgressProxy } from "./egress-proxy";
import {
  collectDomSummary,
  scrollThroughPage,
  scrollToTop,
  unfixBackgrounds,
} from "./page-scripts";

interface CaptureViewportOptions {
  browser: Browser;
  storage: StorageProvider;
  auditId: string;
  url: string;
  viewport: Viewport;
  /** The proxy the browser was launched with; null when private URLs are allowed. */
  egress?: EgressProxy | null;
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
  egress = null,
  loadEventTimeoutMs = LOAD_EVENT_TIMEOUT_MS,
}: CaptureViewportOptions): Promise<CaptureResult> {
  const blockedBefore = egress?.blocked.length ?? 0;
  const blockedSince = () => egress?.blocked.slice(blockedBefore) ?? [];
  const blockedPage = () => {
    const last = blockedSince().at(-1);
    const target = last ? ` (${last.host}:${last.port}, ${last.reason})` : "";
    return new AuditError("blocked-address", `The page led to a blocked address${target}`);
  };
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
    const response = await page
      .goto(url, { waitUntil: "domcontentloaded", timeout: PAGE_LOAD_TIMEOUT_MS })
      .catch((error: unknown) => {
        // A redirect to an internal https address: the proxy refused the tunnel.
        const message = error instanceof Error ? error.message : String(error);
        if (/ERR_TUNNEL_CONNECTION_FAILED/.test(message) && blockedSince().length > 0) {
          throw blockedPage();
        }
        throw error;
      });
    // A redirect to an internal http address: the proxy answered in the page's place.
    if (response?.headers()[BLOCKED_HEADER]) throw blockedPage();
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
    await scrollThroughPage(page, {
      stepFraction: SCROLL_STEP_FRACTION,
      stepDelayMs: SCROLL_STEP_DELAY_MS,
      maxHeight,
    });
    await page
      .waitForLoadState("networkidle", { timeout: SCROLL_END_IDLE_TIMEOUT_MS })
      .catch(() => undefined);
    await scrollToTop(page);
    await unfixBackgrounds(page);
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

    // Images, frames or scripts the page wanted from internal addresses (each one is logged).
    if (blockedSince().length > 0) warnings.push("blocked-requests");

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
