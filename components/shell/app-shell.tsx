"use client";

import * as React from "react";
import { AssistantLauncher } from "@/components/assistant/assistant-launcher";
import { ListKeyboardNav } from "@/components/list/keyboard-nav";
import { CommandPalette } from "@/components/search/command-palette";
import type { UiPrefs } from "@/lib/prefs";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  ShopProfileProvider,
  type ServerShopContext,
} from "@/components/shop-profile/shop-profile-provider";
import type { SwitcherLocation } from "./location-switcher";
import { WorkspaceControls } from "./workspace-controls";
import type { CurrentUser } from "./user-menu";
import { InstallProvider } from "@/components/pwa/install-provider";
import { AppMotion } from "@/components/shell/app-motion";
import { OfflineBar } from "@/components/shell/offline-bar";
import { MobileNavigation } from "./mobile-navigation";
import { AppSidebar } from "./app-sidebar";
import { AttentionProvider } from "./attention-provider";
import { BackTrailRecorder } from "./back-button";
import { NavigationProgress } from "./navigation-progress";
import { usePathname } from "next/navigation";
import { cn } from "@/components/ui/cn";

/**
 * Screens drawn as a till: full-bleed, one fixed screen from `md`, the bill (or
 * "This repair") on the right. Check-in is one only in Easy mode; Full view keeps
 * its one-page form.
 */
export function isTillScreen(path: string | null, simple = true): boolean {
  return path === "/pos" || (simple && path === "/tickets/new");
}

/**
 * Easy mode's touch rules (48px targets, 16px fields) live in globals.css under
 * `[data-touch-workspace="true"]`. Dialogs, menus, selects, the search sheet
 * and the assistant are portalled to <body>, outside the shell's wrapper, so
 * the attribute is also put on <html> while the signed-in app is mounted. The
 * wrapper keeps it too, so the very first paint (before this runs) is right.
 * Full mode never sets it; leaving the app (sign out) takes it away.
 */
export function useTouchRoot(simple: boolean) {
  React.useLayoutEffect(() => {
    const root = document.documentElement;
    if (!simple) {
      delete root.dataset.touchWorkspace;
      return;
    }
    root.dataset.touchWorkspace = "true";
    return () => {
      delete root.dataset.touchWorkspace;
    };
  }, [simple]);
}

const FALLBACK_SERVER_SHOP: ServerShopContext = {
  shopId: "default",
  shopSlug: "",
  shopName: "",
  shopPhone: "",
  shopEmail: "",
  shopAddress: "",
  shopTaxRate: "",
  shopTaxRateBps: 0,
  hasLogo: false,
  logoUrl: null,
  isDemoShop: false,
  hasExistingSetup: true,
};

export function AppShell({
  user,
  serverShop = FALLBACK_SERVER_SHOP,
  locations,
  currentLocationId,
  prefs,
  assistant,
  children,
}: {
  user: CurrentUser;
  /** Read-only server shop metadata used for safe demo isolation & topbar defaults. */
  serverShop?: ServerShopContext;
  /** Active branches, for the shop switcher. */
  locations: SwitcherLocation[];
  currentLocationId: string;
  /** Per-device display preferences, read from the cookie on the server. */
  prefs: UiPrefs;
  assistant: { enabled: boolean; cloud: boolean };
  children: React.ReactNode;
}) {
  // The shell owns palette state so both the Search button and the global ⌘K
  // handler inside CommandPalette drive the same dialog.
  const [searchOpen, setSearchOpen] = React.useState(false);
  useTouchRoot(prefs.simple);
  // The register is a full-bleed screen of its own (products, bill, Pay): no
  // page gutter, no page scroll. Only its lists scroll.
  const path = usePathname();
  const till = isTillScreen(path, prefs.simple);

  return (
    <InstallProvider><TooltipProvider delayDuration={400}><AttentionProvider>
      <ShopProfileProvider serverShop={serverShop} userRole={user.role} userEmail={user.email}>
        {/*
          `data-density` is set here, once, and every rule that reacts to it lives
          in globals.css. A screen never asks what density it is in — it just
          inherits smaller row padding and shorter controls, the same way it
          inherits a colour.
        */}
        <div
          data-app-shell=""
          data-density={prefs.density}
          data-touch-workspace={prefs.simple ? "true" : undefined}
          className="flex h-dvh w-full flex-col overflow-hidden bg-background"
        >
          <div className="flex min-h-0 flex-1 overflow-hidden">
            {/* One navigation in both modes: a labelled rail on an iPad in portrait, the sidebar from lg; the bottom tab bar on a phone. */}
            <AppSidebar role={user.role} collapsed={prefs.railCollapsed} userName={user.name} locations={locations} currentLocationId={currentLocationId} />
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              {/*
                A till is full-bleed from md with its own padding (POS p-5, check-in px-6), so the
                bar takes the same edge there and the search and avatar line up with the till below.
                `!`: the gutter rule in globals.css is unlayered, so only an important utility outranks it.
              */}
              <div
                data-app-bar=""
                // On a phone, Home's bar is the top of its blue band (app/(app)/counter/page.tsx).
                data-brand-band={path === "/counter" ? "" : undefined}
                className={cn(
                  "rf-gutter shrink-0 border-b border-border bg-surface pb-1 pt-[max(.25rem,env(safe-area-inset-top),var(--safe-area-inset-top,0px))] md:pb-2 md:pt-[max(.5rem,env(safe-area-inset-top))] print:hidden",
                  path === "/counter" && "max-md:border-transparent",
                  till && (path === "/pos" ? "md:[--gutter:1.25rem]!" : "md:[--gutter:1.5rem]!"),
                )}
              >
                <WorkspaceControls user={user} locations={locations} currentLocationId={currentLocationId} prefs={prefs} onSearch={() => setSearchOpen(true)} />
              </div>
              <OfflineBar />
              <AppMotion />
              {/* Bottom padding (--rf-dock-space, globals.css) leaves room under the last row and a page's Save button. */}
              <main
                data-till={till ? "true" : undefined}
                className={cn(
                  "min-h-0 flex-1 overscroll-y-contain",
                  till ? "overflow-y-auto md:overflow-hidden" : "rf-main overflow-y-auto pt-3.5 sm:pt-4",
                )}
              >
                <div className={cn("w-full", till ? "md:h-full" : "rf-gutter mx-auto max-w-[1440px]")}>
                  {children}
                </div>
              </main>
              <MobileNavigation role={user.role} simple={prefs.simple} />
            </div>
          </div>
          {/*
            Kept inside the shell wrapper rather than directly under <body>:
            when a modal/sheet opens on load (e.g. a shared `/tickets?open=`
            link), Radix's `aria-hidden` hides direct children of <body>. If
            this Suspense boundary sat directly under <body>, `data-aria-hidden`
            could be stamped onto NavigationProgress before the boundary
            finished hydrating, causing a React hydration mismatch.
          */}
          <React.Suspense fallback={null}>
            <BackTrailRecorder />
            <NavigationProgress />
          </React.Suspense>
        </div>
        <AssistantLauncher
          enabled={assistant.enabled}
          cloud={assistant.cloud}
          owner={user.role === "OWNER"}
          name={user.name}
          showMoney={user.role !== "TECH"}
          simple={prefs.simple}
        />
        <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} role={user.role} />
        {/* j/k down a list, Enter to open. Renders nothing; finds its rows by
            the attribute RowLink emits, so no list has to opt in. */}
        <ListKeyboardNav />
      </ShopProfileProvider>
    </AttentionProvider></TooltipProvider></InstallProvider>
  );
}
