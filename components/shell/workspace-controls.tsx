"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus, Search, Sparkles } from "lucide-react";
import { OPEN_SHOP_ASSISTANT } from "@/components/assistant/assistant-events";
import { useSearchShortcutLabel } from "@/components/search/open-search-button";
import { cn } from "@/components/ui/cn";
import type { UiPrefs } from "@/lib/prefs";
import { useShopProfile } from "@/components/shop-profile/shop-profile-provider";
import { BackHomeControls, useBackHref } from "./back-button";
import { LocationSwitcher, type SwitcherLocation } from "./location-switcher";
import { NeedsYouButton } from "./needs-you";
import { tillRail } from "./rail-items";
import { UserMenu, type CurrentUser } from "./user-menu";

/**
 * The till's top bar, the same on every signed-in screen:
 *
 *   shop name and branch (or Back, deeper in) · one box that finds anything (an item, a
 *   customer, a phone number, a repair #) · the branch · New repair · Ask ·
 *   the bell · who is signed in.
 *
 * New repair is in the bar on every screen but Home (which has its own big
 * New repair), because a customer walking in with a broken phone is the one
 * job that can start from anywhere. It is an outline button: the one solid
 * (primary) button on a screen belongs to that screen's own main job (Pay on
 * the till, Save on a form), so there is never more than one.
 * Everything else is quiet (no outlines), so the bar reads as one line rather
 * than a row of boxes. Cash drawers live in More, not up here.
 */
export function WorkspaceControls({ user, locations, currentLocationId, prefs, onSearch }: {
  user: CurrentUser;
  locations: SwitcherLocation[];
  currentLocationId: string;
  prefs: UiPrefs;
  onSearch: () => void;
}) {
  const path = usePathname();
  const shopCtx = useShopProfile();
  const shopName = shopCtx?.displayShopName || "Repairs helper";
  const shortcut = useSearchShortcutLabel();
  const { items, settings } = tillRail(user.role, shopCtx?.profile.shopType ?? "phone_tablet", shopCtx?.profile.enabledModules);
  // A rail place is a top level: it shows the shop's name. Anything deeper gets Back.
  const root = path === "/counter" || [...items, settings].some((item) => item.href.split("?")[0] === path);
  const checkingIn = path === "/tickets/new";
  // When Back would only go Home, BackHomeControls draws nothing from md (the sidebar has Home).
  const backHref = useBackHref(path);
  const backIsHome = !root && backHref.split(/[?#]/)[0] === "/counter";

  return (
    <nav aria-label="Workspace controls" className="flex min-h-10 items-center gap-2 sm:gap-3">
      {/* An empty slot (the shop's name is in the sidebar at xl; Home is in it from md) is hidden so it takes no gap. */}
      <div className={cn("flex min-w-0 shrink items-center gap-2", root && "xl:hidden", backIsHome && "md:hidden")}>
        {root ? (
          <>
            {/* A phone: the shop's name, with the branch under it; with two or more branches it opens the choice. */}
            {locations.length > 1 ? (
              <span className="flex min-w-0 md:hidden">
                <LocationSwitcher locations={locations} currentId={currentLocationId} tone="title" title={shopName} />
              </span>
            ) : null}
            <span
              className={cn("flex min-h-10 min-w-0 items-center text-base font-bold tracking-tight xl:hidden", locations.length > 1 && "max-md:hidden")}
              data-shop-name="true"
              title={shopName}
            >
              <span className="truncate">{shopName}</span>
            </span>
          </>
        ) : (
          <BackHomeControls path={path} />
        )}
      </div>

      {/* One box finds anything: a product, a customer, a phone number, a repair. A scan gun works anywhere. */}
      <button
        type="button"
        onClick={onSearch}
        aria-keyshortcuts="Control+K Meta+K"
        className="hidden h-10 min-w-0 flex-1 items-center gap-2.5 rounded-lg border border-transparent bg-surface-hover px-3 text-left text-sm font-medium text-muted-foreground transition-colors hover:border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 xl:flex xl:max-w-md"
      >
        <Search aria-hidden className="size-4.5 shrink-0 text-faint-foreground" />
        <span className="min-w-0 flex-1 truncate">
          Search name, phone or #
        </span>
        <kbd className="hidden rounded bg-surface px-1.5 py-0.5 font-sans text-caption text-faint-foreground xl:inline">{shortcut}</kbd>
      </button>

      <div className="ml-auto flex shrink-0 items-center sm:gap-1.5">
        {locations.length > 1 ? <div className="max-md:hidden xl:hidden"><LocationSwitcher locations={locations} currentId={currentLocationId} /></div> : null}
        <button
          type="button"
          onClick={onSearch}
          aria-label="Search name, phone or #"
          aria-keyshortcuts="Control+K Meta+K"
          className="flex size-10 pointer-coarse:size-12 shrink-0 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 xl:hidden"
        >
          <Search aria-hidden className="size-[22px] sm:size-5" />
        </button>
        {path === "/counter" ? null : <Link
          href="/tickets/new"
          aria-current={checkingIn ? "page" : undefined}
          data-touch-control
          // Always the same outline, on check-in too (a button that changes colour
          // when tapped reads as a different button).
          className={cn(
            "inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-hover pointer-coarse:min-w-12",
            // A plain plus on a phone; a labelled outline button once there is room for its words.
            "sm:ml-1 sm:border sm:border-border-strong sm:bg-surface sm:px-3.5",
            "sm:aria-[current=page]:border-foreground",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          )}
        >
          <Plus aria-hidden className="size-[22px] sm:size-4" />
          <span className="hidden sm:inline">New repair</span>
          <span className="sr-only sm:hidden">New repair</span>
        </Link>}
        {/* Ask: a quiet button, not a bar over the page. On a phone it is a tab in the bottom bar. */}
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent(OPEN_SHOP_ASSISTANT))}
          aria-haspopup="dialog"
          title="Ask"
          className="hidden h-10 shrink-0 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 pointer-coarse:min-w-12 lg:flex"
        >
          <Sparkles aria-hidden className="size-4.5 text-accent-soft-foreground" />
          <span className="hidden xl:inline">Ask</span>
        </button>
        <NeedsYouButton />
        <UserMenu user={user} density={prefs.density} theme={prefs.theme} simple={prefs.simple} />
      </div>
    </nav>
  );
}
