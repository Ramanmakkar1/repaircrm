import "server-only";

import { db } from "@/lib/db";
import { newRecordLocationId } from "@/lib/location";
import { formatInZone } from "@/lib/shop-time";
import type { OpenDrawer } from "./drawer-types";

/**
 * The open cash-drawer session for the branch this person is standing in,
 * resolved the same way openDrawerAction resolves it, so the till on screen is
 * the till that was opened here. Null when the drawer is closed.
 *
 * Read by the app layout (the drawer light in the top bar) and the register.
 */
export async function loadOpenDrawer(shopId: string, userId: string, timeZone?: string | null): Promise<OpenDrawer | null> {
  const locationId = await newRecordLocationId(shopId, userId);
  const [drawer, zone] = await Promise.all([
    db.cashDrawerSession.findFirst({
      where: { shopId, locationId, closedAt: null },
      orderBy: { openedAt: "desc" },
      select: { id: true, openedAt: true, openingCents: true, openedBy: { select: { name: true } } },
    }),
    timeZone === undefined
      ? db.shop.findUnique({ where: { id: shopId }, select: { timezone: true } }).then((shop) => shop?.timezone ?? "UTC")
      : Promise.resolve(timeZone ?? "UTC"),
  ]);
  if (!drawer) return null;
  return {
    id: drawer.id,
    // Formatted here rather than in the chip: see OpenDrawer.
    openedAtLabel: formatInZone(drawer.openedAt, "h:mm a", zone),
    openedByName: drawer.openedBy.name,
    openingCents: drawer.openingCents,
  };
}
