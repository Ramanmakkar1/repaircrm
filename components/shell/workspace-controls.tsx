"use client";

import { usePathname } from "next/navigation";
import { Home, Search, Sparkles } from "lucide-react";
import { OPEN_SHOP_ASSISTANT } from "@/components/assistant/assistant-events";
import { useSearchShortcutLabel } from "@/components/search/open-search-button";
import type { UiPrefs } from "@/lib/prefs";
import { useShopProfile } from "@/components/shop-profile/shop-profile-provider";
import { BackHomeControls } from "./back-button";
import { LocationSwitcher, type SwitcherLocation } from "./location-switcher";
import { NeedsYouButton } from "./needs-you";
import { UserMenu, type CurrentUser } from "./user-menu";

/**
 * The one controls row on every signed-in screen: Back (off Home) and Search on
 * the left; Ask, Needs you and the account on the right. The shop's name lives
 * in the sidebar from `md`; on a phone it shows here on Home. Controls are 40px
 * on a desk and grow to 48px for a finger (Easy mode, touch screens).
 */
export function WorkspaceControls({ user, locations, currentLocationId, prefs, onSearch }: {
  user: CurrentUser; locations: SwitcherLocation[]; currentLocationId: string; prefs: UiPrefs; onSearch: () => void;
}) {
  const path = usePathname();
  const home = path === "/counter";
  const shopCtx = useShopProfile();
  const shopName = shopCtx?.displayShopName || "Repairs helper";
  const logoUrl = shopCtx?.displayLogoUrl;
  const shortcut = useSearchShortcutLabel();

  return (
    <nav aria-label="Workspace controls" className="flex items-center justify-between gap-2 sm:gap-3">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {!home ? <BackHomeControls path={path} /> : (
          <span className="flex min-h-12 min-w-0 items-center gap-2.5 text-body font-semibold md:hidden">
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
        {/* From md the search box sits on the left, wide, where people look for it. */}
        <button
          type="button"
          onClick={onSearch}
          aria-keyshortcuts="Control+K Meta+K"
          className="hidden h-10 min-w-0 flex-1 items-center gap-2.5 rounded-lg border border-border bg-surface px-3 text-left text-[14px] text-muted-foreground transition-colors hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 md:flex md:max-w-sm lg:max-w-md"
        >
          <Search aria-hidden className="size-[18px] shrink-0 text-faint-foreground" />
          <span className="min-w-0 flex-1 truncate">Search name, phone or #</span>
          <kbd className="hidden rounded bg-surface-hover px-1.5 py-0.5 font-sans text-caption text-faint-foreground lg:inline">{shortcut}</kbd>
        </button>
      </div>
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {locations.length > 1 ? <LocationSwitcher locations={locations} currentId={currentLocationId} /> : null}
        <button
          type="button"
          onClick={onSearch}
          aria-label="Search name, phone or #"
          aria-keyshortcuts="Control+K Meta+K"
          className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 md:hidden"
        >
          <Search aria-hidden className="size-5" />
        </button>
        {/* Ask: a quiet button, not a bar over the page. On a phone it is a tab in the bottom bar. */}
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent(OPEN_SHOP_ASSISTANT))}
          aria-haspopup="dialog"
          className="hidden h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-[14px] font-semibold text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 md:flex"
        >
          <Sparkles aria-hidden className="size-[18px] text-accent-soft-foreground" />
          Ask
        </button>
        <NeedsYouButton />
        <UserMenu user={user} density={prefs.density} theme={prefs.theme} simple={prefs.simple} />
      </div>
    </nav>
  );
}
