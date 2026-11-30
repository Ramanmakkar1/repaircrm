import Link from "next/link";
import { Users, UserX } from "lucide-react";

import { cn } from "@/components/ui/cn";
import { initialsOf } from "./calendar-meta";

export type StaffChip = {
  /** "all", "unassigned" or a user id. */
  key: string;
  label: string;
  href: string;
  active: boolean;
};

/**
 * "Whose appointments": Everyone, Not assigned, then each person as their initials
 * and name. One scrolling row (it never takes a second line on a phone), every
 * chip 40px tall (48px on a touch screen), the chosen one marked `aria-current`
 * and tinted like every secondary filter (FilterChips), never solid blue: solid
 * blue is for the page's one action and the chosen day. From a laptop up the
 * page swaps this row for StaffMenu on the toolbar.
 */
export function StaffChips({ chips, className }: { chips: StaffChip[]; className?: string }) {
  if (chips.length <= 2) return null;
  return (
    <div
      role="navigation"
      aria-label="Whose appointments"
      // A phone scrolls the row sideways (with a fade at the cut edge); from a
      // tablet up every person fits, wrapping onto a second line if they must,
      // so nobody's name is cut off at the edge.
      data-scroll-fade
      className={cn("flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden", className)}
    >
      <span className="shrink-0 text-[13px] font-medium text-muted-foreground">Staff</span>
      {chips.map((chip) => (
        <Link
          key={chip.key}
          href={chip.href}
          scroll={false}
          data-touch-control
          aria-current={chip.active ? "true" : undefined}
          className={cn(
            "inline-flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border pl-1.5 pr-3 text-[14px] font-semibold transition-colors",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            chip.active
              ? "border-accent/40 bg-accent-soft text-accent-soft-foreground"
              : "border-border bg-surface text-foreground hover:border-ring",
          )}
        >
          <span
            aria-hidden
            className={cn(
              "flex size-7 items-center justify-center rounded-full text-[12px] font-semibold",
              chip.active ? "bg-surface text-accent-soft-foreground" : "bg-accent-soft text-accent-soft-foreground",
            )}
          >
            {chip.key === "all" ? (
              <Users className="size-3.5" />
            ) : chip.key === "unassigned" ? (
              <UserX className="size-3.5" />
            ) : (
              initialsOf(chip.label)
            )}
          </span>
          {chip.label}
        </Link>
      ))}
    </div>
  );
}
