import Link from "next/link";
import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { artIcon } from "@/components/ui/art";
import { cn } from "@/components/ui/cn";
import { LinkPending } from "@/components/ui/link-pending";

export type HomeTileProps = {
  href: string;
  title: string;
  detail?: string;
  /** A picture name from components/counter/home-art.ts, drawn as its icon (components/ui/art.tsx). */
  picture: string;
  /** An icon that says it better than the picture's own. */
  icon?: LucideIcon;
  /** Count to flag, with its word ("2 ready"), so it never relies on colour alone. */
  alert?: string;
  /** false for the long tail, so Home does not fetch thirty screens nobody is about to open. */
  prefetch?: boolean;
  className?: string;
};

/**
 * The one tile Home is built from: an icon, a plain name, one line of live
 * detail. The whole tile is the tap target. Every icon is the same line and
 * the same blue, so a wall of them reads as one set.
 */
export function HomeTile({ href, title, detail, picture, icon, alert, prefetch, className }: HomeTileProps) {
  return (
    <Link
      href={href}
      prefetch={prefetch === false ? false : undefined}
      className={cn(
        "group relative flex h-full min-h-32 flex-col justify-between gap-4 overflow-hidden rounded-xl border border-border bg-surface p-4 shadow-xs sm:min-h-36 sm:p-5",
        "transition-[border-color,box-shadow,transform] duration-150 hover:border-ring/50 hover:shadow-md active:scale-[0.98]",
        "motion-reduce:transition-none motion-reduce:active:scale-100",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        className,
      )}
    >
      <span className="flex items-start justify-between gap-2">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-soft-foreground">
          {React.createElement(icon ?? artIcon(picture), { "aria-hidden": true, className: "size-6" })}
        </span>
        {alert ? <span className="rounded-full bg-destructive-soft px-2.5 py-0.5 text-label font-semibold text-destructive">{alert}</span> : null}
      </span>
      <span className="flex flex-col gap-0.5">
        <span className="text-body font-semibold sm:text-lead">{title}</span>
        {detail ? <span className="text-label text-muted-foreground">{detail}</span> : null}
      </span>
      {/* A tap always shows it took, even while the next screen is still on its way. */}
      <LinkPending />
    </Link>
  );
}
