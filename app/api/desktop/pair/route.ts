import { NextResponse } from "next/server";

import { clientIp } from "@/lib/audit";
import { desktopError } from "@/lib/desktop/auth";
import { redeemPairCode } from "@/lib/desktop/pairing";
import { rateLimit } from "@/lib/rate-limit";

/**
 * POST /api/desktop/pair {code, deviceName, appVersion}
 *
 * The PC app swapping a one-time pairing code (made in Settings → PC app by a
 * signed-in person) for its long-lived token. Unauthenticated by nature, so
 * it is rate-limited per address and every failure is the same answer: a
 * wrong, used, expired or revoked code are indistinguishable.
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request): Promise<NextResponse> {
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return desktopError(415, "invalid_request", "Send JSON.");
  }
  const ip = (await clientIp()) ?? "unknown";
  if (!rateLimit(`desktop-pair:${ip}`, 10, 15 * 60 * 1000).allowed) {
    return desktopError(429, "rate_limited", "Too many tries. Wait 15 minutes, then get a new code.");
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const result = await redeemPairCode({
    code: body?.code,
    deviceName: body?.deviceName,
    appVersion: body?.appVersion,
  });
  if (!result.ok) {
    return desktopError(400, "invalid_code", "That code did not work. Codes last 10 minutes and work once: get a new one in Settings → PC app.");
  }

  return NextResponse.json(
    { data: { token: result.token, device: result.device, user: result.user, shop: result.shop } },
    { headers: { "Cache-Control": "no-store" } },
  );
}
