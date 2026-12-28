import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "./cn";

const ARROW =
  "flex size-12 shrink-0 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-surface-hover active:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

/**
 * Moving between weeks or days on a phone, as one row: back, the dates on
 * screen, forward, and Today when you are somewhere else. Appointments and the
 * time clock share it; from `sm` each keeps its worded buttons.
 */
export function PeriodNav({
  title,
  prevHref,
  nextHref,
  homeHref,
  homeLabel = "Today",
  atHome,
  unit = "week",
  className,
}: {
  title: string;
  prevHref: string;
  nextHref: string;
  homeHref: string;
  homeLabel?: string;
  /** Already showing today (or this week): the way back is left out. */
  atHome: boolean;
  unit?: "week" | "day";
  className?: string;
}) {
  return (
    <nav aria-label={`Choose the ${unit}`} className={cn("flex items-center rounded-xl border border-border bg-surface", className)}>
      <Link href={prevHref} scroll={false} aria-label={`Previous ${unit}`} className={ARROW}>
        <ChevronLeft aria-hidden className="size-5" />
      </Link>
      <p aria-live="polite" className="min-w-0 flex-1 truncate text-center text-[15px] font-semibold">
        {title}
      </p>
      <Link href={nextHref} scroll={false} aria-label={`Next ${unit}`} className={ARROW}>
        <ChevronRight aria-hidden className="size-5" />
      </Link>
      {atHome ? null : (
        <Link
          href={homeHref}
          scroll={false}
          className="flex min-h-12 shrink-0 items-center border-l border-border px-3.5 text-[14px] font-semibold text-accent-soft-foreground active:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          {homeLabel}
        </Link>
      )}
    </nav>
  );
}
