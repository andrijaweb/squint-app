import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer as createHttpServer } from "node:http";
import { createServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { domSummarySchema, type Viewport } from "@squint/shared";
import { LocalStorage } from "@squint/storage";
import { chromium, type Browser } from "playwright";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { AuditError } from "../pipeline/audit-error";
import { captureViewport } from "./capture-viewport";
import { MAX_SEGMENTS } from "./config";
import { runCapture } from "./run-capture";

// Integration tests: a real Chromium, the real fixture server (vitest-global-setup.ts)
// and a LocalStorage in a temporary folder.

const DESKTOP: Viewport = { width: 1440, height: 900, mobile: false };

let browser: Browser;
let dir: string;
let storage: LocalStorage;

beforeAll(async () => {
  browser = await chromium.launch();
  dir = await mkdtemp(path.join(tmpdir(), "squint-capture-"));
  storage = new LocalStorage(dir);
});

afterAll(async () => {
  await browser.close();
  await rm(dir, { recursive: true, force: true });
});

/** A port nothing listens on: bind to a free one, then release it. */
async function closedPort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

const pngSize = (png: Buffer) => ({ width: png.readUInt32BE(16), height: png.readUInt32BE(20) });

async function readFile(key: string): Promise<Buffer> {
  const file = await storage.get(key);
  if (!file) throw new Error(`Missing file ${key}`);
  return file.data;
}

async function readSummary(key: string) {
  return domSummarySchema.parse(JSON.parse((await readFile(key)).toString()));
}

const dataUrl = (html: string) => `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;

const capture = (url: string, viewport = DESKTOP) =>
  captureViewport({ browser, storage, auditId: randomUUID(), url, viewport });

/** Color of one pixel of a PNG, decoded by the browser. */
async function pixel(png: Buffer, x: number, y: number): Promise<number[]> {
  const page = await browser.newPage();
  try {
    return await page.evaluate(
      async ([base64, px, py]) => {
        const image = new Image();
        image.src = `data:image/png;base64,${base64}`;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("No 2d context");
        context.drawImage(image, 0, 0);
        return Array.from(context.getImageData(px, py, 1, 1).data);
      },
      [png.toString("base64"), x, y] as const,
    );
  } finally {
    await page.close();
  }
}

describe("runCapture on the low-contrast fixture", { timeout: 60_000 }, () => {
  it("captures every viewport with screenshots, segments and a DOM summary", async () => {
    const url = `${inject("fixturesUrl")}/low-contrast/`;
    const progress: string[] = [];
    const { captures } = await runCapture(
      { auditId: randomUUID(), url },
      {
        storage,
        lighthouse: false,
        allowPrivateUrls: true,
        onProgress: (done, total) => {
          progress.push(`${done}/${total}`);
          return Promise.resolve();
        },
      },
    );

    expect(captures.map((c) => c.viewport.width)).toEqual([1440, 768, 390]);
    expect(progress).toEqual(["0/3", "1/3", "2/3", "3/3"]);

    for (const capture of captures) {
      expect(capture.httpStatus).toBe(200);
      expect(capture.finalUrl).toBe(url);
      // The fixture is meant to be clean apart from its planted issue.
      expect(capture.warnings).toEqual([]);

      const full = pngSize(await readFile(capture.screenshotKey));
      expect(full).toEqual({ width: capture.viewport.width, height: capture.capturedHeight });
      expect(capture.segmentKeys).toHaveLength(
        Math.ceil(capture.capturedHeight / capture.viewport.height),
      );

      const summary = await readSummary(capture.domSummaryKey);
      expect(summary.elements).toHaveLength(capture.elementCount);

      const note = summary.elements.find((e) => e.selector === "#pricing-note");
      expect(note).toMatchObject({
        tag: "p",
        color: "#aaaaaa",
        backgroundColor: "#ffffff",
        fontSize: 16,
        lineHeight: 24,
      });
      expect(note?.text).toMatch(/^Cene važe/);

      const heading = summary.elements.find((e) => e.tag === "h1");
      expect(heading).toMatchObject({ role: "heading", text: "Pekara Klas" });
    }
  });

  it("produces selectors that match exactly one element", async () => {
    const url = `${inject("fixturesUrl")}/low-contrast/`;
    const result = await capture(url);
    const summary = await readSummary(result.domSummaryKey);

    const page = await browser.newPage();
    try {
      await page.goto(url);
      for (const element of summary.elements) {
        expect(await page.locator(element.selector).count(), element.selector).toBe(1);
      }
    } finally {
      await page.close();
    }
  });
});

describe("captureViewport", { timeout: 60_000 }, () => {
  it("cuts long pages into viewport-height segments from the top of the page", async () => {
    const bands = ["#ff0000", "#00ff00", "#0000ff"]
      .map((color) => `<div style="height:900px;background:${color}"></div>`)
      .join("");
    const result = await capture(dataUrl(`<body style="margin:0">${bands}</body>`));

    expect(result.pageHeight).toBe(2700);
    expect(result.segmentKeys).toHaveLength(3);
    const colors = await Promise.all(
      result.segmentKeys.map(async (key) => pixel(await readFile(key), 10, 450)),
    );
    expect(colors).toEqual([
      [255, 0, 0, 255],
      [0, 255, 0, 255],
      [0, 0, 255, 255],
    ]);
  });

  it("stops at the segment limit on very long pages and says so", async () => {
    const result = await capture(dataUrl(`<body style="margin:0"><div style="height:20000px">`));

    expect(result.capturedHeight).toBe(DESKTOP.height * MAX_SEGMENTS);
    expect(result.segmentKeys).toHaveLength(MAX_SEGMENTS);
    expect(result.warnings).toContain("page-height-truncated");
  });

  it("warns about cookie banners and horizontal overflow", async () => {
    const result = await capture(
      dataUrl(`
        <div style="width:2000px">Wide content</div>
        <div style="position:fixed;bottom:0">Koristimo kolačiće. <button>U redu</button></div>
      `),
    );

    expect(result.warnings).toEqual(
      expect.arrayContaining(["cookie-banner-detected", "horizontal-overflow"]),
    );
  });

  it("normalizes colors and composites translucent backgrounds over white", async () => {
    const result = await capture(
      dataUrl(`
        <p id="oklch" style="color:oklch(0 0 0)">Black in oklch</p>
        <div style="background:rgba(0,0,0,0.5)"><p id="on-gray">On gray</p></div>
      `),
    );
    const { elements } = await readSummary(result.domSummaryKey);

    expect(elements.find((e) => e.selector === "#oklch")?.color).toBe("#000000");
    // Alpha 0.5 is stored as 128/255, so black over white becomes 127 (#7f7f7f), as rendered.
    expect(elements.find((e) => e.selector === "#on-gray")?.backgroundColor).toBe("#7f7f7f");
  });

  it("is not affected by pages that replace JavaScript built-ins", async () => {
    // Like MooTools, which replaces Array.from with a version that ignores Map and Set.
    const result = await capture(
      dataUrl(`
        <script>
          Array.from = (value) => [value];
          Map.prototype.entries = () => [][Symbol.iterator]();
          JSON.stringify = () => "{}";
        </script>
        <p id="text" style="margin:16px 0;padding:8px">Text</p>
      `),
    );
    const summary = await readSummary(result.domSummaryKey);

    expect(summary.elements.find((e) => e.selector === "#text")?.text).toBe("Text");
    expect(summary.spacing).toEqual(
      expect.arrayContaining([
        { value: 8, count: 4 },
        { value: 16, count: 2 },
      ]),
    );
  });

  it("waits long enough on each scroll step for content revealed on scroll", async () => {
    // Like reveal-on-scroll scripts that act once scrolling has paused for a moment: with
    // steps shorter than the pause, the section below the first screen stays invisible.
    const result = await capture(
      dataUrl(`
        <div style="height:2500px">Top</div>
        <p id="revealed" data-reveal style="opacity:0">Revealed on scroll</p>
        <script>
          let timer;
          addEventListener("scroll", () => {
            clearTimeout(timer);
            timer = setTimeout(() => {
              for (const element of document.querySelectorAll("[data-reveal]")) {
                if (element.getBoundingClientRect().top < innerHeight) element.style.opacity = "1";
              }
            }, 250);
          });
        </script>
      `),
    );
    const { elements } = await readSummary(result.domSummaryKey);

    expect(elements.find((e) => e.selector === "#revealed")?.text).toBe("Revealed on scroll");
  });

  it("draws fixed (parallax) backgrounds below the first screen", async () => {
    // Chromium leaves a background-attachment: fixed section blank in full-page screenshots.
    const result = await capture(
      dataUrl(`
        <style>body { margin: 0 }</style>
        <div style="height:1500px"></div>
        <section style="height:600px;background:linear-gradient(#ff0000,#ff0000) fixed"></section>
        <div style="height:600px"></div>
      `),
    );

    expect(await pixel(await readFile(result.screenshotKey), 720, 1800)).toEqual([255, 0, 0, 255]);
  });

  it("leaves out hidden elements and keeps interactive ones without text", async () => {
    const result = await capture(
      dataUrl(`
        <p id="shown">Shown</p>
        <p style="display:none">Hidden 1</p>
        <p style="visibility:hidden">Hidden 2</p>
        <p style="opacity:0">Hidden 3</p>
        <button id="icon" aria-label="Zatvori"><svg width="20" height="20"><rect width="20" height="20"/></svg></button>
      `),
    );
    const { elements } = await readSummary(result.domSummaryKey);
    const texts = elements.map((e) => e.text);

    expect(texts).toContain("Shown");
    expect(texts.filter((text) => text.startsWith("Hidden"))).toEqual([]);
    expect(elements.find((e) => e.selector === "#icon")).toMatchObject({
      role: "button",
      text: "Zatvori",
    });
    // The <svg> is one element; its <rect> is not listed separately.
    expect(elements.filter((e) => e.tag === "rect")).toEqual([]);
  });

  it("captures pages whose load event never fires, with a warning", async () => {
    // Like an ad that never finishes loading: the image request is never answered.
    const server = createHttpServer((request, response) => {
      if (request.url === "/never") return; // keep the request open
      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      response.end('<p id="text">Content</p><img src="/never" alt="">');
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address() as AddressInfo;
    try {
      const result = await captureViewport({
        browser,
        storage,
        auditId: randomUUID(),
        url: `http://127.0.0.1:${port}/`,
        viewport: DESKTOP,
        loadEventTimeoutMs: 1000,
      });
      const summary = await readSummary(result.domSummaryKey);

      expect(result.loadMs).toBeNull();
      expect(result.warnings).toContain("page-load-incomplete");
      expect(summary.elements.find((e) => e.selector === "#text")?.text).toBe("Content");
    } finally {
      server.closeAllConnections();
      server.close();
    }
  });

  it("fails on HTTP error pages with the http-error code", async () => {
    await expect(capture(`${inject("fixturesUrl")}/no-such-fixture/`)).rejects.toMatchObject({
      code: "http-error",
      message: "The page returned HTTP 404",
    });
  });
});

describe("runCapture errors", { timeout: 60_000 }, () => {
  const run = (url: string) =>
    runCapture(
      { auditId: randomUUID(), url },
      { storage, lighthouse: false, allowPrivateUrls: true },
    );

  it("names the viewport, keeps the first line of the browser error and adds a code", async () => {
    const error: unknown = await run(`http://127.0.0.1:${await closedPort()}/`).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(AuditError);
    expect(error).toMatchObject({ code: "connection-failed" });
    expect((error as Error).message).toMatch(/^Capture at 1440px failed: page\.goto: [^\n]+$/);
  });

  it("reports domains that do not exist as site-not-found", async () => {
    // .invalid is reserved and never resolves (RFC 2606).
    await expect(run("https://no-such-site.invalid/")).rejects.toMatchObject({
      code: "site-not-found",
    });
  });
});
