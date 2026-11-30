"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus, ScanBarcode, Search, Sparkles } from "lucide-react";
import { OPEN_SHOP_ASSISTANT } from "@/components/assistant/assistant-events";
import { DrawerChip } from "@/components/pos/drawer-chip";
import type { OpenDrawer } from "@/components/pos/drawer-types";
import { useSearchShortcutLabel } from "@/components/search/open-search-button";
import { cn } from "@/components/ui/cn";
import type { UiPrefs } from "@/lib/prefs";
import { useShopProfile } from "@/components/shop-profile/shop-profile-provider";
import { BackHomeControls } from "./back-button";
import { LocationSwitcher, type SwitcherLocation } from "./location-switcher";
import { NeedsYouButton } from "./needs-you";
import { tillRail } from "./rail-items";
import { UserMenu, type CurrentUser } from "./user-menu";

/**
 * The till's top bar, the same on every signed-in screen:
 *
 *   shop name (or Back, deeper in) · the drawer light · one box that finds
 *   anything (an item, a customer, a phone number, a repair #) · New repair ·
 *   Ask · the bell · who is signed in.
 *
 * New repair is here, on every screen, because a customer walking in with a
 * broken phone is the one job that can start from anywhere. The drawer light
 * says at a glance whether the till is open and opens or closes it.
 */
export function WorkspaceControls({ user, locations, currentLocationId, prefs, drawer, onSearch }: {
  user: CurrentUser;
  locations: SwitcherLocation[];
  currentLocationId: string;
  prefs: UiPrefs;
  /** The open drawer (null when closed); undefined for anyone who doesn't handle the till. */
  drawer?: OpenDrawer | null;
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

  return (
    <nav aria-label="Workspace controls" className="flex min-h-12 items-center gap-2 sm:gap-3">
      <div className="flex min-w-0 shrink items-center gap-2">
        {root ? (
          <span className="flex min-h-10 min-w-0 items-center text-body font-extrabold tracking-tight" data-shop-name="true">
            <span className="truncate">{shopName}</span>
          </span>
        ) : (
          <BackHomeControls path={path} />
        )}
      </div>

      {drawer !== undefined ? (
        <div className="hidden shrink-0 sm:block">
          <DrawerChip drawer={drawer} isOwner={user.role === "OWNER"} compact />
        </div>
      ) : null}

      {/* One box finds anything: a product, a customer, a phone number, a repair. A scan gun works anywhere. */}
      <button
        type="button"
        onClick={onSearch}
        aria-keyshortcuts="Control+K Meta+K"
        className="mx-auto hidden h-11 min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-border bg-surface-hover px-3.5 text-left text-[14.5px] font-semibold text-muted-foreground transition-colors hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 xl:flex xl:max-w-xl"
      >
        <ScanBarcode aria-hidden className="size-5 shrink-0 text-faint-foreground" />
        <span className="min-w-0 flex-1 truncate">
          Search name, phone or #
        </span>
        <kbd className="hidden rounded bg-surface px-1.5 py-0.5 font-sans text-caption text-faint-foreground xl:inline">{shortcut}</kbd>
      </button>

      <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
        {locations.length > 1 ? <LocationSwitcher locations={locations} currentId={currentLocationId} /> : null}
        <button
          type="button"
          onClick={onSearch}
          aria-label="Search name, phone or #"
          aria-keyshortcuts="Control+K Meta+K"
          className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 xl:hidden"
        >
          <Search aria-hidden className="size-5" />
        </button>
        <Link
          href="/tickets/new"
          aria-current={checkingIn ? "page" : undefined}
          data-touch-control
          className={cn(
            "inline-flex h-11 shrink-0 items-center gap-2 rounded-xl px-3 text-[15px] font-extrabold transition-colors sm:px-4",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
            checkingIn ? "bg-accent text-accent-foreground" : "bg-foreground text-background hover:opacity-90",
          )}
        >
          <Plus aria-hidden className="size-5" strokeWidth={2.5} />
          <span className="hidden sm:inline">New repair</span>
          <span className="sr-only sm:hidden">New repair</span>
        </Link>
        {/* Ask: a quiet button, not a bar over the page. On a phone it is a tab in the bottom bar. */}
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent(OPEN_SHOP_ASSISTANT))}
          aria-haspopup="dialog"
          title="Ask"
          className="hidden h-11 shrink-0 items-center gap-2 rounded-xl px-3 text-[14px] font-semibold text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 lg:flex"
        >
          <Sparkles aria-hidden className="size-[18px] text-accent-soft-foreground" />
          <span className="hidden xl:inline">Ask</span>
        </button>
        <NeedsYouButton />
        <UserMenu user={user} density={prefs.density} theme={prefs.theme} simple={prefs.simple} />
      </div>
    </nav>
  );
}
