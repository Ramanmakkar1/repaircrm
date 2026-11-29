"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock,
  Cpu,
  FileText,
  Laptop,
  LayoutGrid,
  Mail,
  Megaphone,
  Microscope,
  Monitor,
  Package,
  Plus,
  Receipt,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Truck,
  Tv,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { IconChip } from "@/components/ui/chip";
import { StatusPill } from "@/components/ui/badge";
import { cn } from "@/components/ui/cn";
import { RowVisual } from "@/components/dashboard/thumbs";
import { SetupProgressBar } from "@/components/onboarding/setup-progress-bar";
import { useShopProfile } from "@/components/shop-profile/shop-profile-provider";
import type { NeedsYouRow } from "@/lib/dashboard/logic";
import type { CounterCardIconKey, PrimaryActionDef } from "@/lib/shop-profile-ui";
import {
  BOOK_HREF,
  LOW_STOCK_HREF,
  primaryActionFor,
  ROW_TONE,
  secondaryActionFor,
  type LinePart,
  type TodayHomeData,
  type TodayNumber,
} from "./today-data";

/**
 * Home: a calm "Today" page.
 *
 * Top to bottom: who and when, with the shop type's two start buttons; the
 * owner's setup bar; ONE strip of four numbers; the one thing to do next; the
 * rest of what needs attention; and, beside it, today's visits and stock.
 * Every number appears once and opens the list behind it. A section with
 * nothing in it is not drawn at all, and colour is kept for status words.
 *
 * The figures arrive already cut for the viewer's role (./today-data): a
 * technician's data has no money in it to hide.
 */
export function TodayHome({ data }: { data: TodayHomeData }) {
  const ctx = useShopProfile();
  const canSeeMoney = data.role !== "TECH";
  const preset = ctx?.preset;
  const enabledModules = ctx?.profile.enabledModules;
  const primary = primaryActionFor(preset);
  const secondary = secondaryActionFor(preset, canSeeMoney, enabledModules);
  // A shop that switched appointments off is not nudged to book one.
  const canBook = enabledModules?.appointments !== false || data.appointments.length > 0;

  return (
    <div className="@container/home mx-auto flex w-full max-w-7xl flex-col gap-5 pb-4">
      <header className="flex flex-col gap-4 @2xl/home:flex-row @2xl/home:items-end @2xl/home:justify-between">
        <div className="min-w-0">
          <h1 className="text-title font-semibold text-foreground @2xl/home:text-display">
            {data.firstName ? `${data.greeting}, ${data.firstName}` : data.greeting}
          </h1>
          <p className="mt-1 text-body text-muted-foreground" data-today-line>
            {data.dateLabel}
            <span aria-hidden> · </span>
            <BenchLine parts={data.benchLine} />
          </p>
        </div>
        <div className={cn("grid gap-3 @2xl/home:flex @2xl/home:shrink-0", secondary ? "grid-cols-2" : "grid-cols-1")}>
          <StartButton action={primary} primary />
          {secondary ? <StartButton action={secondary} /> : null}
        </div>
      </header>

      <SetupProgressBar role={data.role} />

      <NumbersStrip numbers={data.numbers} />

      {/* Two columns from 768px of content (1180 wide with the labelled sidebar), the Today column under the work below that. */}
      <div className="grid items-start gap-5 @3xl/home:grid-cols-[minmax(0,1fr)_18rem] @5xl/home:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-5">
          {data.upNext ? <UpNext row={data.upNext} /> : <AllCaughtUp action={primary} />}
          {data.attention.length > 0 ? <NeedsAttention rows={data.attention} /> : null}
        </div>
        <TodayColumn data={data} canBook={canBook} />
      </div>
    </div>
  );
}

const GLYPH: Record<CounterCardIconKey, LucideIcon> = {
  smartphone: Smartphone,
  laptop: Laptop,
  cpu: Cpu,
  tv: Tv,
  wrench: Wrench,
  shopping_bag: ShoppingBag,
  package: Package,
  receipt: Receipt,
  file_text: FileText,
  calendar: CalendarDays,
  users: Users,
  check_circle: CheckCircle2,
  clock: Clock,
  microscope: Microscope,
  mail: Mail,
  shield_check: ShieldCheck,
  truck: Truck,
  alert_triangle: AlertTriangle,
  bar_chart: BarChart3,
  monitor: Monitor,
  megaphone: Megaphone,
  grid: LayoutGrid,
};

