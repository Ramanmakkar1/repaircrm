import * as React from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/components/ui/cn";

/**
 * The look of a quick action on the customer screen: an ordinary 40px button,
 * icon beside its label. On a phone the row they sit in (`data-action-row`,
 * globals.css) draws them as icon-over-word tiles. One class string so the
 * links here and the two menus (Message, More) match.
 */
export const QUICK_TILE_CLASS = cn(
  "inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-border-strong bg-surface px-3.5 text-[14px] font-medium leading-tight text-foreground",
  "transition-colors duration-150 hover:bg-surface-hover motion-reduce:transition-none",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
  "[&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-accent-soft-foreground",
);

/** A quick tile that is a plain link. */
export function QuickTile({
  href,
  icon: Icon,
  children,
  className,
}: {
  href: string;
  icon: LucideIcon;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link href={href} data-touch-control className={cn(QUICK_TILE_CLASS, className)}>
      <Icon aria-hidden />
      <span className="text-center leading-tight">{children}</span>
    </Link>
  );
}
