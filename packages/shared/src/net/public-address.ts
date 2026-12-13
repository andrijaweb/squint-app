import ipaddr from "ipaddr.js";

const IPV6_GLOBAL_UNICAST = ipaddr.IPv6.parseCIDR("2000::/3");

// Refuses every special range: loopback, private networks, link-local (cloud metadata),
// multicast, reserved, and IPv6 forms that embed an IPv4 address.
export function isPublicAddress(address: string): boolean {
  if (!ipaddr.isValid(address)) return false;
  const ip = ipaddr.process(address);
  if (ip.range() !== "unicast") return false;
  return ip.kind() === "ipv4" || ip.match(IPV6_GLOBAL_UNICAST);
}