// In Easy mode the padding makes a 48px-tall tap area around the words; on an inline link it does not move the line.
const QUIET_LINK =
  "rounded-sm font-medium text-foreground underline decoration-border-strong underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring in-data-[touch-workspace=true]:py-3.5";

function BenchLine({ parts }: { parts: LinePart[] }) {
  return (
    <>
      {parts.map((part, index) =>
        part.href ? (
          <Link key={index} href={part.href} className={QUIET_LINK}>
            {part.text}
          </Link>
        ) : (
          <React.Fragment key={index}>{part.text}</React.Fragment>
        ),
      )}
    </>
  );
}

/** One of the two big start buttons. On a phone two sit side by side, so a long label may wrap. */
function StartButton({ action, primary = false }: { action: PrimaryActionDef; primary?: boolean }) {
  const Icon = GLYPH[action.icon];
  return (
    <Button
      asChild
      size="xl"
      variant={primary ? "default" : "outline"}
      className="h-auto min-h-12 whitespace-normal px-3 py-2 text-center leading-tight @2xl/home:whitespace-nowrap @2xl/home:px-6"
    >
      <Link href={action.href} title={action.subtitle}>
        <Icon aria-hidden />
        {action.label}
      </Link>
    </Button>
  );
}

/** The four numbers, as one card split by hairlines. Two by two on a phone. */
function NumbersStrip({ numbers }: { numbers: TodayNumber[] }) {
  return (
    <nav aria-label="Today in numbers" className="@container" data-today-numbers>
      <Card className="overflow-hidden">
        <ul className="grid grid-cols-2 gap-px bg-border @xl:grid-cols-4">
          {numbers.map((number) => (
            <li key={number.key} className="min-w-0 bg-surface">
              <Link
                href={number.href}
                data-touch-control
                data-number={number.key}
                className="flex h-full min-h-20 flex-col justify-center gap-1 px-4 py-3 transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <span className="text-label font-medium text-muted-foreground">{number.label}</span>
                <span className="rf-num whitespace-nowrap text-title font-semibold text-foreground">{number.value}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </nav>
  );
}

function RowAction({ row, primary = false }: { row: NeedsYouRow; primary?: boolean }) {
  return (
    <Button asChild size={primary ? "xl" : "lg"} variant={primary ? "default" : "outline"}>
      {row.action.call ? <a href={row.action.href}>{row.action.label}</a> : <Link href={row.action.href}>{row.action.label}</Link>}
    </Button>
  );
}

/** The one thing to do first, larger than the rest, with the page's one blue row button. */
function UpNext({ row }: { row: NeedsYouRow }) {
  return (
    <section aria-labelledby="up-next-title" data-up-next>
      {/* `ring` is the accent in Light and a lighter blue in Dark, so the outline shows on both. */}
      <Card className="@container border-ring/45 p-4 @lg:p-5">
        <h2 id="up-next-title" className="text-label font-semibold text-accent-soft-foreground">
          Up next
        </h2>
        <div className="mt-3 flex flex-col gap-4 @lg:flex-row @lg:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <RowVisual visual={row.visual} />
            <div className="flex min-w-0 flex-col items-start gap-1.5">
              <StatusPill tone={ROW_TONE[row.kind]} label={row.tag} />
              <p className="text-lead font-semibold leading-snug text-foreground">{row.sentence}</p>
            </div>
          </div>
          <RowAction row={row} primary />
        </div>
      </Card>
    </section>
  );
}

/** Everything after the first, in the order to do them: a picture, the sentence, its status word, one quiet button. */
function NeedsAttention({ rows }: { rows: NeedsYouRow[] }) {
  return (
    <section aria-labelledby="attention-title" data-needs-attention>
      <Card>
        <div className="border-b border-border px-4 py-3">
          <h2 id="attention-title" className="text-lead font-semibold text-foreground">
            Needs attention
          </h2>
        </div>
        <ul className="divide-y divide-border">
          {rows.map((row) => (
            <li key={row.key} className="@container px-4 py-3">
              <div className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2.5 @lg:grid-cols-[3.5rem_minmax(0,1fr)_auto]">
                <RowVisual visual={row.visual} />
                <div className="flex min-w-0 flex-col items-start gap-1.5">
                  <StatusPill tone={ROW_TONE[row.kind]} label={row.tag} />
                  <p className="text-body font-medium leading-snug text-foreground">{row.sentence}</p>
                </div>
                <div className="col-start-2 @lg:col-start-3">
                  <RowAction row={row} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}

/** Nothing needs anyone: say so calmly, and offer the next sensible thing. */
function AllCaughtUp({ action }: { action: PrimaryActionDef }) {
  return (
    <section aria-labelledby="caught-up-title" data-caught-up>
      <Card className="@container">
        <div className="flex flex-col items-start gap-4 p-5 @lg:flex-row @lg:items-center">
          <IconChip icon={CheckCircle2} size="xl" tone="accent" />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h2 id="caught-up-title" className="text-heading font-semibold text-foreground">
              You&apos;re all caught up
            </h2>
            <p className="text-body text-muted-foreground">Nothing is late or waiting on you right now.</p>
          </div>
          <Button asChild size="xl" variant="outline">
            <Link href={action.href}>
              <Plus aria-hidden />
              {action.label}
            </Link>
          </Button>
        </div>
      </Card>
    </section>
  );
}

/** Beside the work: today's visits, what is running low, and the way to every other tool. */
function TodayColumn({ data, canBook }: { data: TodayHomeData; canBook: boolean }) {
  return (
    <aside aria-labelledby="today-title" className="min-w-0" data-today-column>
      <Card>
        <div className="border-b border-border px-4 py-3">
          <h2 id="today-title" className="text-lead font-semibold text-foreground">
            Today
          </h2>
        </div>

        {data.appointments.length > 0 ? (
          <ul className="flex flex-col gap-1 p-2">
            {data.appointments.map((appointment) => (
              <li key={appointment.id}>
                <Link
                  href={appointment.href}
                  data-touch-control
                  className="flex min-h-12 items-center gap-3 rounded-md px-2 py-1.5 hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="rf-num w-16 shrink-0 text-body font-semibold text-foreground">{appointment.time}</span>
                  <span className="flex min-w-0 flex-col leading-tight">
                    <span className="truncate text-body font-medium text-foreground">{appointment.customerName ?? appointment.title}</span>
                    {appointment.customerName ? <span className="truncate text-label text-muted-foreground">{appointment.title}</span> : null}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <p className="flex items-center gap-2.5 text-body text-muted-foreground">
              <CalendarDays className="size-4 shrink-0" aria-hidden />
              Nothing booked today
            </p>
            {canBook ? (
              <Button asChild variant="ghost" size="sm" className="text-accent-soft-foreground">
                <Link href={BOOK_HREF}>
                  <Plus aria-hidden />
                  Book
                </Link>
              </Button>
            ) : null}
          </div>
        )}

        {data.lowStock > 0 ? (
          <div className="border-t border-border p-2">
            <Link
              href={LOW_STOCK_HREF}
              data-touch-control
              data-low-stock
              className="flex min-h-12 items-center gap-3 rounded-md px-2 py-1.5 text-body text-foreground hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <IconChip icon={Package} size="md" />
              <span className="min-w-0 flex-1">
                <span className="rf-num font-semibold">{data.lowStock}</span> {data.lowStock === 1 ? "item is" : "items are"} running low
              </span>
              <ArrowRight className="size-4 shrink-0 text-faint-foreground" aria-hidden />
            </Link>
          </div>
        ) : null}

        <div className="flex flex-wrap gap-x-1 border-t border-border p-2">
          <QuietLink href="/counter/tools" icon={LayoutGrid}>
            All tools
          </QuietLink>
          <QuietLink href="/dashboard" icon={BarChart3}>
            Shop overview
          </QuietLink>
        </div>
      </Card>
    </aside>
  );
}

function QuietLink({ href, icon: Icon, children }: { href: string; icon: LucideIcon; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      data-touch-control
      className="inline-flex min-h-11 items-center gap-2 rounded-md px-2 text-label font-medium text-muted-foreground hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Icon className="size-4" aria-hidden />
      {children}
    </Link>
  );
}
