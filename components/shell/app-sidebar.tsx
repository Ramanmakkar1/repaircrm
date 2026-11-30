"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wrench } from "lucide-react";
import { useShopProfile } from "@/components/shop-profile/shop-profile-provider";
import { cn } from "@/components/ui/cn";
import type { LucideIcon } from "@/components/ui/icons";
import { railCurrent } from "./app-rail";
import { activeCoreHref, tillHomeHref, tillRail, type RailItem } from "./rail-items";

/**
 * The till rail: the app's one navigation from `md` (the phone has the bottom
 * tab bar instead).
 *
 * A dark strip down the left, the same width everywhere (92px): each place is
 * an icon over its name, big enough for a thumb, and the place you are on is
 * the one blue block. It reads as the side of a counter terminal rather than a
 * web page's menu. Settings and the staff switch sit at the foot, where a
 * till keeps them.
 *
 * No count badges on places: counts live where the work is (the Ready for
 * pickup tab, the Repairs tabs) and the bell. TECH never gets a money place
 * (tillRail filters them).
 *
 * `collapsed` is kept so the stored preference still flows through, but the
 * rail no longer folds: it is already as narrow as a labelled rail can be.
 */
export function AppSidebar({ role, userName }: { role: string; collapsed: boolean; userName?: string }) {
  const path = usePathname();
  const shop = useShopProfile();
  const modules = shop?.profile.enabledModules;
  const { items, settings } = tillRail(role, shop?.profile.shopType ?? "phone_tablet", modules);
  const home = tillHomeHref(role, modules);

  // A place's own pages light it first; anything else falls back to the place
  // that borrows it (/invoices lights Sell, /dashboard lights Reports).
  const own = railCurrent([...items, settings], path);
  const current = own ?? activeCoreHref(items, path);
  const shopName = shop?.displayShopName || "Repairs helper";
  const logoUrl = shop?.displayLogoUrl;

  return (
    <nav
      aria-label="Main"
      className="hidden w-[92px] shrink-0 flex-col items-center gap-1.5 overflow-y-auto bg-rail-bg px-2 pb-3 pt-[max(.5rem,env(safe-area-inset-top))] md:flex print:hidden"
    >
      <Link
        href={home}
        title={shopName}
        aria-label={`${shopName}: home`}
        className="mb-2 flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} alt="" className="size-10 object-contain" />
        ) : (
          <Wrench className="size-6 text-accent" aria-hidden />
        )}
      </Link>

      <ul className="flex w-full flex-col gap-1.5">
        {items.map((item) => (
          <li key={item.href}>
            <Place item={item} active={current === item.href} />
          </li>
        ))}
      </ul>

      <div className="mt-auto flex w-full flex-col gap-1.5 pt-4">
        <Place item={settings} active={current === settings.href} />
        <Link
          href="/staff-switch"
          title="Switch staff"
          data-touch-control
          className="flex h-[68px] w-full flex-col items-center justify-center gap-1.5 rounded-xl text-[12.5px] font-bold text-rail-foreground transition-colors hover:bg-rail-hover hover:text-rail-foreground-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span aria-hidden className="flex size-9 items-center justify-center rounded-full bg-rail-hover text-[13px] font-extrabold text-rail-foreground-strong">
            {initials(userName)}
          </span>
          Switch
        </Link>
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
  return (
    <Link
      href={item.href}
      data-touch-control
      aria-current={active ? "page" : undefined}
      title={item.label}
      className={cn(
        "flex h-[68px] w-full flex-col items-center justify-center gap-1.5 rounded-xl px-1 text-center text-[12.5px] font-bold transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active ? "bg-accent text-accent-foreground" : "text-rail-foreground hover:bg-rail-hover hover:text-rail-foreground-strong",
      )}
    >
      <Icon className="size-6 shrink-0" strokeWidth={2} aria-hidden />
      <span className="max-w-full truncate">{item.shortLabel ?? item.label}</span>
    </Link>
  );
}
