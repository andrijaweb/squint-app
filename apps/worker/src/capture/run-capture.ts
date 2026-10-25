import { createServer, type AddressInfo } from "node:net";
import {
  VIEWPORTS,
  type CaptureInput,
  type CaptureOutput,
  type CaptureResult,
  type LighthouseRun,
} from "@squint/shared";
import { checkTarget, urlTarget } from "@squint/shared/net";
import { auditFileKey, type StorageProvider } from "@squint/storage";
import { chromium, type Browser } from "playwright";
import { z } from "zod";
import { AuditError, browserErrorCode } from "../pipeline/audit-error";
import { captureViewport } from "./capture-viewport";
import { startEgressProxy, type EgressProxy, type TargetChecker } from "./egress-proxy";
import { runLighthouse } from "./lighthouse";

interface RunCaptureDeps {
  storage: StorageProvider;
  /** Called at the start and after each step, e.g. to show "2 of 4" in the progress UI. */
  onProgress?: (done: number, total: number) => Promise<void>;
  /** Lighthouse adds 10–20 s per audit; tests that only need the page can skip it. */
  lighthouse?: boolean;
  /**
   * ALLOW_PRIVATE_URLS (local development, the experiment and tests with fixtures): no address
   * check and no egress proxy, so the browser loads the page directly, as before deployment.
   */
  allowPrivateUrls?: boolean;
  /** Test override of the address check, so tests can treat the local fixture server as public. */
  checkTarget?: TargetChecker;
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
 * Second layer of the SSRF protection (the web app checked the address when the audit was
 * created): check it again right before loading, since DNS may answer differently by now.
 */
async function refuseInternalAddress(url: string, check: TargetChecker): Promise<void> {
  const { hostname, port } = urlTarget(url);
  const result = await check(hostname, port).catch((error: unknown) => {
    throw new AuditError("connection-failed", `DNS lookup of ${hostname} failed: ${String(error)}`);
  });
  if (result.allowed) return;
  if (result.reason === "not-found") {
    throw new AuditError("site-not-found", `DNS lookup found no address for ${hostname}`);
  }
  const address = result.address ? ` (${result.address})` : "";
  throw new AuditError(
    "blocked-address",
    `${hostname}:${port}${address} is not allowed: ${result.reason}`,
  );
}

/**
 * Capture stage: one browser per audit, a fresh context per viewport, then Lighthouse.
 * Lighthouse drives Chrome over a remote debugging port (CLAUDE.md, known pitfalls), so
 * the browser is launched with one when Lighthouse runs. Unless private URLs are allowed,
 * every request of the browser goes through the egress proxy (egress-proxy.ts).
 */
export async function runCapture(
  input: CaptureInput,
  {
    storage,
    onProgress,
    lighthouse = true,
    allowPrivateUrls = false,
    checkTarget: check = checkTarget,
  }: RunCaptureDeps,
): Promise<CaptureOutput> {
  if (!allowPrivateUrls) await refuseInternalAddress(input.url, check);
  const egress = allowPrivateUrls ? null : await startEgressProxy(check);
  try {
    return await captureInBrowser(input, { storage, onProgress, lighthouse, egress });
  } finally {
    await egress?.close();
  }
}

/** The audit's Chromium: with a debugging port for Lighthouse, and behind the egress proxy. */
function launchBrowser({
  debuggingPort,
  egress,
}: {
  debuggingPort: number | null;
  egress: EgressProxy | null;
}): Promise<Browser> {
  return chromium.launch({
    args: [
      ...(debuggingPort === null ? [] : [`--remote-debugging-port=${debuggingPort}`]),
      // WebRTC can send UDP packets directly, past the proxy; this keeps it on the proxy.
      ...(egress ? ["--force-webrtc-ip-handling-policy=disable_non_proxied_udp"] : []),
    ],
    // Playwright also sends localhost through the proxy (<-loopback>), which Chromium
    // would otherwise bypass, so loopback addresses are checked like any other.
    ...(egress ? { proxy: { server: egress.url } } : {}),
    // By default Playwright closes the browser as soon as the process gets SIGTERM, which is
    // how Docker stops a container. The worker handles SIGTERM itself and lets the running
    // audit finish first (index.ts), so the browser must stay open until then.
    handleSIGTERM: false,
  });
}

async function captureInBrowser(
  input: CaptureInput,
  {
    storage,
    onProgress,
    lighthouse,
    egress,
  }: Pick<RunCaptureDeps, "storage" | "onProgress"> & {
    lighthouse: boolean;
    egress: EgressProxy | null;
  },
): Promise<CaptureOutput> {
  const port = lighthouse ? await freePort() : null;
  const browser = await launchBrowser({ debuggingPort: port, egress });
  const total = VIEWPORTS.length + (port === null ? 0 : 1);

  try {
    await onProgress?.(0, total);
    const captures: CaptureResult[] = [];
    for (const viewport of VIEWPORTS) {
      try {
        captures.push(await captureViewport({ browser, storage, egress, ...input, viewport }));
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
