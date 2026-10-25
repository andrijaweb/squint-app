import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { lighthouseReportSchema } from "@squint/shared";
import { LocalStorage } from "@squint/storage";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { runLighthouse } from "./lighthouse";
import { runCapture } from "./run-capture";

// Integration test: Lighthouse drives the capture's Chromium through its debugging port.

/** A port nothing listens on: bind to a free one, then release it. */
async function closedPort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

let dir: string;
let storage: LocalStorage;

beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "squint-lighthouse-"));
  storage = new LocalStorage(dir);
});

afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe("Lighthouse in the capture stage", { timeout: 120_000 }, () => {
  it("runs as the last step and stores a compact report", async () => {
    const progress: string[] = [];
    const { lighthouse } = await runCapture(
      { auditId: randomUUID(), url: `${inject("fixturesUrl")}/low-contrast/` },
      {
        storage,
        allowPrivateUrls: true,
        onProgress: (done, total) => {
          progress.push(`${done}/${total}`);
          return Promise.resolve();
        },
      },
    );

    expect(progress).toEqual(["0/4", "1/4", "2/4", "3/4", "4/4"]);
    expect(lighthouse).toMatchObject({ formFactor: "mobile", runtimeError: null });
    expect(Object.keys(lighthouse?.scores ?? {}).sort()).toEqual([
      "accessibility",
      "best-practices",
      "performance",
      "seo",
    ]);

    const file = await storage.get(lighthouse?.reportKey ?? "");
    const report = lighthouseReportSchema.parse(JSON.parse(file?.data.toString() ?? "null"));
    // The planted contrast issue lowers the accessibility score.
    const accessibility = report.categories.find((c) => c.id === "accessibility");
    expect(accessibility?.failingAudits.map((a) => a.id)).toContain("color-contrast");
  });

  it("returns a failed report instead of throwing when Chrome cannot be reached", async () => {
    const report = await runLighthouse(
      `${inject("fixturesUrl")}/low-contrast/`,
      await closedPort(),
    );

    expect(report.runtimeError?.code).toBe("LIGHTHOUSE_FAILED");
    expect(report.categories).toEqual([]);
  });
});
