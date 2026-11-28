"use client";

import { areaLabel } from "@/lib/shop-profile-ui";
import { useShopProfile } from "./shop-profile-provider";

/**
 * An area's name in this shop's own words, for page titles: "Bench" on a
 * computer shop's /tickets, "Parts" on its /inventory, so the title always
 * matches the rail and the tab bar. Renders the plain name until the shop's
 * profile has loaded (and outside the app shell, e.g. in tests).
 */
export function AreaName({ href, fallback }: { href: string; fallback: string }) {
  const shop = useShopProfile();
  if (!shop?.hydrated) return <>{fallback}</>;
  return <>{areaLabel(shop.profile.shopType, href, fallback)}</>;
}
