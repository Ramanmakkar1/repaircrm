import type { Metadata } from "next";
import { cookies } from "next/headers";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { locationWhere } from "@/lib/location";
import { requestNow } from "@/lib/now";
import { reportDays } from "@/lib/dashboard/logic";
import { loadShopZone } from "@/lib/dashboard/shop-zone";
import { RESOLVED_STATUS } from "@/components/tickets/ticket-meta";
import { attentionItems } from "@/components/counter/attention";
import { loadAttentionCounts } from "@/components/counter/attention-data";
import { TodayStrip } from "@/components/dashboard/today-strip";
import { asHomeTab, HOME_TAB_COOKIE } from "@/components/counter/home-tab-cookie";
import type { AttentionItem } from "@/components/counter/start-panel";
import { TailoredCounter, type CounterMetrics } from "@/components/counter/tailored-counter";

export const metadata: Metadata = { title: "Home · Repairs helper" };
export const dynamic = "force-dynamic";

/**
 * Counter is Home in both Easy mode and Full view.
 *
 * Server-loads real operational counts (strictly skipping all financial queries
 * for TECH accounts) and renders the shop-type-tailored counter cards, status
 * pills, and owner setup progress bar.
 */
export default async function CounterPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const [{ shopId, role, name }, branch, params, jar] = await Promise.all([
    requireUser(),
    locationWhere(),
    searchParams,
    cookies(),
  ]);
  const nowMs = requestNow();
  // "Booked today" is the shop's own day (Shop.timezone), not the server's.
  const [today] = reportDays(nowMs, await loadShopZone(shopId), 1);

  const canSeeMoney = role !== "TECH";

  const [open, inProgress, waitingParts, warranty, booked, pendingEstimates, counts] =
    await Promise.all([
      db.ticket.count({ where: { shopId, ...branch, NOT: { status: RESOLVED_STATUS } } }),
      db.ticket.count({ where: { shopId, ...branch, status: "In Progress" } }),
      db.ticket.count({ where: { shopId, ...branch, status: "Waiting for Parts" } }),
      db.ticket.count({
        where: { shopId, ...branch, isWarranty: true, NOT: { status: RESOLVED_STATUS } },
      }),
      db.appointment.count({
        where: {
          shopId,
          ...branch,
          startsAt: { gte: new Date(today.from), lt: new Date(today.toExclusive) },
          status: { not: "CANCELED" },
        },
      }),
      // Strict TECH privacy: never query estimates/financial counts for technicians.
      // Estimates are shop-scoped (no locationId column on Estimate).
      canSeeMoney
        ? db.estimate.count({ where: { shopId, status: { in: ["DRAFT", "SENT"] } } })
        : Promise.resolve(0),
      loadAttentionCounts({ shopId, role }, branch, new Date(nowMs)),
    ]);

  const metrics: CounterMetrics = {
    open,
    inProgress,
    waitingParts,
    warranty,
    booked,
    pendingEstimates,
    ready: counts.ready,
    unpaid: counts.unpaid,
    low: counts.low,
    enquiries: counts.enquiries,
  };

  // Ready, replies, overdue, new enquiries, unpaid (non-TECH only), low stock.
  const attention: AttentionItem[] = attentionItems(counts, role);
  const firstName = name.trim().split(/\s+/)[0];
  const initialTab =
    asHomeTab(params.tab) ?? asHomeTab(jar.get(HOME_TAB_COOKIE)?.value) ?? "counter";

  return (
    <TailoredCounter
      role={role}
      firstName={firstName}
      initialTab={initialTab}
      metrics={metrics}
      attention={attention}
      todayStrip={<TodayStrip />}
    />
  );
}
