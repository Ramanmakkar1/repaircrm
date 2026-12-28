/**
 * Fetching a price list from a URL the owner typed.
 *
 * The server fetches it, so the URL must not be a way into the server's own
 * network: only https, only a public host name (no localhost, no private or
 * link-local IP literals), no credentials in the URL, a size cap and a timeout.
 */

import { refuseUnlessPublic } from "@/lib/public-address";

import { SupplierError } from "./types";

/** Big enough for a 60,000-line price list; small enough to hold in memory. */
export const FEED_MAX_BYTES = 25 * 1024 * 1024;
const TIMEOUT_MS = 30_000;

function privateIpv4(host: string): boolean {
  const parts = host.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  const [a, b] = parts;
  return (
    a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224
  );
}

/** Null when the URL is fine; otherwise why not, in words. */
export function feedUrlProblem(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return "That is not a web address.";
  }
  if (url.protocol !== "https:") return "Use an https:// link.";
  if (url.username || url.password) return "Remove the user name and password from the link.";
  const host = url.hostname.toLowerCase();
  if (host.startsWith("[") || host.includes(":")) return "Use the supplier's host name, not an IP address.";
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || !host.includes(".")) {
    return "That link points inside a private network.";
  }
  if (privateIpv4(host)) return "That link points inside a private network.";
  return null;
}

/** Downloads the feed as text, refusing redirects to somewhere it would not accept. */
export async function fetchFeedText(fetcher: typeof fetch, rawUrl: string): Promise<string> {
  let target = rawUrl.trim();
  for (let hop = 0; hop < 4; hop++) {
    const problem = feedUrlProblem(target) ?? (await refuseUnlessPublic(target));
    if (problem) throw new SupplierError(problem, "input");
    let response: Response;
    try {
      response = await fetcher(target, {
        redirect: "manual",
        headers: { Accept: "text/csv, text/plain, */*" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new SupplierError("The price list link did not answer.", "unavailable");
    }
    if (response.status >= 300 && response.status < 400 && response.headers.get("location")) {
      target = new URL(response.headers.get("location") as string, target).toString();
      continue;
    }
    if (response.status === 401 || response.status === 403) {
      throw new SupplierError("The price list link refused access. Check the link with your supplier.", "auth");
    }
    if (!response.ok) throw new SupplierError(`The price list link answered ${response.status}.`, "unavailable");
    const declared = Number(response.headers.get("content-length") ?? 0);
    if (declared > FEED_MAX_BYTES) throw new SupplierError("That price list is too big (over 25 MB).", "input");
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength > FEED_MAX_BYTES) throw new SupplierError("That price list is too big (over 25 MB).", "input");
    const text = new TextDecoder().decode(buffer);
    if (/^\s*<(!doctype|html)/i.test(text)) {
      throw new SupplierError("That link opens a web page, not a price list. Ask the supplier for the CSV link.", "input");
    }
    return text;
  }
  throw new SupplierError("The price list link redirected too many times.", "unavailable");
}
