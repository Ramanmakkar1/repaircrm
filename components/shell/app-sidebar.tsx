"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronsUpDown } from "lucide-react";
import { RepairPilotMark } from "@/components/brand/repairpilot";
import { useShopProfile } from "@/components/shop-profile/shop-profile-provider";
import { cn } from "@/components/ui/cn";
import type { LucideIcon } from "@/components/ui/icons";
import { countLabel } from "@/components/counter/attention";
import { railCurrent } from "./app-rail";
import { useAttention } from "./attention-provider";
import { LocationSwitcher, type SwitcherLocation } from "./location-switcher";
import { activeCoreHref, tillRail, type RailItem } from "./rail-items";

/**
 * The app's one menu from `md` (a phone has the bottom tab bar instead).
 *
 * A cool grey strip down the left, one quiet step off the white page. On a
 * computer screen (from `xl`, 1280px) it is a 240px sidebar: the brand at the
 * top, Home and each place as an icon and its name on one 40px row, and the
 * branch, Settings and who is signed in at the foot. On a counter tablet
 * (`md` to `xl`) it folds to a 104px rail, each place an icon over its name.
 * The place you are on is a darker tint with strong ink, so the one black
 * thing on a screen stays its primary button. Branch and staff are one block at
 * the foot: which shop, who is working.
 *
 * No count badges on places: counts live where the work is (the Ready for
 * pickup tab, the Repairs tabs) and the bell. TECH never gets a money place
 * (tillRail filters them).
 *
 * `collapsed` is kept so the stored preference still flows through; the width
 * now follows the screen instead.
 */
export function AppSidebar({
  role,
  userName,
  locations = [],
  currentLocationId = "all",
}: {
  role: string;
  collapsed: boolean;
  userName?: string;
  /** Active branches; the switcher shows at the foot from `xl` when there are two or more. */
  locations?: SwitcherLocation[];
  currentLocationId?: string;
}) {
  const path = usePathname();
  const shop = useShopProfile();
  const modules = shop?.profile.enabledModules;
  const { items, settings } = tillRail(role, shop?.profile.shopType ?? "phone_tablet", modules);
  const home = "/counter";

  // A place's own pages light it first; anything else falls back to the place
  // that borrows it (/invoices lights POS, /dashboard lights Reports), then Home.
  const own = railCurrent([...items, settings], path);
  const current = own ?? activeCoreHref(items, path);

  return (
    <nav
      aria-label="Main"
      className="hidden w-[104px] shrink-0 flex-col gap-1 overflow-y-auto border-r border-border bg-rail-bg px-2.5 pb-3 pt-[max(.75rem,env(safe-area-inset-top))] md:flex xl:w-60 xl:px-3 xl:pt-[max(.5rem,env(safe-area-inset-top))] print:hidden"
    >
      <Link
        href={home}
        title="Repairs helper"
        aria-label="Repairs helper: home"
        className="mb-3 flex shrink-0 items-center gap-3 self-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring xl:mb-4 xl:self-stretch xl:px-1.5 xl:py-0.5"
      >
        <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl xl:size-9 xl:rounded-lg">
          <RepairPilotMark className="size-10 xl:size-8" />
        </span>
        {/* The product's own brand (the husky and the Repairs helper wordmark), the same in every shop. */}
        <span className="hidden min-w-0 truncate text-lead leading-tight tracking-tight text-rail-foreground-strong xl:inline">
          <span className="font-medium">Repairs </span>
          <span className="font-bold text-rail-brand">helper</span>
        </span>
      </Link>

      <ul className="flex w-full flex-col gap-1 xl:gap-0.5">
        {items.map((item) => (
          <li key={item.href}>
            <Place item={item} active={current === item.href} />
          </li>
        ))}
      </ul>

      <div className="mt-auto flex w-full flex-col gap-1 pt-4 xl:gap-0.5">
        <Place item={settings} active={current === settings.href} />
        <div className="flex w-full flex-col xl:mt-2 xl:divide-y xl:divide-border xl:overflow-hidden xl:rounded-lg xl:border xl:border-border xl:bg-surface">
        {locations.length > 1 ? (
          <div className="hidden xl:block">
            <LocationSwitcher locations={locations} currentId={currentLocationId} tone="rail" />
          </div>
        ) : null}
        <Link
          href="/staff-switch"
          title="Switch staff"
          data-touch-control
          className={cn(
            "flex w-full items-center rounded-xl text-rail-foreground transition-colors hover:bg-rail-hover hover:text-rail-foreground-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            "h-[60px] flex-col justify-center gap-1 text-caption font-semibold",
            "xl:h-12 xl:flex-row xl:justify-start xl:gap-2.5 xl:rounded-none xl:px-2.5 xl:text-left xl:focus-visible:ring-inset",
          )}
        >
          <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full bg-avatar text-caption font-semibold text-rail-foreground-strong">
            {initials(userName)}
          </span>
          <span className="xl:hidden">Switch</span>
          <span className="hidden min-w-0 flex-1 flex-col xl:flex">
            <span className="truncate text-label font-semibold leading-tight text-rail-foreground-strong">{userName || "Signed in"}</span>
            <span className="truncate text-caption font-normal leading-tight">Switch staff</span>
          </span>
          <ChevronsUpDown aria-hidden className="hidden size-4 shrink-0 xl:block" />
        </Link>
        </div>
      </div>
    </nav>
  );
}

function initials(name?: string): string {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = Array.from(words[0])[0] ?? "";
  const last = words.length > 1 ? Array.from(words[words.length - 1])[0] ?? "" : "";
  return (first + last).toUpperCase();
}

function Place({ item, active }: { item: RailItem; active: boolean }) {
  const Icon: LucideIcon = item.icon;
  const short = item.shortLabel ?? item.label;
  const waiting = useAttention()?.items.find((entry) => entry.key === item.count)?.count ?? 0;
  return (
    <Link
      href={item.href}
      data-touch-control
      aria-current={active ? "page" : undefined}
      title={item.label}
      className={cn(
        "relative flex w-full items-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        // Tablet rail: an icon over its name in a 60px block. Slightly tight
        // tracking so the longest name ("Appointments") fits without an ellipsis.
        "h-[60px] flex-col justify-center gap-1 px-1 text-center text-caption font-semibold tracking-tight",
        // Computer sidebar: icon and name on one 40px row.
        "xl:h-10 xl:flex-row xl:justify-start xl:gap-3 xl:rounded-lg xl:px-3 xl:text-left xl:text-sm xl:font-medium xl:tracking-normal",
        active ? "bg-rail-active text-rail-foreground-strong xl:font-semibold" : "text-rail-foreground hover:bg-rail-hover hover:text-rail-foreground-strong",
      )}
    >
      <Icon className="size-5.5 shrink-0 xl:size-5" strokeWidth={active ? 2.2 : 1.8} aria-hidden />
      {short === item.label ? (
        <span className="max-w-full truncate">{item.label}</span>
      ) : (
        <>
          <span className="max-w-full truncate xl:hidden">{short}</span>
          <span className="hidden max-w-full truncate xl:inline">{item.label}</span>
        </>
      )}
      {waiting > 0 ? (
        <span className="absolute right-2 top-1.5 rounded-full border border-border-strong bg-surface px-1.5 text-caption font-semibold tabular-nums text-foreground xl:static xl:ml-auto">
          {countLabel(waiting)}
          <span className="sr-only"> {waiting === 1 ? "needs" : "need"} a reply</span>
        </span>
      ) : null}
    </Link>
  );
}
