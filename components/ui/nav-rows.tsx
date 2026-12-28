import type * as React from "react";
import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";

import { cn } from "./cn";
import { LinkPending } from "./link-pending";

/**
 * A menu of places as grouped rows: Settings and More tools. The group's name
 * sits on the left (above it on a phone) and its places are one panel, a
 * hairline between rows.
 */
export function NavGroup({ id, label, children }: { id: string; label?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={label ? id : undefined} className={cn("grid gap-2.5", label && "lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-6")}>
      {label ? (
        <h2 id={id} className="text-[15px] font-semibold leading-tight text-foreground lg:pt-4">
          {label}
        </h2>
      ) : null}
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">{children}</ul>
    </section>
  );
}

/** One place: a plain icon, its name, one line, and its state in words at the end. The whole row is the link. */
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
    <li>
      <Link
        {...link}
        className="group relative flex min-h-16 items-center gap-3.5 px-4 py-2.5 transition-colors duration-150 hover:bg-surface-hover/60 active:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring motion-reduce:transition-none"
      >
        <span aria-hidden className="flex size-6 shrink-0 items-center justify-center text-muted-foreground">
          {visual ?? (Icon ? <Icon className="size-5" strokeWidth={1.8} /> : null)}
        </span>
        {/* On a phone the state drops under the words, so it never squeezes them. */}
        <span className={cn("flex min-w-0 flex-1", inline ? "items-center gap-3" : "flex-col items-start gap-1.5 sm:flex-row sm:items-center sm:gap-4")}>
          <span className={cn("flex min-w-0 flex-col gap-0.5", inline ? "flex-1" : "sm:flex-1")}>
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
