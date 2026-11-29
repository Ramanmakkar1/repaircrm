"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid, PanelLeftClose, PanelLeftOpen, Wrench } from "lucide-react";
import { setRailCollapsedAction } from "@/app/(app)/prefs-actions";
import { useShopProfile } from "@/components/shop-profile/shop-profile-provider";
import { cn } from "@/components/ui/cn";
import type { LucideIcon } from "@/components/ui/icons";
import { railCurrent } from "./app-rail";
import { activeCoreHref, tailoredRail, type RailItem } from "./rail-items";

/** The handful of extra places worth a row of their own; everything else is one tap away in All tools. */
const MORE_PLACES = ["/appointments", "/invoices", "/reports"] as const;

/**
 * The app's one navigation, the same in Easy mode and Full view:
 *
 *   phone (< md)       hidden: the bottom tab bar is the navigation there
 *   md to xl           an 88px rail: icon over a short name (iPad portrait and landscape,
 *                      small laptops), so the page keeps its width and nothing is a guess
 *   xl and up          a 240px sidebar: the shop, its five everyday places, a quiet
 *                      "More" group, Settings at the foot (foldable to the rail)
 *
 * No count badges on places: the one number for "waiting on you" lives on the
 * bell, and the lists themselves say what is waiting. TECH never gets a money
 * place (tailoredRail filters them).
 */
export function AppSidebar({ role, collapsed }: { role: string; collapsed: boolean }) {
  const path = usePathname();
  const shop = useShopProfile();
  const { core, more, settings } = tailoredRail(role, shop?.profile.shopType ?? "phone_tablet", shop?.profile.enabledModules);
  const extra = MORE_PLACES.map((href) => more.find((item) => item.href === href)).filter((item): item is RailItem => Boolean(item));
  const tools: RailItem = { label: "All tools", shortLabel: "More", href: "/counter/tools", icon: LayoutGrid };

  // A place's own pages light it first (/invoices lights Invoices when it has a row);
  // anything else falls back to its core place (/appointments → Repairs), then Home.
  const own = railCurrent([...core.filter((item) => item.href !== "/counter"), ...extra, tools, settings], path);
  const current = own ?? activeCoreHref(core, path);
  const wide = !collapsed;
  const shopName = shop?.displayShopName || "Repairs helper";
  const logoUrl = shop?.displayLogoUrl;

  return (
    <nav
      aria-label="Main"
      className={cn(
        "hidden w-[88px] shrink-0 flex-col overflow-y-auto border-r border-border bg-sidebar-bg pb-3 pt-[max(1rem,env(safe-area-inset-top))] md:flex print:hidden",
        wide ? "px-1.5 xl:w-60 xl:px-3" : "px-1.5",
      )}
    >
      <Link
        href="/counter"
        className={cn(
          "mb-4 flex items-center justify-center gap-2.5 rounded-lg px-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          wide && "xl:justify-start xl:px-2",
        )}
        title={shopName}
      >
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} alt="" className="size-9 shrink-0 rounded-lg border border-border bg-surface object-contain p-0.5" />
        ) : (
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
            <Wrench className="size-[18px]" aria-hidden />
          </span>
        )}
        <span className={cn("sr-only", wide && "xl:not-sr-only xl:min-w-0 xl:truncate xl:text-label xl:font-semibold xl:text-foreground")} data-sidebar-shop>
          {shopName}
        </span>
      </Link>

      <ul className="flex flex-col gap-1">
        {core.map((item) => (
          <li key={item.href}>
            <Place item={item} active={current === item.href} wide={wide} />
          </li>
        ))}
      </ul>

      {extra.length > 0 ? (
        <div className={cn("mt-5 hidden flex-col gap-1", wide && "xl:flex")}>
          <p className="px-3 pb-1 text-caption font-semibold uppercase tracking-wider text-faint-foreground">More</p>
          <ul className="flex flex-col gap-1">
            {extra.map((item) => (
              <li key={item.href}>
                <Place item={item} active={current === item.href} wide={wide} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-auto flex flex-col gap-1 pt-4">
        {/* All tools: the rail's "More" (it has no room for a list), and the sidebar's way to the rest. */}
        <Place item={tools} active={current === tools.href} wide={wide} />
        <Place item={settings} active={current === settings.href} wide={wide} />
        <CollapseToggle collapsed={collapsed} />
      </div>
    </nav>
  );
}

function Place({ item, active, wide }: { item: RailItem; active: boolean; wide: boolean }) {
  const Icon: LucideIcon = item.icon;
  const short = item.shortLabel ?? item.label;
  return (
    <Link
      href={item.href}
      data-touch-control
      aria-current={active ? "page" : undefined}
      title={item.label}
      className={cn(
        "flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-center text-caption font-medium transition-colors",
        wide && "xl:min-h-10 xl:flex-row xl:justify-start xl:gap-3 xl:rounded-lg xl:px-3 xl:py-2 xl:text-left xl:text-[14px]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active ? "bg-accent-soft font-semibold text-accent-soft-foreground" : "text-muted-foreground hover:bg-surface-hover hover:text-foreground",
      )}
    >
      <Icon className={cn("size-[22px] shrink-0", wide && "xl:size-5")} strokeWidth={active ? 2.25 : 1.9} aria-hidden />
      <span className={cn("max-w-full truncate", wide && "xl:hidden")}>{short}</span>
      {wide ? <span className="hidden min-w-0 truncate xl:inline">{item.label}</span> : null}
    </Link>
  );
}

/** Fold the sidebar to the rail (from xl, where it has names). Remembered per device. */
function CollapseToggle({ collapsed }: { collapsed: boolean }) {
  const [pending, start] = React.useTransition();
  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const label = collapsed ? "Show names" : "Hide names";
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(() => void setRailCollapsedAction(!collapsed))}
      title={label}
      className={cn(
        "mt-1 hidden min-h-10 items-center justify-center gap-3 rounded-lg px-3 text-label font-medium text-faint-foreground transition-colors hover:bg-surface-hover hover:text-foreground xl:flex",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
        !collapsed && "xl:justify-start",
      )}
    >
      <Icon aria-hidden className="size-4 shrink-0" />
      <span className={collapsed ? "sr-only" : undefined}>{label}</span>
    </button>
  );
}
