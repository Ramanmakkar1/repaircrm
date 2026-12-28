import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";

import { requireUser } from "@/lib/auth";
import { locationWhere } from "@/lib/location";
import { formatCents } from "@/lib/money";
import { reportsDayHref } from "@/lib/dashboard/logic";
import { loadTodayStrip, type TodayStripData } from "@/lib/dashboard/today";
import { requestNow } from "@/lib/now";
import { cn } from "@/components/ui/cn";
import { READY_FOR_PICKUP_STATUS } from "@/components/tickets/ticket-meta";

/**
 * Three numbers in one slim row, for the Home screen: what the shop took today,
 * what customers still owe, and how many devices wait for pickup. Each one is a
 * link to the list behind it, and "Shop overview" opens the full page.
 *
 * Owners and front desk only: it renders nothing for a technician, and for a
 * technician it also never runs the money queries. The figures come from the
 * same loader as /dashboard, so they match it: today is the shop's own day.
 */
export async function TodayStrip({ className }: { className?: string }) {
  const [user, branch] = await Promise.all([requireUser(), locationWhere()]);
  const now = requestNow();
  const data = await loadTodayStrip(user, branch, now);
  if (!data) return null;
  return <TodayStripView data={data} className={className} />;
}

/**
 * The same numbers on the phone Home's blue band: what came in today, large,
 * with what is still owed beside it, and the way into the full overview. The
 * ready count is not repeated here: Needs you, right under it, has it.
 */
export async function TodayBand() {
  const [user, branch] = await Promise.all([requireUser(), locationWhere()]);
  const data = await loadTodayStrip(user, branch, requestNow());
  return data ? <TodayBandView data={data} /> : null;
}

export function TodayBandView({ data }: { data: TodayStripData }) {
  const link = "flex min-h-12 min-w-0 flex-col justify-end rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  return (
    <nav aria-label="Today at a glance" className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-4">
        <Link href={reportsDayHref(data.todayKey)} data-touch-control className={link}>
          <span className="text-[13px] text-muted-foreground">Takings today</span>
          <span className="rf-num text-[34px] font-bold leading-none tracking-tight">{formatCents(data.takingsCents)}</span>
        </Link>
        <Link href="/invoices?status=unpaid" data-touch-control className={cn(link, "items-end text-right")}>
          <span className="text-[13px] text-muted-foreground">Owed to you</span>
          <span className="rf-num text-lg font-semibold leading-tight">
            {formatCents(data.owedCents)}
            {data.owedTruncated ? "+" : ""}
          </span>
        </Link>
      </div>
      <Link
        href="/dashboard"
        data-touch-control
        className="flex min-h-12 items-center justify-between border-t border-border pt-1 text-[15px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        Shop overview
        <ChevronRight className="size-5" aria-hidden />
      </Link>
    </nav>
  );
}

/** The strip itself, separate from its data so it can be drawn (and tested) without a database. */
export function TodayStripView({ data, className }: { data: TodayStripData; className?: string }) {
  const stats = [
    { label: "Takings today", value: formatCents(data.takingsCents), href: reportsDayHref(data.todayKey) },
    { label: "Owed to you", value: `${formatCents(data.owedCents)}${data.owedTruncated ? "+" : ""}`, href: "/invoices?status=unpaid" },
    { label: "Ready for pickup", value: String(data.readyCount), href: `/tickets?status=${encodeURIComponent(READY_FOR_PICKUP_STATUS)}` },
  ];
  return (
    <nav aria-label="Today at a glance" className={cn("flex flex-wrap items-stretch gap-2 rounded-2xl border border-border bg-surface p-2", className)}>
      <ul className="grid min-w-0 flex-1 grid-cols-3 gap-2">
        {stats.map((stat) => (
          <li key={stat.label} className="min-w-0">
            <Link
              href={stat.href}
              data-touch-control
              className="flex h-full min-h-14 flex-col justify-center rounded-xl px-2.5 py-1.5 leading-tight hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-3"
            >
              {/* A label may wrap to two lines on a phone; a figure is never cut. */}
              <span className="text-label font-medium leading-tight text-muted-foreground">{stat.label}</span>
              <span className="rf-num whitespace-nowrap text-base font-semibold sm:text-xl">{stat.value}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Link
        href="/dashboard"
        data-touch-control
        className="flex min-h-12 w-full items-center justify-center gap-1.5 rounded-xl px-4 text-body font-semibold text-accent-soft-foreground hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-auto"
      >
        Shop overview
        <ArrowRight className="size-4" aria-hidden />
      </Link>
    </nav>
  );
}
