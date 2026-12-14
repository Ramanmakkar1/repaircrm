import { DESKTOP_URL_SCHEME, NATIVE_LINK_PATHS } from "../../../lib/native-app";
import type { PrintKind } from "../shared/settings";

/**
 * Every decision the app makes about a URL, in one pure module (no Electron),
 * so the allow-lists are unit tested rather than reviewed:
 *
 *   - what may load inside the app window, and what goes to the real browser;
 *   - what a `repairshelper://` link may do;
 *   - which repair a page is about, and what kind of printout it is.
 */

export const PROTOCOL = DESKTOP_URL_SCHEME;

/**
 * Pages of other sites that may open INSIDE the app window, because the web
 * app sends the person there and expects them back in the same session:
 * Stripe's hosted checkout, billing portal and Connect onboarding. Everything
 * else off-site opens in the default browser.
 */
export const IN_APP_THIRD_PARTY_HOSTS: readonly string[] = ["checkout.stripe.com", "billing.stripe.com", "connect.stripe.com"];

/** The Google sign-in start, which must run in the system browser (Google blocks embedded browsers). */
export const GOOGLE_START_PATH = "/api/auth/google/start";

function parse(raw: string): URL | null {
  try {
    return new URL(raw);
  } catch {
    return null;
  }
}

/** Same origin as the shop's Repairs helper (scheme, host and port). */
export function isAppUrl(raw: string, appOrigin: string): boolean {
  const url = parse(raw);
  return url !== null && url.origin === appOrigin;
}

export type NavigationDecision = "allow" | "google-sign-in" | "external" | "block";

/**
 * What to do when the app window's main frame is about to go to `raw`.
 *   allow           stay in the app (the shop's site, or Stripe's pages above)
 *   google-sign-in  run "Continue with Google" in the system browser instead
 *   external        open in the default browser, keep the app where it is
 *   block           drop it (javascript:, file:, data:, custom schemes, …)
 */
export function decideNavigation(raw: string, appOrigin: string): NavigationDecision {
  const url = parse(raw);
  if (!url) return "block";
  if (url.origin === appOrigin) return url.pathname === GOOGLE_START_PATH ? "google-sign-in" : "allow";
  if (url.protocol === "https:" && IN_APP_THIRD_PARTY_HOSTS.includes(url.hostname)) return "allow";
  return isSafeExternalUrl(raw) ? "external" : "block";
}

/** Schemes the app hands to the OS: web pages, e-mail and phone links. Never file:, javascript: or app schemes. */
export function isSafeExternalUrl(raw: string): boolean {
  const url = parse(raw);
  if (!url) return false;
  if (url.protocol === "https:" || url.protocol === "http:") return Boolean(url.hostname) && !url.username && !url.password;
  return url.protocol === "mailto:" || url.protocol === "tel:";
}

/**
 * A same-site path safe to load: starts with one "/", no backslashes, no
 * control characters, no "..", not an API route, at most 2 KB. Mirrors the
 * server's safeNextPath plus the extra rules a deep link needs.
 */
export function safeAppPath(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 2048) return null;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\") || /[\u0000-\u001f\u007f]/.test(raw)) return null;
  const path = raw.split(/[?#]/, 1)[0];
  if (path.split("/").some((part) => part === ".." || part === ".")) return null;
  if (path === "/api" || path.startsWith("/api/")) return null;
  return raw;
}

/** The staff screens a deep link may open (the phone apps' list, lib/native-app.ts). */
export function isDeepLinkPath(path: string): boolean {
  const pathname = path.split(/[?#]/, 1)[0];
  return NATIVE_LINK_PATHS.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/** Database ids in URLs: cuid-style letters, digits, "_" and "-". */
export function validRecordId(v: unknown): v is string {
  return typeof v === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(v);
}

/** The repair a page belongs to: /tickets/<id> and anything below it. Not /tickets/new. */
export function ticketIdFromUrl(raw: string, appOrigin: string): string | null {
  const url = parse(raw);
  if (!url || url.origin !== appOrigin) return null;
  const match = /^\/tickets\/([^/]+)(?:\/|$)/.exec(url.pathname);
  if (!match || match[1] === "new") return null;
  return validRecordId(match[1]) ? match[1] : null;
}

/**
 * What a page prints as, so it goes to the right printer:
 *   /print/receipts/…           receipt (80 mm slip)
 *   /print/labels/…, /inventory/<id>/label   label
 *   /print/tickets/…            repair ticket
 *   any other /print/… page     document (invoice, estimate, statement, report…)
 * Null for ordinary app pages (they print as documents, through the dialog).
 */
export function printKindForPath(pathname: string): PrintKind | null {
  if (pathname.startsWith("/print/receipts/")) return "receipt";
  if (pathname.startsWith("/print/labels/") || /^\/inventory\/[^/]+\/label\/?$/.test(pathname)) return "label";
  if (pathname.startsWith("/print/tickets/") || pathname === "/print/tickets") return "ticket";
  if (pathname.startsWith("/print/")) return "document";
  return null;
}

// ------------------------------------------------------------- deep links --

export type DeepLink =
  | { kind: "google-auth"; handoff: string | null; next: string }
  | { kind: "open"; path: string }
  | { kind: "diagnose"; ticketId: string | null }
  | { kind: "new-repair" }
  | { kind: "pos" };

/**
 * `repairshelper://…` links, from the browser, the Google sign-in hand-off,
 * the tray or another program:
 *
 *   repairshelper://google-auth?handoff=…&next=/counter   finish Google sign-in
 *   repairshelper://open/tickets/abc123                   open a staff screen
 *   repairshelper://diagnose?ticket=abc123                diagnose a phone for that repair
 *   repairshelper://new-repair, repairshelper://pos
 *
 * Any web page can fire these, so none of them DOES anything beyond showing a
 * screen; the Google hand-off is useless without the verifier only this app
 * holds (lib/google/native-handoff.ts).
 */
export function parseDeepLink(raw: unknown): DeepLink | null {
  if (typeof raw !== "string" || raw.length > 8192) return null;
  const url = parse(raw);
  if (!url || url.protocol !== `${PROTOCOL}:`) return null;
  const host = url.hostname.toLowerCase();

  switch (host) {
    case "google-auth": {
      const handoff = url.searchParams.get("handoff");
      const next = safeAppPath(url.searchParams.get("next") ?? "/") ?? "/";
      return { kind: "google-auth", handoff: handoff && /^[A-Za-z0-9._-]{20,6000}$/.test(handoff) ? handoff : null, next };
    }
    case "open": {
      const path = safeAppPath(`${url.pathname}${url.search}`);
      return path && isDeepLinkPath(path) ? { kind: "open", path } : null;
    }
    case "diagnose": {
      const ticket = url.searchParams.get("ticket");
      return { kind: "diagnose", ticketId: validRecordId(ticket) ? ticket : null };
    }
    case "new-repair":
      return { kind: "new-repair" };
    case "pos":
      return { kind: "pos" };
    default:
      return null;
  }
}

/** The deep link among a process's arguments (Windows passes it on the command line). */
export function deepLinkFromArgv(argv: readonly string[]): string | null {
  return argv.find((arg) => arg.toLowerCase().startsWith(`${PROTOCOL}://`)) ?? null;
}
