import { describe, expect, it } from "vitest";
import { checkTarget, checkUrl, type Resolver } from "./check-target";
import { isPublicAddress } from "./public-address";

describe("isPublicAddress", () => {
  it.each([
    "93.184.215.14",
    "8.8.8.8",
    "1.1.1.1",
    "2606:4700:4700::1111",
    "2a00:1450:4001:82a::200e",
  ])("accepts the public address %s", (address) => {
    expect(isPublicAddress(address)).toBe(true);
  });

  it.each([
    ["127.0.0.1", "loopback"],
    ["127.255.0.9", "loopback range"],
    ["0.0.0.0", "unspecified"],
    ["10.0.0.5", "private"],
    ["172.18.0.3", "private (Docker networks)"],
    ["192.168.1.1", "private"],
    ["169.254.169.254", "link-local (cloud metadata)"],
    ["100.64.0.1", "carrier-grade NAT"],
    ["224.0.0.1", "multicast"],
    ["255.255.255.255", "broadcast"],
    ["192.0.2.10", "documentation"],
    ["240.0.0.1", "reserved"],
    ["::1", "IPv6 loopback"],
    ["::", "IPv6 unspecified"],
    ["fe80::1", "IPv6 link-local"],
    ["fd00::1", "IPv6 unique local"],
    ["ff02::1", "IPv6 multicast"],
    ["::ffff:127.0.0.1", "IPv4-mapped loopback"],
    ["::ffff:10.0.0.1", "IPv4-mapped private"],
    ["::7f00:1", "IPv4-compatible (deprecated, outside 2000::/3)"],
    ["64:ff9b::a00:1", "NAT64 with an embedded IPv4 address"],
    ["2002:7f00:1::", "6to4 with an embedded IPv4 address"],
    ["2001:db8::1", "IPv6 documentation"],
    ["not-an-ip", "not an address"],
  ])("refuses %s (%s)", (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });
});

/** A resolver that answers from a table, like DNS would. */
const fakeDns =
  (table: Record<string, string[]>): Resolver =>
  (hostname) => {
    const addresses = table[hostname];
    if (addresses) return Promise.resolve(addresses);
    return Promise.reject(
      Object.assign(new Error(`getaddrinfo ENOTFOUND ${hostname}`), { code: "ENOTFOUND" }),
    );
  };

const dns = fakeDns({
  "example.com": ["93.184.215.14", "2606:2800:21f:cb07:6820:80da:af6b:8b2c"],
  "intranet.example": ["10.1.2.3"],
  "rebind.example": ["93.184.215.14", "127.0.0.1"],
  postgres: ["172.18.0.2"],
  "127.0.0.1": ["127.0.0.1"],
  "::1": ["::1"],
});

describe("checkTarget", () => {
  it("allows a public host on port 443 and returns the address to connect to", async () => {
    expect(await checkTarget("example.com", 443, dns)).toEqual({
      allowed: true,
      address: "93.184.215.14",
    });
  });

  it("refuses ports other than 80 and 443 before resolving the name", async () => {
    expect(await checkTarget("example.com", 8000, dns)).toEqual({ allowed: false, reason: "port" });
  });

  it("refuses a name that resolves to an internal address", async () => {
    expect(await checkTarget("intranet.example", 80, dns)).toEqual({
      allowed: false,
      reason: "private-address",
      address: "10.1.2.3",
    });
    expect(await checkTarget("postgres", 80, dns)).toMatchObject({ reason: "private-address" });
  });

  it("refuses a name when any of its addresses is internal", async () => {
    expect(await checkTarget("rebind.example", 443, dns)).toMatchObject({
      allowed: false,
      address: "127.0.0.1",
    });
  });

  it("reports a name that does not exist", async () => {
    expect(await checkTarget("missing.example", 443, dns)).toEqual({
      allowed: false,
      reason: "not-found",
    });
  });

  it("passes other DNS errors on", async () => {
    const failing: Resolver = () =>
      Promise.reject(Object.assign(new Error("timeout"), { code: "EAI_AGAIN" }));
    await expect(checkTarget("example.com", 443, failing)).rejects.toThrow("timeout");
  });
});

describe("checkUrl", () => {
  it("uses the default port of the scheme", async () => {
    expect(await checkUrl("https://example.com/about", dns)).toMatchObject({ allowed: true });
    expect(await checkUrl("http://example.com/", dns)).toMatchObject({ allowed: true });
    expect(await checkUrl("https://example.com:8443/", dns)).toMatchObject({ reason: "port" });
  });

  it("refuses IP addresses and internal names written in the URL", async () => {
    expect(await checkUrl("http://127.0.0.1/", dns)).toMatchObject({ reason: "private-address" });
    expect(await checkUrl("http://[::1]/", dns)).toMatchObject({ reason: "private-address" });
    // The URL parser turns other spellings of an IPv4 address into the usual one.
    expect(await checkUrl("http://2130706433/", dns)).toMatchObject({ reason: "private-address" });
    expect(await checkUrl("http://0x7f.0.0.1/", dns)).toMatchObject({ reason: "private-address" });
  });

  it("checks the real resolver too: localhost is internal", async () => {
    expect(await checkUrl("http://localhost/")).toMatchObject({ reason: "private-address" });
  });
});
