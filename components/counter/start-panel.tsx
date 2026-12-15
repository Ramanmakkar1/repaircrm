"use client";

import Link from "next/link";
import Image from "next/image";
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
  Smartphone,
  Truck,
  Tv,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { AttentionItem } from "@/components/counter/attention";
import { countLabel } from "@/components/counter/attention";
import { useShopProfile } from "@/components/shop-profile/shop-profile-provider";
import { cn } from "@/components/ui/cn";
import { LinkPending } from "@/components/ui/link-pending";
import type { CounterCardIconKey, PrimaryActionDef } from "@/lib/shop-profile-ui";
import { primaryActionFor, secondaryActionFor } from "./start-actions";
import { HOME_ART } from "./home-art";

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
    <div className={cn("grid gap-3 lg:grid-cols-1", secondary ? "grid-cols-2" : "grid-cols-1")}>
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
        "relative flex min-h-24 flex-col justify-between gap-2.5 rounded-2xl p-4 sm:min-h-0 sm:flex-row sm:items-center sm:justify-start sm:gap-4 sm:p-4",
        primary
          ? "bg-accent text-accent-foreground hover:bg-accent-hover"
          : "border-2 border-foreground/85 bg-surface text-foreground hover:bg-surface-hover",
        PRESS,
        FOCUS,
      )}
    >
      <span
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-xl",
          primary ? "bg-accent-foreground/12" : "bg-surface-hover",
        )}
      >
        <Icon className="size-6" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block text-lead font-semibold sm:text-heading">{action.label}</span>
        <span className={cn("mt-0.5 block text-sm leading-snug", primary ? "opacity-85" : "text-muted-foreground")}>
          <span className="sm:hidden">{action.shortSubtitle}</span>
          <span className="hidden sm:inline">{action.subtitle}</span>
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
        <p className="flex items-center gap-3 rounded-2xl border border-border bg-surface px-3 py-2.5 text-sm text-muted-foreground">
          <Image src={HOME_ART.allClear} alt="" width={44} height={44} unoptimized className="size-11 shrink-0 object-contain" />
          <span>
            <span className="block font-semibold text-foreground">All clear</span>
            Nothing is waiting on you.
          </span>
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-2 lg:grid-cols-1 lg:gap-1.5">
          {open.map((item) => (
            <li key={item.key}>
              <Link
                href={item.href}
                className={cn(
                  "relative flex h-full min-h-12 items-center justify-between gap-1.5 rounded-xl border border-border bg-surface px-2.5 text-sm font-medium leading-tight min-[400px]:px-3 transition-colors hover:border-foreground/40 hover:bg-surface-hover sm:px-4 sm:text-base",
                  FOCUS,
                )}
              >
                {/* Under 400px two tiles share a row, so the short word keeps each label on one line. */}
                <span className="min-w-0">
                  <span className="min-[400px]:hidden" aria-hidden>{item.short}</span>
                  <span className="max-[399px]:sr-only">{item.label}</span>
                </span>
                <span className="min-w-8 shrink-0 rounded-full bg-destructive px-2.5 py-0.5 text-center text-sm font-semibold tabular-nums text-destructive-foreground">
                  {countLabel(item.count)}
                </span>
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
        "relative flex min-h-14 items-center gap-3 rounded-xl border border-border bg-surface px-3 text-base font-semibold transition-colors hover:border-foreground/40 hover:bg-surface-hover lg:min-h-12",
        FOCUS,
        className,
      )}
    >
      <Image src={HOME_ART.settings} alt="" width={40} height={40} unoptimized className="size-10 shrink-0 object-contain" />
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <span>Settings</span>
        <span className="text-sm font-normal text-muted-foreground">Shop, staff, printing</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-faint-foreground" aria-hidden />
      <LinkPending />
    </Link>
  );
}
