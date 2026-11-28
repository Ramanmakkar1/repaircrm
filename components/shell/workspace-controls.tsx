"use client";

import { usePathname } from "next/navigation";
import { Home, Search } from "lucide-react";
import type { UiPrefs } from "@/lib/prefs";
import { useShopProfile } from "@/components/shop-profile/shop-profile-provider";
import { BackHomeControls } from "./back-button";
import { LocationSwitcher, type SwitcherLocation } from "./location-switcher";
import { NeedsYouButton } from "./needs-you";
import { UserMenu, type CurrentUser } from "./user-menu";

/**
 * The one controls row on every signed-in screen (no website masthead or
 * footer): Back and Home on the left; the shop, Search, Needs you and the
 * account on the right. Every control is 48px and says what it does.
 */
export function WorkspaceControls({ user, locations, currentLocationId, prefs, onSearch }: {
  user: CurrentUser; locations: SwitcherLocation[]; currentLocationId: string; prefs: UiPrefs; onSearch: () => void;
}) {
  const path = usePathname();
  const home = path === "/counter";
  const shopCtx = useShopProfile();
  const shopName = shopCtx?.displayShopName || "Repairs helper";
  const logoUrl = shopCtx?.displayLogoUrl;

  return (
    <nav aria-label="Workspace controls" className="flex items-center justify-between gap-2 sm:gap-3">
      <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
        {!home ? <BackHomeControls path={path} /> : (
          <span className="flex min-h-12 min-w-0 items-center gap-2.5 text-[15px] font-semibold">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoUrl}
                alt=""
                className="size-8 shrink-0 rounded-md border border-border bg-surface object-contain p-0.5"
              />
            ) : (
              <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface-hover text-foreground">
                <Home className="size-4" aria-hidden />
              </span>
            )}
            <span className="hidden truncate min-[360px]:inline" data-shop-name="true">
              {shopName}
            </span>
          </span>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {locations.length > 1 ? <LocationSwitcher locations={locations} currentId={currentLocationId} /> : null}
        <button
          type="button"
          onClick={onSearch}
          aria-keyshortcuts="Control+K Meta+K"
          className="flex min-h-12 min-w-12 shrink-0 items-center justify-center gap-2 rounded-md border border-border-strong bg-surface px-3 text-[15px] font-semibold text-foreground shadow-xs transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 sm:px-4 lg:w-64 lg:justify-start lg:font-normal lg:text-muted-foreground"
        >
          <Search aria-hidden className="size-5 shrink-0 text-foreground" />
          <span className="sr-only sm:not-sr-only lg:hidden">Search</span>
          <span className="hidden truncate lg:inline">Search name, phone or #</span>
        </button>
        <NeedsYouButton />
        <UserMenu user={user} density={prefs.density} theme={prefs.theme} simple={prefs.simple} />
      </div>
    </nav>
  );
}
