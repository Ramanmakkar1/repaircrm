import * as React from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/components/ui/cn";

/**
 * The look of a quick action on the customer screen. On a phone it is a soft
 * box with the icon above a 12px label, 80px tall (four sit in a row, and the
 * header's grid never lets a column go narrower than its longest word, so
 * "appointment" stays inside its box); from `sm`
 * it is an ordinary 40px button, icon beside its label, in one row with New
 * repair. One class string so the link tiles here and the two menu tiles
 * (Message, More) are the same size and shape. Colours come from theme tokens only.
 */
export const QUICK_TILE_CLASS = cn(
  "flex min-h-20 w-full flex-col items-center justify-start gap-1.5 rounded-xl border border-border bg-surface-hover px-1.5 pt-3 text-[12px] font-semibold leading-tight text-foreground",
  "transition-[border-color,transform] duration-150 hover:border-ring active:scale-[0.98]",
  "motion-reduce:transition-none motion-reduce:active:scale-100",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
  "sm:h-10 sm:min-h-0 sm:w-auto sm:flex-row sm:justify-center sm:gap-2 sm:rounded-lg sm:border-border-strong sm:bg-surface sm:px-3.5 sm:pt-0 sm:text-[14px] sm:font-medium sm:hover:bg-surface-hover sm:active:scale-100",
  "[&_svg]:size-6 [&_svg]:shrink-0 [&_svg]:text-accent-soft-foreground sm:[&_svg]:size-4",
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
