import { NextResponse } from "next/server";

import { withDesktop } from "@/lib/desktop/auth";
import { db } from "@/lib/db";

/** GET /api/desktop/me — who this PC is signed in as, and for which shop. */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = withDesktop(async (_request, auth) => {
  const [shop, device] = await Promise.all([
    db.shop.findUnique({ where: { id: auth.shopId }, select: { name: true } }),
    db.desktopDevice.findFirst({ where: { id: auth.deviceId, shopId: auth.shopId }, select: { name: true } }),
  ]);
  return NextResponse.json({
    data: {
      user: { name: auth.name, role: auth.role },
      shop: { name: shop?.name ?? "" },
      device: { id: auth.deviceId, name: device?.name ?? "" },
    },
  });
});
