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
 * it carries (POS carries Invoices and Quotes; More carries Stock, Reports and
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
 * The phone tab bar: four places and Ask, from the same list as the rail
 * (tillRail), so the names always match: Home, the next two places (POS and
 * Repairs for the counter; Repairs and Customers for a technician), then More,
 * which holds Customers, Stock, Reports and every other tool.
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
    // On a phone Appointments is opened from More, so More lights on it, not Repairs.
    also: item.href === "/tickets" ? item.also?.filter((href) => href !== "/appointments") : item.also,
  });
  const more = items.find((item) => item.href === "/counter/tools");
  const places = items.filter((item) => item !== more).slice(0, 3);
  // More carries the rail places that have no tab of their own (Stock, Reports),
  // and Settings, so those screens light More rather than the first tab.
  const carried = items.filter((item) => item !== more && !places.includes(item)).flatMap((item) => [item.href, ...(item.also ?? [])]);
  const moreTab = more ? { ...more, also: [...new Set([...(more.also ?? []), ...carried, "/appointments", "/settings"])] } : null;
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
  return <nav aria-label="App navigation" data-phone-tabs="" className={cn("grid shrink-0 grid-cols-5 border-t border-border bg-surface pl-[max(.5rem,env(safe-area-inset-left))] pr-[max(.5rem,env(safe-area-inset-right))] pb-[var(--rf-inset-bottom)] print:hidden", "md:hidden")} data-simple={simple ? "true" : undefined}>
    {tabs.map(({ key, label, href, Icon }) => {
      const active = key === current;
      // The current tab: brand-blue words and a filled, heavier icon, so it is shape as well as colour.
      return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn("relative flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-lg text-caption font-medium transition-colors active:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", active ? "text-brand-ink" : "text-muted-foreground")}>
        <Icon className={cn("size-6", active && "[fill-opacity:0.2] [stroke-width:2.3]")} fill={active ? "currentColor" : "none"} aria-hidden />
        {label}
      </Link>;
    })}
    <button type="button" onClick={() => window.dispatchEvent(new CustomEvent(OPEN_SHOP_ASSISTANT))} aria-haspopup="dialog" className="flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-lg text-caption font-medium text-muted-foreground transition-colors active:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><AudioLines className="size-6" aria-hidden />Ask</button>
  </nav>;
}
