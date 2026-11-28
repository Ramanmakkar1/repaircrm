"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AudioLines, Home, type LucideIcon } from "lucide-react";
import { OPEN_SHOP_ASSISTANT } from "@/components/assistant/assistant-events";
import { countLabel } from "@/components/counter/attention";
import { useShopProfile } from "@/components/shop-profile/shop-profile-provider";
import { cn } from "@/components/ui/cn";
import type { EnabledModules, ShopTypeId } from "@/lib/shop-profile-ui";
import { useAttention } from "./attention-provider";
import { activeCoreHref, tailoredRail } from "./rail-items";

type Tab = { key: string; label: string; href: string; Icon: LucideIcon; /** Other areas that live under this tab. */ also?: readonly string[] };

/**
 * Which tab a screen belongs to. Every screen lights exactly one tab, so the
 * person always knows where they are: a tab's own pages first, then the areas
 * it carries (Sell carries Invoices and Quotes), and anything else (Reports,
 * Settings, Home's hubs) lights Home.
 */
export function activeTab(tabs: readonly Tab[], path: string): string {
  const href = activeCoreHref(tabs, path);
  return tabs.find((tab) => tab.href === href)?.key ?? "home";
}

const TAB_KEY: Record<string, string> = {
  "/counter": "home",
  "/tickets": "repairs",
  "/customers": "customers",
  "/pos": "sell",
  "/estimates": "quotes",
  "/invoices": "invoices",
  "/inventory": "stock",
};

/**
 * The phone tab bar: four places and Ask, taken from the same tailored list as
 * the rail (tailoredRail), so the names always match: Home, Repairs (or Bench),
 * Customers, then the shop's money place (Sell, Quotes or Invoices). A
 * technician has no money place, so their fourth tab is Stock (or Parts).
 * Stock is always one tap away on Home.
 */
export function phoneTabs(
  role: string,
  shopType?: ShopTypeId,
  enabledModules?: Partial<EnabledModules>,
): Tab[] {
  const core = tailoredRail(role, shopType ?? "phone_tablet", enabledModules).core;
  const tab = (item: (typeof core)[number]): Tab => ({
    key: TAB_KEY[item.href] ?? item.href,
    label: item.shortLabel ?? item.label,
    href: item.href,
    Icon: item.href === "/counter" ? Home : item.icon,
    also: item.also,
  });
  const pick = (href: string) => core.find((item) => item.href === href);
  const money = core.find((item) => item.money);
  const fourth = money ?? pick("/inventory") ?? core.find((item) => !["/counter", "/tickets", "/customers"].includes(item.href));
  return [pick("/counter"), pick("/tickets"), pick("/customers"), fourth]
    .filter((item): item is (typeof core)[number] => Boolean(item))
    .map(tab);
}

/**
 * The five tabs along the bottom (four places and Ask). Easy mode keeps them up to `lg` (phones and
 * counter tablets: at 820px the whole app used to lose its navigation), where
 * the same five become a slim rail (SlimRail). Full view has them on a phone
 * only; from `md` its grouped rail takes over (GroupedRail).
 */
export function MobileNavigation({ role, simple = true }: { role: string; simple?: boolean }) {
  const path = usePathname();
  const attention = useAttention();
  const profileCtx = useShopProfile();
  const total = attention?.total ?? 0;
  const tabs = phoneTabs(
    role,
    profileCtx?.profile.shopType,
    profileCtx?.profile.enabledModules,
  );
  const current = activeTab(tabs, path);
  // Side padding clears a landscape notch; in portrait the inset is 0, so it stays 0.5rem.
  return <nav aria-label="App navigation" className={cn("grid shrink-0 grid-cols-5 border-t border-border bg-surface pl-[max(.5rem,env(safe-area-inset-left))] pr-[max(.5rem,env(safe-area-inset-right))] pb-[env(safe-area-inset-bottom)] print:hidden", simple ? "lg:hidden" : "md:hidden")}>
    {tabs.map(({ key, label, href, Icon }) => {
      const active = key === current;
      // Home carries the "Needs you" number: Home is where that list lives.
      const badge = key === "home" && total > 0 ? total : 0;
      // The current tab is shown by shape as well as colour: a bar on top and a heavier icon, in both themes.
      return <Link key={href} href={href} aria-current={active ? "page" : undefined} aria-label={badge ? `${label}, ${countLabel(badge)} need you` : undefined} className={cn("relative flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg text-[12.5px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", active ? "text-foreground" : "text-muted-foreground")}>
        {active ? <span aria-hidden className="absolute inset-x-4 top-0 h-[3px] rounded-full bg-current" /> : null}
        <span className="relative">
          <Icon className="size-6" strokeWidth={active ? 2.75 : 2} aria-hidden />
          {badge ? <span aria-hidden className="absolute -right-3.5 -top-2 min-w-5 rounded-full bg-destructive px-1 py-px text-center text-[11px] font-bold leading-4 tabular-nums text-destructive-foreground">{countLabel(badge)}</span> : null}
        </span>
        {label}
      </Link>;
    })}
    <button type="button" onClick={() => window.dispatchEvent(new CustomEvent(OPEN_SHOP_ASSISTANT))} aria-haspopup="dialog" className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg text-[12.5px] font-semibold text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><AudioLines className="size-6" aria-hidden />Ask</button>
  </nav>;
}
