import { NextResponse } from "next/server";

import { getSession } from "@/lib/auth";
import { desktopError } from "@/lib/desktop/auth";
import { createPairCode } from "@/lib/desktop/pairing";
import { rateLimit } from "@/lib/rate-limit";

/**
 * POST /api/desktop/pair-code {} — "Connect with my sign-in" in the desktop app.
 *
 * The desktop app shows the web app in its own window, so the person is
 * usually signed in there already. Instead of making them fetch a code from
 * Settings → PC app and type it back, the app asks for one with that window's
 * session cookie and redeems it straight away through POST /api/desktop/pair.
 * Same code, same rules (lib/desktop/pairing.ts): one use, ten minutes, the
 * shop and person come from the session and nothing else.
 *
 * JSON only, like /api/auth/native/browser-pass: a cross-site form cannot send
 * it, and a cross-site fetch with a JSON body needs a CORS preflight this
 * route never grants. The session cookie is SameSite=Lax as well.
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request): Promise<NextResponse> {
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return desktopError(415, "invalid_request", "Send JSON.");
  }
  const session = await getSession();
  if (!session) return desktopError(401, "unauthorized", "Sign in to Repairs helper first.");
  if (!rateLimit(`desktop-pair-code:${session.userId}`, 10, 15 * 60 * 1000).allowed) {
    return desktopError(429, "rate_limited", "Too many tries. Wait 15 minutes.");
  }

  const result = await createPairCode({ shopId: session.shopId, userId: session.userId });
  if (!result.ok) return desktopError(409, "pair_code_refused", result.error);
  return NextResponse.json(
    { data: { code: result.code, expiresAt: result.expiresAt.toISOString() } },
    { headers: { "Cache-Control": "no-store" } },
  );
}
