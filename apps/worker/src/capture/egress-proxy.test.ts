import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer, request, type IncomingHttpHeaders, type Server } from "node:http";
import { connect, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { checkTarget } from "@squint/shared/net";
import { LocalStorage } from "@squint/storage";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BLOCKED_HEADER, startEgressProxy, type TargetChecker } from "./egress-proxy";
import { runCapture } from "./run-capture";

// Tests run without internet, so the local "site" server (127.0.0.1:sitePort) plays the public
// site: the checker below treats it as public and leaves every other address to the real
// checkTarget, which refuses loopback and ports other than 80/443. A second local server plays
// an internal service and counts the requests that reach it, which must stay at zero.

let site: Server;
let sitePort: number;
let internal: Server;
let internalPort: number;
let internalHits = 0;

const listen = async (server: Server): Promise<number> => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return (server.address() as AddressInfo).port;
};
const stop = (server: Server) => {
  server.closeAllConnections();
  return new Promise((resolve) => server.close(resolve));
};

/** Records every host the proxy (and the pre-check) asked about. */
const asked: string[] = [];
const testChecker: TargetChecker = (hostname, port) => {
  asked.push(`${hostname}:${port}`);
  if (port === sitePort && (hostname === "127.0.0.1" || hostname === "site.test")) {
    // "site.test" does not exist in DNS: allowing it with an address shows that the proxy
    // connects to the checked address instead of resolving the name a second time.
    return Promise.resolve({ allowed: true, address: "127.0.0.1" });
  }
  return checkTarget(hostname, port);
};

/** A page that asks for internal addresses in every way a page can. */
const internalUrl = (host: string, file: string) => `http://${host}:${internalPort}/${file}`;
const attackPage = () => `<!doctype html><meta charset="utf-8">
<h1>Public page</h1>
<img src="${internalUrl("127.0.0.1", "image.png")}" alt="">
<iframe src="${internalUrl("127.0.0.2", "frame")}"></iframe>
<script>
  fetch("${internalUrl("127.0.0.3", "fetch")}").catch(() => {});
  new WebSocket("ws://127.0.0.4:${internalPort}/socket").onerror = () => {};
  navigator.serviceWorker?.register("/sw.js").catch(() => {});
</script>`;
const serviceWorker = () => `self.addEventListener("install", (event) => {
  event.waitUntil(fetch("${internalUrl("127.0.0.5", "sw")}").catch(() => {}));
});`;

beforeAll(async () => {
  internal = createServer((_request, response) => {
    internalHits += 1;
    response.end("secret");
  });
  internalPort = await listen(internal);

  site = createServer((req, response) => {
    if (req.url === "/redirect") {
      response.writeHead(302, { Location: internalUrl("127.0.0.1", "secret") }).end();
    } else if (req.url === "/sw.js") {
      response.writeHead(200, { "Content-Type": "text/javascript" }).end(serviceWorker());
    } else if (req.method === "POST") {
      let body = "";
      req.on("data", (chunk: Buffer) => (body += chunk.toString()));
      req.on("end", () => response.end(`got ${body} for ${req.headers.host}`));
    } else {
      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(attackPage());
    }
  });
  sitePort = await listen(site);
});

afterAll(async () => {
  await Promise.all([stop(site), stop(internal)]);
});

/** Sends one request through the proxy the way a browser does for plain HTTP. */
function viaProxy(
  proxyUrl: string,
  target: string,
  method = "GET",
  body?: string,
): Promise<{ status: number; headers: IncomingHttpHeaders; body: string }> {
  const proxy = new URL(proxyUrl);
  return new Promise((resolve, reject) => {
    const req = request(
      {
        host: proxy.hostname,
        port: proxy.port,
        method,
        path: target,
        headers: { host: new URL(target).host },
      },
      (response) => {
        let text = "";
        response.on("data", (chunk: Buffer) => (text += chunk.toString()));
        response.on("end", () =>
          resolve({ status: response.statusCode ?? 0, headers: response.headers, body: text }),
        );
      },
    );
    req.on("error", reject);
    req.end(body);
  });
}

/** Opens a CONNECT tunnel and returns the proxy's first answer line. */
function tunnelStatus(proxyUrl: string, target: string): Promise<string> {
  const proxy = new URL(proxyUrl);
  return new Promise((resolve, reject) => {
    const socket = connect(Number(proxy.port), proxy.hostname, () => {
      socket.write(`CONNECT ${target} HTTP/1.1\r\nHost: ${target}\r\n\r\n`);
    });
    socket.once("data", (chunk) => {
      resolve(chunk.toString().split("\r\n")[0] ?? "");
      socket.destroy();
    });
    socket.on("error", reject);
  });
}

