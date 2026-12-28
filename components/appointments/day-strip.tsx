import Link from "next/link";

import { cn } from "@/components/ui/cn";
import { RevealActiveTab } from "@/components/ui/reveal-active-tab";
import { visitsWord, type StripDay } from "./agenda";

/**
 * The week as seven compact day chips: "Today Oct 4 / 2 visits". Tapping one
 * opens that day. The chosen day is filled; today says "Today" in words, so it
 * is never found by colour alone. On a phone the row scrolls sideways and the
 * chosen day is brought into view.
 */
export function DayStrip({
  days,
  dayHref,
  className,
}: {
  days: StripDay[];
  dayHref: (key: string) => string;
  className?: string;
}) {
  return (
    <RevealActiveTab>
      <div
        role="navigation"
        aria-label="Days of the week"
        className={cn(
          // The whole week on screen at every width: a phone shows "Mon 28" and the number booked.
          "grid grid-cols-7 gap-1 sm:gap-2",
          className,
        )}
      >
        {days.map((day) => (
          <Link
            key={day.key}
            href={dayHref(day.key)}
            scroll={false}
            data-touch-control
            aria-current={day.selected ? "page" : undefined}
            className={cn(
              "flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-lg border px-0.5 py-1.5 text-center transition-colors active:bg-surface-hover sm:px-2",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              day.selected
                ? "border-border-strong bg-selected text-foreground"
                : day.isToday
                  ? "border-brand-ink bg-surface text-foreground hover:bg-surface-hover"
                  : "border-border bg-surface text-foreground hover:border-ring",
            )}
          >
            {/* The day and its date on one line where there is room (a laptop), stacked on a narrow screen. */}
            <span className="flex flex-col items-center leading-tight lg:flex-row lg:items-baseline lg:gap-1.5">
              <span className={cn("text-[12px] sm:text-[14px]", day.isToday ? "font-bold" : "font-semibold")}>{day.label}</span>
              <span className={cn("text-[12.5px]", "text-muted-foreground")}>
                <span className="max-sm:sr-only">{day.date}</span>
                <span aria-hidden className="rf-num text-[16px] font-semibold text-foreground sm:hidden">{day.date.replace(/^\D+/, "")}</span>
              </span>
            </span>
            <span
              className={cn(
                day.visits === 0 && "max-sm:sr-only",
                "rf-num rounded-full px-1.5 py-px text-[12px] font-medium leading-4",
                day.selected
                  ? "bg-surface text-foreground"
                  : day.visits > 0
                    ? "bg-accent-soft text-accent-soft-foreground"
                    : "text-muted-foreground",
              )}
            >
              <span className="max-sm:sr-only">{visitsWord(day.visits)}</span>
              <span aria-hidden className="sm:hidden">{day.visits}</span>
            </span>
          </Link>
        ))}
      </div>
    </RevealActiveTab>
  );
}
