import { createServer, type AddressInfo } from "node:net";
import {
  VIEWPORTS,
  type CaptureInput,
  type CaptureOutput,
  type CaptureResult,
  type LighthouseRun,
} from "@squint/shared";
import { auditFileKey, type StorageProvider } from "@squint/storage";
import { chromium } from "playwright";
import { z } from "zod";
import { AuditError, browserErrorCode } from "../pipeline/audit-error";
import { captureViewport } from "./capture-viewport";
import { runLighthouse } from "./lighthouse";

interface RunCaptureDeps {
  storage: StorageProvider;
  /** Called at the start and after each step, e.g. to show "2 of 4" in the progress UI. */
  onProgress?: (done: number, total: number) => Promise<void>;
  /** Lighthouse adds 10–20 s per audit; tests that only need the page can skip it. */
  lighthouse?: boolean;
}

/** A free TCP port: bind to port 0, read the port the OS picked, release it. */
async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

/**
 * Capture stage: one browser per audit, a fresh context per viewport, then Lighthouse.
 * Lighthouse drives Chrome over a remote debugging port (CLAUDE.md, known pitfalls), so
 * the browser is launched with one when Lighthouse runs.
 */
export async function runCapture(
  input: CaptureInput,
  { storage, onProgress, lighthouse = true }: RunCaptureDeps,
): Promise<CaptureOutput> {
  const port = lighthouse ? await freePort() : null;
  const browser = await chromium.launch(
    port === null ? {} : { args: [`--remote-debugging-port=${port}`] },
  );
  const total = VIEWPORTS.length + (port === null ? 0 : 1);

  try {
    await onProgress?.(0, total);
    const captures: CaptureResult[] = [];
    for (const viewport of VIEWPORTS) {
      try {
        captures.push(await captureViewport({ browser, storage, ...input, viewport }));
      } catch (error) {
        const message =
          error instanceof z.ZodError
            ? // Our own validation of page data failed: name the fields, on one line.
              `Invalid page data: ${z.prettifyError(error).replace(/\s*\n\s*/g, " ")}`
            : // Playwright errors carry a multi-line call log; the first line is the useful part.
              (error instanceof Error ? error.message : String(error)).split("\n")[0];
        throw new AuditError(
          browserErrorCode(error),
          `Capture at ${viewport.width}px failed: ${message}`,
          { cause: error },
        );
      }
      await onProgress?.(captures.length, total);
    }

    let lighthouseRun: LighthouseRun | null = null;
    if (port !== null) {
      const startedAt = performance.now();
      const report = await runLighthouse(input.url, port);
      const reportKey = auditFileKey(input.auditId, "lighthouse/report.json");
      await storage.put(reportKey, Buffer.from(JSON.stringify(report)));
      lighthouseRun = {
        reportKey,
        lighthouseVersion: report.lighthouseVersion,
        formFactor: report.formFactor,
        scores: Object.fromEntries(report.categories.map((c) => [c.id, c.score])),
        runtimeError: report.runtimeError
          ? `${report.runtimeError.code}: ${report.runtimeError.message}`
          : null,
        runWarnings: report.runWarnings,
        durationMs: Math.round(performance.now() - startedAt),
      };
      await onProgress?.(total, total);
    }

    return { captures, lighthouse: lighthouseRun };
  } finally {
    await browser.close();
  }
}
