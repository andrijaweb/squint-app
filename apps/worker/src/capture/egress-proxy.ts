import {
  createServer,
  request as httpRequest,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { connect, type AddressInfo, type Socket } from "node:net";
import { checkTarget, urlTarget, type BlockReason, type TargetCheck } from "@squint/shared/net";

// Tests replace it.
export type TargetChecker = (hostname: string, port: number) => Promise<TargetCheck>;

export interface BlockedRequest {
  host: string;
  port: number;
  reason: BlockReason;
  address?: string;
}

export interface EgressProxy {
  url: string;
  blocked: BlockedRequest[];
  close(): Promise<void>;
}

// Marks the 403 answer to a refused HTTP request.
export const BLOCKED_HEADER = "x-squint-blocked";

// A small HTTP proxy that every request of the audit's browser goes through (SSRF protection).
// It resolves the host itself, refuses internal addresses and other ports than 80/443, and
// connects to the address it checked. HTTPS goes through as a tunnel and is never decrypted.
export async function startEgressProxy(check: TargetChecker = checkTarget): Promise<EgressProxy> {
  const blocked: BlockedRequest[] = [];
  const sockets = new Set<Socket>();

  // Null when the request must be refused.
  async function allow(host: string, port: number): Promise<{ address: string } | null> {
    const result = await check(host, port).catch(() => null);
    if (result?.allowed) return { address: result.address };
    if (result && result.reason !== "not-found") {
      blocked.push({ host, port, reason: result.reason, address: result.address });
      const address = result.address ? `, ${result.address}` : "";
      console.warn(`[capture] blocked a request to ${host}:${port} (${result.reason}${address})`);
    }
    return null;
  }

  async function tunnel(request: IncomingMessage, client: Socket, head: Buffer): Promise<void> {
    // A missing port means 443.
    const target = parseTarget(`https://${request.url ?? ""}`);
    if (!target) {
      client.end("HTTP/1.1 400 Bad Request\r\n\r\n");
      return;
    }
    const allowed = await allow(target.hostname, target.port);
    if (!allowed) {
      client.end("HTTP/1.1 403 Forbidden\r\n\r\n");
      return;
    }
    const upstream = connect({ host: allowed.address, port: target.port });
    let connected = false;
    upstream.once("connect", () => {
      connected = true;
      client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
      if (head.length > 0) upstream.write(head);
      upstream.pipe(client);
      client.pipe(upstream);
    });
    upstream.on("error", () => {
      if (connected) client.destroy();
      else client.end("HTTP/1.1 502 Bad Gateway\r\n\r\n");
    });
    upstream.on("close", () => client.destroy());
    client.on("error", () => upstream.destroy());
    client.on("close", () => upstream.destroy());
  }

  async function forward(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const target = request.url?.startsWith("http://") ? parseTarget(request.url) : null;
    if (!target) {
      response.writeHead(400).end();
      return;
    }
    const allowed = await allow(target.hostname, target.port);
    if (!allowed) {
      response
        .writeHead(403, { [BLOCKED_HEADER]: "1", "content-type": "text/plain" })
        .end("Squint does not load internal addresses.");
      return;
    }
    const headers = { ...request.headers };
    delete headers["proxy-connection"];
    delete headers["proxy-authorization"];
    const upstream = httpRequest({
      host: allowed.address,
      port: target.port,
      method: request.method,
      path: target.path,
      headers,
      setHost: false,
    });
    upstream.on("response", (answer) => {
      response.writeHead(answer.statusCode ?? 502, answer.statusMessage, answer.rawHeaders);
      answer.pipe(response);
    });
    upstream.on("error", () => {
      if (response.headersSent) response.destroy();
      else response.writeHead(502).end();
    });
    request.pipe(upstream);
  }

  const server = createServer((request, response) => void forward(request, response));
  server.on("connect", (request: IncomingMessage, client: Socket, head: Buffer) => {
    void tunnel(request, client, head);
  });
  // Chromium tunnels WebSockets with CONNECT; other upgrades are refused.
  server.on("upgrade", (_request: IncomingMessage, client: Socket) => client.destroy());
  server.on("connection", (socket: Socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;

  return {
    url: `http://127.0.0.1:${port}`,
    blocked,
    close: () =>
      new Promise((resolve) => {
        // Open tunnels would keep the server alive.
        for (const socket of sockets) socket.destroy();
        server.close(() => resolve());
      }),
  };
}

function parseTarget(url: string): { hostname: string; port: number; path: string } | null {
  try {
    const parsed = new URL(url);
    return { ...urlTarget(parsed), path: `${parsed.pathname}${parsed.search}` };
  } catch {
    return null;
  }
}
