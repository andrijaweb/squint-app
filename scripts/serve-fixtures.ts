// Tiny static server for fixture pages: http://localhost:4000/<fixture>/
// Only the fixtures folder is served, and only on localhost.

import { readdir, readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";

const PORT = 4000;
const FIXTURES_DIR = path.resolve(import.meta.dirname, "../fixtures");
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

const server = createServer((request, response) => {
  void handle(request.url ?? "/").then(({ status, headers, body }) => {
    response.writeHead(status, headers);
    response.end(body);
  });
});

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

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Serving fixtures from ${FIXTURES_DIR} at http://localhost:${PORT}/`);
});
