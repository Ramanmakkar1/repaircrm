import type * as React from "react";
import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";

import { cn } from "./cn";
import { LinkPending } from "./link-pending";

/**
 * A menu of places: Settings and More tools. The group's name sits above its
 * places. On a phone they are one panel, a hairline between rows; from `sm`
 * they are a grid of cards, so a wide screen is used and nothing is a metre
 * from its own arrow.
 */
export function NavGroup({ id, label, children }: { id: string; label?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={label ? id : undefined} className="grid gap-2.5 sm:gap-3">
      {label ? (
        <h2 id={id} className="text-[15px] font-semibold leading-tight text-foreground sm:text-[17px]">
          {label}
        </h2>
      ) : null}
      <ul className="overflow-hidden rounded-xl border border-border bg-surface max-sm:divide-y max-sm:divide-border sm:grid sm:grid-cols-2 sm:gap-3 sm:overflow-visible sm:rounded-none sm:border-0 sm:bg-transparent xl:grid-cols-3">{children}</ul>
    </section>
  );
}

/** One place: its icon on a blue tint, its name, one line, and its state in words at the end. The whole row is the link. */
export function NavRow({
  icon: Icon,
  visual,
  title,
  detail,
  trailing,
  inline = false,
  ...link
}: Omit<React.ComponentProps<typeof Link>, "title" | "className" | "children"> & {
  icon?: LucideIcon;
  /** In place of the icon: a person's initials. */
  visual?: React.ReactNode;
  title: string;
  detail?: string;
  /** A StatusPill: something waiting, or how this is set. */
  trailing?: React.ReactNode;
  /** Keep a short state ("2 new") at the end of the row on a phone too, instead of under the words. */
  inline?: boolean;
  [data: `data-${string}`]: string | undefined;
}) {
  return (
    <li className="sm:rounded-xl sm:border sm:border-border sm:bg-surface sm:shadow-xs sm:transition-[border-color,box-shadow] sm:hover:border-ring/50 sm:hover:shadow-md motion-reduce:transition-none">
      <Link
        {...link}
        className="group relative flex h-full min-h-16 items-center gap-3.5 px-4 py-2.5 transition-colors duration-150 active:bg-surface-hover max-sm:hover:bg-surface-hover/60 sm:min-h-20 sm:rounded-xl sm:py-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring motion-reduce:transition-none"
      >
        <span aria-hidden className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg", visual ? null : "bg-accent-soft text-accent-soft-foreground")}>
          {visual ?? (Icon ? <Icon className="size-5" strokeWidth={1.8} /> : null)}
        </span>
        {/* The state drops under the words, so it never squeezes them. */}
        <span className={cn("flex min-w-0 flex-1", inline ? "items-center gap-3" : "flex-col items-start gap-1.5")}>
          <span className={cn("flex min-w-0 flex-col gap-0.5", inline && "flex-1")}>
            <span className="text-[14.5px] font-semibold leading-snug text-foreground">{title}</span>
            {detail ? <span className="text-[13px] leading-snug text-muted-foreground">{detail}</span> : null}
          </span>
          {trailing ? <span className="shrink-0">{trailing}</span> : null}
        </span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-faint-foreground" />
        <LinkPending />
      </Link>
    </li>
  );
}
