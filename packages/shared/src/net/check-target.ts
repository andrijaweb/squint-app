import { lookup } from "node:dns/promises";
import { isPublicAddress } from "./public-address";

/**
 * The only ports the worker's browser may connect to. Real sites use 80 and 443; any other
 * port on the server's own public address could be the Coolify panel or a port published by
 * another application, and traffic from a container to its own server never passes the
 * cloud firewall.
 */
export const ALLOWED_PORTS: readonly number[] = [80, 443];

export type BlockReason = "port" | "private-address";

export type TargetCheck =
  | { allowed: true; /** The checked address to connect to. */ address: string }
  | {
      allowed: false;
      reason: BlockReason | "not-found";
      /** The refused address. */ address?: string;
    };

/** Resolves a hostname to all its addresses (an IP address resolves to itself). */
export type Resolver = (hostname: string) => Promise<string[]>;

/** The system resolver, the same one the browser would use (hosts file, Docker's DNS). */
const systemResolver: Resolver = async (hostname) =>
  (await lookup(hostname, { all: true, verbatim: true })).map((entry) => entry.address);

const NOT_FOUND_CODES = new Set(["ENOTFOUND", "ENODATA"]);

/**
 * Decides whether the worker may connect to `hostname:port`. Every address the name resolves
 * to must be public, so a name that points to both a public and an internal address is
 * refused. The caller connects to the returned address, not to the name again, so DNS cannot
 * answer differently in between (DNS rebinding).
 */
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

/** Host and port a URL connects to; a missing port is the scheme's default. */
export function urlTarget(url: string | URL): { hostname: string; port: number } {
  const parsed = new URL(url);
  const port = parsed.port ? Number(parsed.port) : parsed.protocol === "https:" ? 443 : 80;
  // IPv6 hosts are written in brackets in URLs ([::1]); the resolver wants the bare address.
  return { hostname: parsed.hostname.replace(/^\[(.*)\]$/, "$1"), port };
}

/** `checkTarget` for a full http(s) URL. */
export function checkUrl(url: string, resolve?: Resolver): Promise<TargetCheck> {
  const { hostname, port } = urlTarget(url);
  return checkTarget(hostname, port, resolve);
}
