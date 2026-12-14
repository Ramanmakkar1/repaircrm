import { NextResponse } from "next/server";

import { bearerToken } from "@/lib/api-key";
import { db } from "@/lib/db";
import type { SessionRole } from "@/lib/session";
import { isDesktopTokenShape, sha256 } from "./token";

/**
 * Bearer-token authentication for /api/desktop (the shop-counter PC app).
 *
 *     Authorization: Bearer rhd_<40 hex>
 *
 * Mirrors app/api/v1/_lib/auth.ts — shape check first, then one indexed read
 * on the token's sha256 — with one difference that matters: a PC token acts
 * as the PERSON who paired it, not as the shop. Their account is re-read on
 * every call, so deactivating a login (or the shop's scheduled deletion, which
 * deactivates every login) switches off their PCs at once, and the role is
 * today's, not the one they had when they paired.
 *
 * WHAT THIS RETURNS IS THE TENANT BOUNDARY: shopId and userId come from the
 * DesktopDevice row and nowhere else.
 */

export type DesktopAuth = {
  shopId: string;
  userId: string;
  deviceId: string;
  role: SessionRole;
  name: string;
};

export type DesktopAuthResult = DesktopAuth | { response: NextResponse };

const UNAUTHORIZED = "This PC is not connected to a shop. Connect it again with a code from Settings → PC app.";

export function desktopError(status: number, code: string, message: string): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function authDesktop(request: Request, now: Date = new Date()): Promise<DesktopAuthResult> {
  const token = bearerToken(request.headers.get("authorization"));
  if (!token || !isDesktopTokenShape(token)) {
    return { response: desktopError(401, "unauthorized", UNAUTHORIZED) };
  }

  const device = await db.desktopDevice.findUnique({
    where: { tokenHash: sha256(token) },
    select: {
      id: true,
      shopId: true,
      userId: true,
      revokedAt: true,
      lastUsedAt: true,
      user: { select: { active: true, role: true, name: true, shopId: true } },
    },
  });
  if (!device || device.revokedAt || !device.user.active || device.user.shopId !== device.shopId) {
    return { response: desktopError(401, "unauthorized", UNAUTHORIZED) };
  }

  // "Last used" for the settings list, at most once a minute and never
  // blocking or failing the request.
  if (!device.lastUsedAt || now.getTime() - device.lastUsedAt.getTime() > 60_000) {
    void db.desktopDevice
      .updateMany({ where: { id: device.id, shopId: device.shopId }, data: { lastUsedAt: now } })
      .catch(() => undefined);
  }

  return {
    shopId: device.shopId,
    userId: device.userId,
    deviceId: device.id,
    role: device.user.role as SessionRole,
    name: device.user.name,
  };
}

export function isDesktopDenied(result: DesktopAuthResult): result is { response: NextResponse } {
  return "response" in result;
}

/**
 * The wrapper every /api/desktop handler goes through: auth first, JSON
 * errors instead of an HTML error page, and no caching.
 */
export function withDesktop<C>(
  handler: (request: Request, auth: DesktopAuth, context: C) => Promise<NextResponse>,
) {
  return async function route(request: Request, context: C): Promise<NextResponse> {
    const auth = await authDesktop(request);
    if (isDesktopDenied(auth)) return auth.response;
    let response: NextResponse;
    try {
      response = await handler(request, auth, context);
    } catch (error) {
      console.error("[api/desktop] unhandled error:", error);
      response = desktopError(500, "server_error", "Something went wrong on our end.");
    }
    response.headers.set("Cache-Control", "no-store");
    return response;
  };
}
