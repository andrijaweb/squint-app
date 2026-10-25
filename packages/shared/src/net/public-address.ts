import ipaddr from "ipaddr.js";

/** IPv6 global unicast addresses (RFC 4291); everything else in IPv6 is special or unassigned. */
const IPV6_GLOBAL_UNICAST = ipaddr.IPv6.parseCIDR("2000::/3");

/**
 * Whether an IP address is on the public internet, i.e. one the worker may connect to.
 * Everything ipaddr.js knows as a special range is refused: loopback, private networks,
 * link-local (cloud metadata services such as 169.254.169.254), carrier-grade NAT, multicast,
 * documentation and reserved ranges, and IPv6 forms that embed an IPv4 address (NAT64, 6to4,
 * Teredo). `process()` first turns an IPv4-mapped address such as ::ffff:127.0.0.1 into
 * 127.0.0.1, so that form cannot slip through.
 */
export function isPublicAddress(address: string): boolean {
  if (!ipaddr.isValid(address)) return false;
  const ip = ipaddr.process(address);
  if (ip.range() !== "unicast") return false;
  return ip.kind() === "ipv4" || ip.match(IPV6_GLOBAL_UNICAST);
}
