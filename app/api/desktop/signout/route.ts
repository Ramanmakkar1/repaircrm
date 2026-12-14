import { NextResponse } from "next/server";

import { withDesktop } from "@/lib/desktop/auth";
import { revokeDesktopDevice } from "@/lib/desktop/pairing";

/** POST /api/desktop/signout — the PC app disconnecting itself. Its token stops working. */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const POST = withDesktop(async (_request, auth) => {
  await revokeDesktopDevice({ shopId: auth.shopId, userId: auth.userId, role: "TECH" }, auth.deviceId);
  return NextResponse.json({ data: { ok: true } });
});
