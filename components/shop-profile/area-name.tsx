"use client";

import { areaLabel } from "@/lib/shop-profile-ui";
import { useShopProfile } from "./shop-profile-provider";

/**
 * An area's name for page titles, the same word as the rail and the tab bar
 * (Repairs, Customers, POS, Stock in every shop type). Renders the plain name until the shop's
 * profile has loaded (and outside the app shell, e.g. in tests).
 */
export function AreaName({ href, fallback }: { href: string; fallback: string }) {
  const shop = useShopProfile();
  if (!shop?.hydrated) return <>{fallback}</>;
  return <>{areaLabel(shop.profile.shopType, href, fallback)}</>;
}
