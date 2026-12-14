import { createHash, randomBytes } from "node:crypto";

import { GOOGLE_START_PATH } from "./urls";

/**
 * "Continue with Google" in the desktop app.
 *
 * Google refuses sign-in inside an embedded browser, so when the app window
 * heads for /api/auth/google/start the app stops it and opens the same URL in
 * the default browser instead, adding:
 *
 *   native=<S256(verifier)>   the server seals the new session into a two-minute
 *                             hand-off bound to this challenge;
 *   app=desktop               so it comes back as repairshelper://google-auth?handoff=…
 *
 * The verifier never leaves this process. When the hand-off arrives, the app
 * window opens /api/auth/native/complete?handoff=…&verifier=… and the server
 * sets the session cookie in the app's own cookie jar. Another program that
 * grabs the repairshelper:// link gets a sealed hand-off it cannot open.
 * Server side: lib/google/native-handoff.ts, app/api/auth/native/complete.
 *
 * Pure apart from node:crypto, so it is unit tested.
 */

/** How long a started sign-in waits for its hand-off (the hand-off itself lives two minutes). */
export const PENDING_TTL_MS = 10 * 60 * 1000;

export type Pkce = { verifier: string; challenge: string };

export function createPkce(): Pkce {
  const verifier = randomBytes(32).toString("base64url"); // 43 chars, RFC 7636
  return { verifier, challenge: s256(verifier) };
}

export function s256(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

/**
 * The browser URL for a Google start link the app window tried to open.
 * Null when it is not one, or for `intent=link` (connecting Google to a
 * signed-in profile needs the app's session in the browser; web only).
 */
export function systemBrowserGoogleUrl(raw: string, appOrigin: string, challenge: string): string | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.origin !== appOrigin || url.pathname !== GOOGLE_START_PATH) return null;
  if (url.searchParams.get("intent") === "link") return null;
  url.searchParams.set("native", challenge);
  url.searchParams.set("app", "desktop");
  return url.toString();
}

/** The page that turns a hand-off into the session cookie, in the app window. */
export function completeUrl(appOrigin: string, handoff: string, verifier: string): string {
  const query = new URLSearchParams({ handoff, verifier });
  return `${appOrigin}/api/auth/native/complete?${query.toString()}`;
}

/**
 * The one sign-in in progress. Starting another replaces it (only the newest
 * browser tab can finish); taking it clears it (a hand-off is used once).
 */
export class PendingGoogleSignIn {
  private pending: { verifier: string; at: number } | null = null;

  constructor(private readonly now: () => number = Date.now) {}

  start(): Pkce {
    const pkce = createPkce();
    this.pending = { verifier: pkce.verifier, at: this.now() };
    return pkce;
  }

  take(): string | null {
    const p = this.pending;
    this.pending = null;
    if (!p || this.now() - p.at > PENDING_TTL_MS) return null;
    return p.verifier;
  }
}
