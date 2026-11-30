"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AudioLines, type LucideIcon } from "lucide-react";
import { OPEN_SHOP_ASSISTANT } from "@/components/assistant/assistant-events";
import { useShopProfile } from "@/components/shop-profile/shop-profile-provider";
import { cn } from "@/components/ui/cn";
import type { EnabledModules, ShopTypeId } from "@/lib/shop-profile-ui";
import { activeCoreHref, tillRail } from "./rail-items";

type Tab = { key: string; label: string; href: string; Icon: LucideIcon; /** Other areas that live under this tab. */ also?: readonly string[] };

/**
 * Which tab a screen belongs to. Every screen lights exactly one tab, so the
 * person always knows where they are: a tab's own pages first, then the areas
 * it carries (Sell carries Invoices and Quotes; More carries Stock, Reports and
 * Settings), and anything else lights the first tab, which is home.
 */
export function activeTab(tabs: readonly Tab[], path: string): string {
  const href = activeCoreHref(tabs, path);
  return tabs.find((tab) => tab.href === href)?.key ?? tabs[0]?.key ?? "home";
}

const TAB_KEY: Record<string, string> = {
  "/counter": "home",
  "/tickets": "repairs",
  "/customers": "customers",
  "/pos": "sell",
  "/estimates": "quotes",
  "/invoices": "invoices",
  "/inventory": "stock",
  "/counter/tools": "more",
};

/**
 * The phone tab bar: four places and Ask, from the same till list as the rail
 * (tillRail), so the names always match. The first three places (Sell, Repairs,
 * Customers for the counter; Repairs, Customers and the next place for a
 * technician), then More, which holds Stock, Reports and every other tool.
 * There is no Home tab: the first place is home.
 */
export function phoneTabs(
  role: string,
  shopType?: ShopTypeId,
  enabledModules?: Partial<EnabledModules>,
): Tab[] {
  const { items } = tillRail(role, shopType ?? "phone_tablet", enabledModules);
  const tab = (item: (typeof items)[number]): Tab => ({
    key: TAB_KEY[item.href] ?? item.href,
    label: item.shortLabel ?? item.label,
    href: item.href,
    Icon: item.icon,
    also: item.also,
  });
  const more = items.find((item) => item.href === "/counter/tools");
  const places = items.filter((item) => item !== more).slice(0, 3);
  // More carries the rail places that have no tab of their own (Stock, Reports),
  // and Settings, so those screens light More rather than the first tab.
  const carried = items.filter((item) => item !== more && !places.includes(item)).flatMap((item) => [item.href, ...(item.also ?? [])]);
  const moreTab = more ? { ...more, also: [...new Set([...(more.also ?? []), ...carried, "/settings"])] } : null;
  return [...places, ...(moreTab ? [moreTab] : [])].map(tab);
}

/**
 * The five tabs along the bottom of a phone (four places and Ask), in both
 * Easy mode and Full view. From `md` (an iPad in portrait) the labelled rail
 * takes over (AppSidebar), so a tablet never shows two navigations at once.
 * No count badges: the bell carries the one "waiting on you" number.
 */
export function MobileNavigation({ role, simple = true }: { role: string; simple?: boolean }) {
  const path = usePathname();
  const profileCtx = useShopProfile();
  const tabs = phoneTabs(
    role,
    profileCtx?.profile.shopType,
    profileCtx?.profile.enabledModules,
  );
  const current = activeTab(tabs, path);
  // Side padding clears a landscape notch; in portrait the inset is 0, so it stays 0.5rem.
  return <nav aria-label="App navigation" className={cn("grid shrink-0 grid-cols-5 border-t border-border bg-surface pl-[max(.5rem,env(safe-area-inset-left))] pr-[max(.5rem,env(safe-area-inset-right))] pb-[env(safe-area-inset-bottom)] print:hidden", "md:hidden")} data-simple={simple ? "true" : undefined}>
    {tabs.map(({ key, label, href, Icon }) => {
      const active = key === current;
      // The current tab is shown by shape as well as colour: a bar on top and a heavier icon, in both themes.
      return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn("relative flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg text-caption font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", active ? "text-foreground" : "text-muted-foreground")}>
        {active ? <span aria-hidden className="absolute inset-x-4 top-0 h-[3px] rounded-full bg-current" /> : null}
        <Icon className="size-6" strokeWidth={active ? 2.75 : 2} aria-hidden />
        {label}
      </Link>;
    })}
    <button type="button" onClick={() => window.dispatchEvent(new CustomEvent(OPEN_SHOP_ASSISTANT))} aria-haspopup="dialog" className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg text-caption font-semibold text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><AudioLines className="size-6" aria-hidden />Ask</button>
  </nav>;
}
