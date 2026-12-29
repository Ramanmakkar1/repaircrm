import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Boxes, LayoutGrid, Store } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { locationWhere } from "@/lib/location";
import { requestNow } from "@/lib/now";
import { reportDays } from "@/lib/dashboard/logic";
import { loadShopZone } from "@/lib/dashboard/shop-zone";
import { canSeeMoney } from "@/lib/money-access";
import { RESOLVED_STATUS } from "@/components/tickets/ticket-meta";
import { attentionItems } from "@/components/counter/attention";
import { loadAttentionCounts } from "@/components/counter/attention-data";
import { SetupChecklist } from "@/components/onboarding/setup-checklist";
import { TodayBand, TodayStrip } from "@/components/dashboard/today-strip";
import { HomeTabs, type HomeTab } from "@/components/counter/home-tabs";
import { asHomeTab, HOME_TAB_COOKIE } from "@/components/counter/home-tab-cookie";
import { HomeTile } from "@/components/counter/home-tile";
import { homeTiles, tileAllowed, type HomeTileDef } from "@/components/counter/home-tiles";
import { AttentionList, SettingsLink, StartButtons } from "@/components/counter/start-panel";

export const metadata: Metadata = { title: "Home · Repairs helper" };
export const dynamic = "force-dynamic";

/**
 * Home works like a register: the two jobs that happen all day are pinned,
 * what needs a person sits under them, and everything else is one tab away,
 * grouped the way the shop thinks (the counter, the stock room, the office).
 * Every tile has a picture, a plain name and one line of live detail.
 * Nothing is removed - the long tail lives under "More tools". The till
 * (/pos) is the New sale button, the rail's Sell and the phone bar's Sell.
 */
export default async function CounterPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const [{ shopId, role, name }, branch, params, jar] = await Promise.all([requireUser(), locationWhere(), searchParams, cookies()]);
  const nowMs = requestNow();
  // "Booked today" is the shop's own day (Shop.timezone), not the server's.
  const [today] = reportDays(nowMs, await loadShopZone(shopId), 1);
  const [open, booked, counts] = await Promise.all([
    db.ticket.count({ where: { shopId, ...branch, NOT: { status: RESOLVED_STATUS } } }),
    db.appointment.count({ where: { shopId, ...branch, startsAt: { gte: new Date(today.from), lt: new Date(today.toExclusive) }, status: { not: "CANCELED" } } }),
    // The same numbers as the bell in the controls row and the phone tab bar.
    loadAttentionCounts({ shopId, role }, branch, new Date(nowMs)),
  ]);
  const { ready, unpaid, low } = counts;
  const groups = homeTiles({ open, ready, unpaid, low, booked });

  // Only the counter's everyday tiles are prefetched; the rest load on tap.
  const render = (tiles: HomeTileDef[], prefetch = false) => (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
      {tiles
        .filter((tile) => tileAllowed(tile, role))
        .map((tile) => (
          <li key={tile.title}>
            <HomeTile
              href={tile.href}
              title={tile.title}
              detail={tile.detail}
              picture={tile.picture}
              alert={tile.alert}
              mark={tile.mark}
              prefetch={prefetch && tile.prefetch !== false}
            />
          </li>
        ))}
    </ul>
  );

  const tabs: HomeTab[] = [
    { key: "counter", label: "Counter", short: "Counter", icon: <Store className="size-5" />, badge: ready, content: render(groups.counter, true) },
    { key: "stock", label: "Stock & purchasing", short: "Stock", icon: <Boxes className="size-5" />, badge: low, content: render(groups.stock) },
    { key: "shop", label: "Shop management", short: "Shop", icon: <LayoutGrid className="size-5" />, content: render(groups.shop) },
  ];

  const firstName = name.trim().split(/\s+/)[0];
  const initial = asHomeTab(params.tab) ?? asHomeTab(jar.get(HOME_TAB_COOKIE)?.value) ?? "counter";

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 pb-4 md:gap-6">
      {/*
        The top of Home is brand blue at every size. On a phone it is a band flush with the bar above it, and the two
        jobs sit under it; from md it is one panel that holds the greeting, the two jobs and today's money.
      */}
      <div data-home-top="" className="flex flex-col gap-4 md:grid md:grid-cols-[minmax(12rem,1fr)_minmax(0,34rem)] md:items-center md:gap-x-8 md:gap-y-5 md:rounded-2xl md:p-6">
        <div data-brand-band="" className="rf-bleed flex flex-col gap-3 max-md:-mt-3.5 max-md:pb-3 max-md:pt-2 sm:max-md:-mt-4">
          <h1 className="text-title font-semibold md:text-[2rem] md:font-bold md:leading-tight md:tracking-tight">{firstName ? `Hello, ${firstName}` : "Your shop"}</h1>
          <div className="md:hidden">
            <TodayBand />
          </div>
        </div>
        <StartButtons canSell={canSeeMoney(role)} />
        <TodayStrip className="max-md:hidden md:col-span-2 md:rounded-none md:border-0 md:border-t md:bg-transparent md:p-0 md:pt-3" />
      </div>
      <div className="grid gap-5 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-6 xl:grid-cols-[19rem_minmax(0,1fr)]">
        <aside className="flex min-w-0 flex-col gap-4">
          {/* Ready, replies, overdue, new enquiries, unpaid, low stock: one list for Home, the bell and the tab bar. */}
          <AttentionList items={attentionItems(counts, role)} />
        </aside>
        <div className="flex min-w-0 flex-col gap-4">
          <HomeTabs tabs={tabs} initial={initial} />
        </div>
      </div>
      <SettingsLink className="md:hidden" />
      <SetupChecklist />
    </div>
  );
}
