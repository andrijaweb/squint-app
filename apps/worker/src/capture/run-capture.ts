import {
  VIEWPORTS,
  type CaptureInput,
  type CaptureOutput,
  type CaptureResult,
} from "@squint/shared";
import type { StorageProvider } from "@squint/storage";
import { chromium } from "playwright";
import { z } from "zod";
import { AuditError, browserErrorCode } from "../pipeline/audit-error";
import { captureViewport } from "./capture-viewport";

interface RunCaptureDeps {
  storage: StorageProvider;
  /** Called after each viewport, e.g. to report "2 of 3" to the progress UI. */
  onViewportDone?: (done: number, total: number) => Promise<void>;
}

/** Capture stage: one browser per audit, one fresh context per viewport. */
export async function runCapture(
  input: CaptureInput,
  { storage, onViewportDone }: RunCaptureDeps,
): Promise<CaptureOutput> {
  const browser = await chromium.launch();
  try {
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
      await onViewportDone?.(captures.length, VIEWPORTS.length);
    }
    return { captures };
  } finally {
    await browser.close();
  }
}
