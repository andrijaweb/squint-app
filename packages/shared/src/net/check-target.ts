import { lookup } from "node:dns/promises";
import { isPublicAddress } from "./public-address";

// Real sites use 80 and 443. Other ports on our own server could expose internal services.
export const ALLOWED_PORTS: readonly number[] = [80, 443];

export type BlockReason = "port" | "private-address";

export type TargetCheck =
  | { allowed: true; address: string }
  | {
      allowed: false;
      reason: BlockReason | "not-found";
      address?: string;
    };

export type Resolver = (hostname: string) => Promise<string[]>;

// The same resolver the browser uses.
const systemResolver: Resolver = async (hostname) =>
  (await lookup(hostname, { all: true, verbatim: true })).map((entry) => entry.address);

const NOT_FOUND_CODES = new Set(["ENOTFOUND", "ENODATA"]);

// Every address the name resolves to must be public. The caller connects to the returned
// address, so DNS cannot answer differently in between (DNS rebinding).
export async function checkTarget(
  hostname: string,
  port: number,
  resolve: Resolver = systemResolver,
): Promise<TargetCheck> {
  if (!ALLOWED_PORTS.includes(port)) return { allowed: false, reason: "port" };

  let addresses: string[];
  try {
    addresses = await resolve(hostname);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code && NOT_FOUND_CODES.has(code)) return { allowed: false, reason: "not-found" };
    throw error;
  }

  const [first] = addresses;
  if (first === undefined) return { allowed: false, reason: "not-found" };
  const refused = addresses.find((address) => !isPublicAddress(address));
  if (refused !== undefined) return { allowed: false, reason: "private-address", address: refused };
  return { allowed: true, address: first };
}

export function urlTarget(url: string | URL): { hostname: string; port: number } {
  const parsed = new URL(url);
  const port = parsed.port ? Number(parsed.port) : parsed.protocol === "https:" ? 443 : 80;
  // Strip the brackets of IPv6 hosts ([::1]).
  return { hostname: parsed.hostname.replace(/^\[(.*)\]$/, "$1"), port };
}

export function checkUrl(url: string, resolve?: Resolver): Promise<TargetCheck> {
  const { hostname, port } = urlTarget(url);
  return checkTarget(hostname, port, resolve);
}
