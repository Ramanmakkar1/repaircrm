"use client";

import Link from "next/link";
import {
  AlertTriangle,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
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
  Receipt,
  ShieldCheck,
  ShoppingBag,
  Settings,
  Smartphone,
  Truck,
  Tv,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { AttentionItem } from "@/components/counter/attention";
import { countLabel } from "@/components/counter/attention";
import { AttentionIcon } from "@/components/shell/needs-you";
import { useShopProfile } from "@/components/shop-profile/shop-profile-provider";
import { cn } from "@/components/ui/cn";
import { LinkPending } from "@/components/ui/link-pending";
import type { CounterCardIconKey, PrimaryActionDef } from "@/lib/shop-profile-ui";
import { primaryActionFor, secondaryActionFor } from "./start-actions";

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

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";
const PRESS = "transition-[background-color,border-color,transform] duration-150 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100";

/**
 * The two jobs that happen all day: always on screen, always the biggest things
 * on it. The first is the one solid (primary) button on Home; the second is an
 * outline. Both follow the shop type (a phone shop: New repair and New sale),
 * and a role that may not take money never gets a door onto "not found".
 */
export function StartButtons({ canSell = true }: { canSell?: boolean }) {
  const ctx = useShopProfile();
  const primary = primaryActionFor(ctx?.preset);
  const secondary = secondaryActionFor(ctx?.preset, canSell, ctx?.profile.enabledModules);
  return (
    <div className={cn("grid gap-3", secondary ? "grid-cols-2" : "grid-cols-1")}>
      <StartButton action={primary} primary />
      {secondary ? <StartButton action={secondary} /> : null}
    </div>
  );
}

function StartButton({ action, primary = false }: { action: PrimaryActionDef; primary?: boolean }) {
  const Icon = GLYPH[action.icon] ?? Wrench;
  return (
    <Link
      href={action.href}
      className={cn(
        "relative flex min-h-24 flex-col justify-between gap-2.5 rounded-xl p-4 sm:min-h-0 sm:flex-row sm:items-center sm:justify-start sm:gap-4 sm:p-4",
        primary
          ? "bg-accent text-accent-foreground hover:bg-accent-hover"
          : "border border-border-strong bg-surface text-foreground hover:bg-surface-hover",
        PRESS,
        FOCUS,
      )}
    >
      <span
        className={cn(
          "flex shrink-0 items-center justify-center self-start sm:self-auto lg:size-11 lg:rounded-lg",
          primary ? "lg:bg-accent-foreground/12" : "lg:bg-surface-hover",
        )}
      >
        <Icon className="size-6" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block text-lead font-semibold sm:text-heading">{action.label}</span>
        <span className={cn("mt-0.5 block text-sm leading-snug", primary ? "opacity-85" : "text-muted-foreground")}>
          {action.shortSubtitle}
        </span>
      </span>
      <LinkPending />
    </Link>
  );
}

/**
 * Work that needs a person, as counts you can tap. Only non-zero items show,
 * and each carries its number as text in a red badge, so nothing depends on
 * colour alone. With nothing waiting, a calm "All clear" picture.
 */
export function AttentionList({ items }: { items: AttentionItem[] }) {
  const open = items.filter((item) => item.count > 0);
  return (
    <nav aria-labelledby="home-needs-you" className="flex flex-col gap-2">
      <h2 id="home-needs-you" className="text-body font-semibold text-muted-foreground">
        Needs you
      </h2>
      {open.length === 0 ? (
        <p className="flex items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3 text-sm text-muted-foreground">
          <CheckCircle2 aria-hidden className="size-6 shrink-0 text-status-resolved-fg" />
          <span>
            <span className="block font-semibold text-foreground">All clear</span>
            Nothing is waiting on you.
          </span>
        </p>
      ) : (
        // One row each on a phone. Wider, the rows share the line between them, so one waiting job never leaves an empty column.
        <ul
          className={cn(
            "grid grid-cols-1 overflow-hidden rounded-xl border border-border bg-surface [&>li]:-ml-px [&>li]:-mt-px [&>li]:border-l [&>li]:border-t [&>li]:border-border",
            open.length > 1 && "md:grid-cols-2",
            open.length === 4 ? "xl:grid-cols-4" : open.length > 2 && "lg:grid-cols-3",
          )}
        >
          {open.map((item) => (
            <li key={item.key}>
              <Link
                href={item.href}
                className="relative flex h-full min-h-13 items-center gap-3.5 px-4 text-[15px] font-medium leading-tight transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring lg:min-h-12"
              >
                <AttentionIcon photo={item.photo} />
                <span className="min-w-0 flex-1">{item.label}</span>
                <span className="min-w-7 shrink-0 rounded-full bg-destructive-soft px-2 py-0.5 text-center text-[13px] font-semibold tabular-nums text-destructive">
                  {countLabel(item.count)}
                </span>
                <ChevronRight className="size-4 shrink-0 text-faint-foreground" aria-hidden />
                <LinkPending />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}

/**
 * Settings stays apart from the working tiles, as a quiet row rather than a
 * box. From `md` the rail carries Settings at its foot, so Home draws this
 * row only on a phone.
 */
export function SettingsLink({ className }: { className?: string }) {
  return (
    <Link
      href="/settings"
      prefetch={false}
      className={cn(
        "relative flex min-h-14 items-center gap-3.5 rounded-xl border border-border bg-surface px-4 text-[15px] font-semibold transition-colors hover:border-foreground/40 hover:bg-surface-hover lg:min-h-12",
        FOCUS,
        className,
      )}
    >
      <Settings aria-hidden className="size-5 shrink-0 text-muted-foreground" />
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <span>Settings</span>
        <span className="text-sm font-normal text-muted-foreground">Shop, staff, printing</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-faint-foreground" aria-hidden />
      <LinkPending />
    </Link>
  );
}
