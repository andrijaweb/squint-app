// Tiny static server for fixture pages: <url>/<fixture>/
// Only the fixtures folder is served, and only on 127.0.0.1. Used by `pnpm fixtures:serve`,
// by the integration tests (see vitest-global-setup.ts) and later by the experiment.

import { readdir, readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";

export const FIXTURES_DIR = path.resolve(import.meta.dirname, "../fixtures");
const HTML = "text/html; charset=utf-8";

const CONTENT_TYPES: Record<string, string> = {
  ".html": HTML,
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
};

interface Reply {
  status: number;
  headers: Record<string, string>;
  body?: string | Buffer;
}

export interface FixtureServer {
  /** Base URL without a trailing slash, e.g. http://127.0.0.1:4000 */
  url: string;
  close(): Promise<void>;
}

/** Starts the server; port 0 picks a free port (used by tests). */
export function startFixtureServer(port = 0): Promise<FixtureServer> {
  const server = createServer((request, response) => {
    void handle(request.url ?? "/").then(({ status, headers, body }) => {
      response.writeHead(status, headers);
      response.end(body);
    });
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => {
      const { port: actualPort } = server.address() as AddressInfo;
      resolve({
        url: `http://127.0.0.1:${actualPort}`,
        close: () => new Promise((done) => server.close(() => done())),
      });
    });
  });
}

async function handle(url: string): Promise<Reply> {
  const pathname = decodeURIComponent(new URL(url, "http://localhost").pathname);
  if (pathname === "/") return listFixtures();

  // Resolve inside FIXTURES_DIR and refuse anything that ends up outside it.
  const filePath = path.join(FIXTURES_DIR, pathname);
  if (!filePath.startsWith(FIXTURES_DIR + path.sep)) return text(403, "Forbidden");

  const info = await stat(filePath).catch(() => null);
  if (info?.isDirectory()) {
    // Relative links in a fixture only work with a trailing slash.
    if (!pathname.endsWith("/")) return { status: 301, headers: { Location: `${pathname}/` } };
    return serveFile(path.join(filePath, "index.html"));
  }
  return serveFile(filePath);
}

async function serveFile(filePath: string): Promise<Reply> {
  const body = await readFile(filePath).catch(() => null);
  if (!body) return text(404, "Not found");
  const contentType = CONTENT_TYPES[path.extname(filePath)] ?? "application/octet-stream";
  return { status: 200, headers: { "Content-Type": contentType }, body };
}

async function listFixtures(): Promise<Reply> {
  const entries = await readdir(FIXTURES_DIR, { withFileTypes: true });
  const links = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => `<li><a href="/${entry.name}/">${entry.name}</a></li>`)
    .join("");
  const html = `<!doctype html><html lang="en"><title>Fixtures</title><h1>Fixtures</h1><ul>${links}</ul></html>`;
  return { status: 200, headers: { "Content-Type": HTML }, body: html };
}

function text(status: number, message: string): Reply {
  return { status, headers: { "Content-Type": "text/plain; charset=utf-8" }, body: message };
}
