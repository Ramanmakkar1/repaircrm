"use client";

import * as React from "react";
import { Check } from "lucide-react";

import { cn } from "@/components/ui/cn";
import type { VisitTile } from "./flow";
import { ArtIcon } from "@/components/ui/art";

/**
 * The boxes the booking is made of. The same family as the check-in's tiles
 * (components/tickets/intake/tiles.tsx), sized for a dialog: every one is a real
 * button with aria-pressed, 40px or taller (48px on a touch screen, from
 * globals.css), and a chosen one is outlined and ticked or filled, never colour alone.
 */

const BASE =
  "relative flex min-w-0 select-none items-center rounded-lg border text-left transition-[border-color,background-color,transform] duration-150 " +
  "active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** What the visit is for: the photo on its white canvas, the name beside it. */
export function VisitTileButton({
  tile,
  selected,
  onClick,
  className,
}: {
  tile: VisitTile;
  selected: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        BASE,
        "min-h-15 gap-3 rounded-xl bg-surface p-2 pr-3",
        selected ? "border-accent ring-1 ring-accent" : "border-border hover:border-ring",
        className,
      )}
    >
      <span className="relative block shrink-0">
        <ArtIcon art={tile.photo} size="xl" className="size-11 rounded-lg [&>svg]:size-5" />
        {selected ? (
          <span
            aria-hidden
            className="absolute -left-1 -top-1 flex size-5 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-sm"
          >
            <Check className="size-3" strokeWidth={3} />
          </span>
        ) : null}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[14px] font-semibold leading-tight [overflow-wrap:anywhere] sm:text-[15px]">{tile.label}</span>
        <span className="hidden text-[12.5px] leading-snug text-muted-foreground sm:block">{tile.detail}</span>
      </span>
    </button>
  );
}

/** Today / Tomorrow / Next week, with the date each one means underneath. Filled when chosen: three share a narrow column, so no room for a tick. */
export function DayTile({
  title,
  detail,
  selected,
  onClick,
}: {
  title: string;
  detail: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        BASE,
        "min-h-12 flex-col justify-center gap-0.5 px-1 py-1.5 text-center",
        selected ? "border-accent bg-accent text-accent-foreground" : "border-border bg-surface hover:border-ring",
      )}
    >
      <span className="whitespace-nowrap text-[14px] font-semibold leading-tight">{title}</span>
      <span className={cn("text-[12px] leading-tight", selected ? "text-accent-foreground/80" : "text-muted-foreground")}>
        {detail}
      </span>
    </button>
  );
}

/** One start time: "9 AM". Filled when chosen. */
export function SlotTile({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        BASE,
        "min-h-10 justify-center px-1 text-center text-[14px] font-semibold leading-tight",
        selected ? "border-accent bg-accent text-accent-foreground" : "border-border bg-surface hover:border-ring",
      )}
    >
      {label}
    </button>
  );
}

/** A length of time: "30 min". Four fit across a tablet column, so it is filled when chosen, not ticked. */
export function ChoiceChip({
  children,
  selected,
  onClick,
}: {
  children: React.ReactNode;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        BASE,
        "min-h-10 justify-center px-1.5 text-center text-[14px] font-semibold leading-tight",
        selected ? "border-accent bg-accent text-accent-foreground" : "border-border bg-surface hover:border-ring",
      )}
    >
      {children}
    </button>
  );
}