describe("egress proxy", () => {
  it("forwards plain HTTP to an allowed site, body and Host header included", async () => {
    const proxy = await startEgressProxy(testChecker);
    try {
      const answer = await viaProxy(proxy.url, `http://127.0.0.1:${sitePort}/form`, "POST", "a=1");
      expect(answer.status).toBe(200);
      expect(answer.body).toBe(`got a=1 for 127.0.0.1:${sitePort}`);
      expect(proxy.blocked).toEqual([]);
    } finally {
      await proxy.close();
    }
  });

  it("refuses plain HTTP to an internal address with a marked 403", async () => {
    const proxy = await startEgressProxy(testChecker);
    try {
      const answer = await viaProxy(proxy.url, internalUrl("127.0.0.1", "secret"));
      expect(answer.status).toBe(403);
      expect(answer.headers[BLOCKED_HEADER]).toBe("1");
      expect(proxy.blocked).toEqual([{ host: "127.0.0.1", port: internalPort, reason: "port" }]);

      await viaProxy(proxy.url, "http://localhost/");
      expect(proxy.blocked[1]).toMatchObject({
        host: "localhost",
        port: 80,
        reason: "private-address",
      });
      expect(internalHits).toBe(0);
    } finally {
      await proxy.close();
    }
  });

  it("opens CONNECT tunnels only to allowed sites", async () => {
    const proxy = await startEgressProxy(testChecker);
    try {
      expect(await tunnelStatus(proxy.url, `127.0.0.1:${sitePort}`)).toBe(
        "HTTP/1.1 200 Connection Established",
      );
      expect(await tunnelStatus(proxy.url, "localhost:443")).toBe("HTTP/1.1 403 Forbidden");
      expect(await tunnelStatus(proxy.url, "[::1]:443")).toBe("HTTP/1.1 403 Forbidden");
      expect(proxy.blocked.map((b) => b.host)).toEqual(["localhost", "::1"]);
    } finally {
      await proxy.close();
    }
  });

  it("connects to the address it checked, without resolving the name again", async () => {
    const proxy = await startEgressProxy(testChecker);
    try {
      const answer = await viaProxy(proxy.url, `http://site.test:${sitePort}/form`, "POST", "x");
      expect(answer.body).toBe(`got x for site.test:${sitePort}`);
    } finally {
      await proxy.close();
    }
  });
});

describe("capture through the egress proxy", { timeout: 120_000 }, () => {
  let dir: string;
  let storage: LocalStorage;

  beforeAll(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "squint-egress-"));
    storage = new LocalStorage(dir);
  });

  afterAll(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  const capture = (url: string, lighthouse = false) =>
    runCapture({ auditId: randomUUID(), url }, { storage, lighthouse, checkTarget: testChecker });

  it("blocks every internal request of the page and of Lighthouse, and notes it", async () => {
    asked.length = 0;
    internalHits = 0;
    const { captures, lighthouse } = await capture(`http://127.0.0.1:${sitePort}/`, true);

    for (const { warnings } of captures) expect(warnings).toContain("blocked-requests");
    // The page itself went through the proxy, and so did the image, the frame, fetch, the
    // WebSocket (a CONNECT tunnel) and the service worker.
    expect(asked).toContain(`127.0.0.1:${sitePort}`);
    for (const host of ["127.0.0.1", "127.0.0.2", "127.0.0.3", "127.0.0.4", "127.0.0.5"]) {
      expect(asked, host).toContain(`${host}:${internalPort}`);
    }
    // Lighthouse loads the page once more in its own tab, which Playwright's routes would not
    // see: the image is asked for once per viewport and once more by Lighthouse.
    expect(lighthouse?.runtimeError).toBeNull();
    const imageRequests = asked.filter((a) => a === `127.0.0.1:${internalPort}`).length;
    expect(imageRequests).toBeGreaterThanOrEqual(captures.length + 1);
    expect(internalHits).toBe(0);
  });

  it("fails with blocked-address when the page redirects to an internal address", async () => {
    await expect(capture(`http://127.0.0.1:${sitePort}/redirect`)).rejects.toMatchObject({
      code: "blocked-address",
    });
    expect(internalHits).toBe(0);
  });

  it("refuses an internal address before starting the browser", async () => {
    await expect(capture(internalUrl("127.0.0.1", ""))).rejects.toMatchObject({
      code: "blocked-address",
    });
    await expect(capture("http://localhost/")).rejects.toMatchObject({ code: "blocked-address" });
  });

  it("reports a name that does not exist as site-not-found", async () => {
    await expect(capture("https://does-not-exist.invalid/")).rejects.toMatchObject({
      code: "site-not-found",
    });
  });
});
