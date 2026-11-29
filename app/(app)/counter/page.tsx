import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { locationWhere } from "@/lib/location";
import { requestNow } from "@/lib/now";
import { loadShopOverview } from "@/lib/dashboard/overview";
import { buildTodayHome } from "@/components/counter/today-data";
import { TodayHome } from "@/components/counter/today-home";

export const metadata: Metadata = { title: "Home · Repairs helper" };
// Every figure is "as of now"; a cached Home is a wrong Home.
export const dynamic = "force-dynamic";

/**
 * Home, in both Easy mode and Full view: a calm "Today" page.
 *
 * One loader, the same one as /dashboard, so a number here is the number there:
 * today is the shop's own day (Shop.timezone), every query is scoped to this
 * shop and the branch on screen, and a technician's overview never runs a
 * money query. The page then keeps only what Home draws (components/counter/
 * today-data.ts), so the client gets a few fields, not the whole overview.
 */
export default async function CounterPage() {
  const [user, branch] = await Promise.all([requireUser(), locationWhere()]);
  const overview = await loadShopOverview(user, branch, requestNow());
  return <TodayHome data={buildTodayHome(overview, user.role)} />;
}
