/**
 * May the server send a request to an address a shop typed in?
 *
 * Anyone can open a shop, and this server shares a network with other machines,
 * so a webhook or price-list link must not be a way to reach them. The name is
 * looked up and every address behind it has to be public: "hooks.example.com"
 * pointing at 192.168.1.10 is refused like 192.168.1.10 itself.
 *
 * Only in production: a developer's own webhook receiver is on localhost.
 * A name that changes between this lookup and the request could still slip
 * through; the server's own firewall is the answer to that one.
 */
export async function refuseUnlessPublic(rawUrl: string): Promise<string | null> {
  if (process.env.NODE_ENV !== "production") return null;
  const host = new URL(rawUrl).hostname.replace(/^\[|\]$/g, "");
  if (isIpLiteral(host)) return isPublicIp(host) ? null : REFUSED;
  // Imported here: instrumentation.ts is also compiled for the Edge runtime, which has no DNS.
  const { lookup } = await import("node:dns/promises");
  const found = await lookup(host, { all: true }).catch(() => []);
  if (found.length === 0) return "That address could not be found.";
  return found.every(({ address }) => isPublicIp(address)) ? null : REFUSED;
}

const REFUSED = "That address is on a private network.";

const isIpLiteral = (host: string) => host.includes(":") || /^\d+\.\d+\.\d+\.\d+$/.test(host);

/** False for loopback, private, link-local, shared, multicast and reserved ranges, in IPv4 and IPv6. */
export function isPublicIp(address: string): boolean {
  const ip = address.toLowerCase();
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(ip);
  if (mapped) return isPublicIp(mapped[1]);
  if (ip.includes(":")) {
    // Public IPv6 is 2000::/3; leave out the ranges in it that wrap an IPv4 address or are for documentation.
    return /^[23][0-9a-f]{3}:/.test(ip) && !/^2002:|^2001:0?:|^2001:db8:/.test(ip);
  }
  const [a, b, c] = ip.split(".").map(Number);
  if ([a, b, c].some((part) => !Number.isInteger(part) || part > 255)) return false;
  if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)))) return false;
  if (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) return false;
  return !(a === 203 && b === 0 && c === 113);
}
