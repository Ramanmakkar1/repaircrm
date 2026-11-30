import * as React from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/components/ui/cn";

/**
 * One quick-action tile, pressable anywhere.
 *
 * On a phone it is a small tile (a soft icon square above one plain word, 72px
 * tall at least, taking the width of its grid cell so the word wraps and every
 * tile is the same size). From `sm` it is a 40px row the size of the screen's
 * other controls: the icon beside the word (13.5px), left-aligned.
 */
export const TILE_CLASS = cn(
  "flex min-h-[4.5rem] min-w-0 flex-col items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-2 py-2.5 text-center",
  // lg: two to a row in the 21rem side column; a hair less padding keeps "Message customer" on one line there.
  "sm:min-h-10 sm:flex-row sm:justify-start sm:gap-2 sm:rounded-lg sm:px-2.5 sm:py-1.5 sm:text-left lg:px-2",
  "transition-[border-color,background-color,transform] duration-150 hover:border-ring sm:hover:border-border-strong sm:hover:bg-surface-hover active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
);

export function TileFace({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <>
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-soft-foreground sm:size-auto sm:bg-transparent"
      >
        <Icon className="size-[18px] sm:size-4" strokeWidth={1.9} />
      </span>
      {/* From `sm` the same 13.5px as the rest of the side column's controls (no smaller size at lg). */}
      <span className="text-label font-semibold leading-tight text-foreground sm:text-[13.5px] sm:font-medium">{label}</span>
    </>
  );
}

/**
 * The shared EmptyState sized for the inside of a card or a tab.
 *
 * On a phone it stays the stacked moment: a 40px icon square above a card-title
 * heading and the hint. From `sm` it is one compact row (~64px), so an empty
 * card does not push the next one below the fold:
 *
 *   [icon]  No parts on order
 *           Order one and the repair shows what it is waiting for…
 *
 * (EmptyState is shared app-wide, so the card that holds one asks for this.)
 */
export const EMPTY_IN_CARD = cn(
  "gap-2 px-5 py-7",
  "[&>span:first-child]:mb-0.5 [&>span:first-child]:size-10 [&>span:first-child]:rounded-lg [&>span:first-child>svg]:size-5",
  "[&_p:first-child]:text-[15px] [&_p+p]:text-label",
  "sm:flex-row sm:items-center sm:justify-start sm:gap-3 sm:px-4 sm:py-3.5 sm:text-left",
  "sm:[&>span:first-child]:mb-0 sm:[&>span:first-child]:size-9 sm:[&>span:first-child>svg]:size-[18px] sm:[&>div]:gap-0.5",
);
