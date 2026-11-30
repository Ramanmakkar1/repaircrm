import type * as React from "react";
import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { artIcon } from "@/components/ui/art";
import { StatusPill } from "@/components/ui/badge";
import { IconChip } from "@/components/ui/chip";
import { cn } from "@/components/ui/cn";
import { LinkPending } from "@/components/ui/link-pending";

export type PictureTileProps = {
  href: string;
  title: string;
  detail?: string;
  /** The tile's picture: an ArtKey ("cash-register") or an old picture path, drawn as an icon (components/ui/art.tsx). */
  photo: string;
  /** Count to flag, with its word ("2 ready"), so it never relies on colour alone. */
  alert?: string;
  /** Small round mark on the icon to tell look-alike tiles apart (add vs find). */
  mark?: LucideIcon;
  /** false for the long tail, so Home does not fetch thirty screens nobody is about to open. */
  prefetch?: boolean;
  /** Replaces the quiet chevron at the far end (a "Current" pill, say), so the card keeps one trailing element. */
  trailing?: React.ReactNode;
  className?: string;
};

/**
 * The card every hub and the stock shelves are built from: an icon you
 * recognise at a glance, a plain name, one line of live detail.
 *
 * From `sm` it is a compact row card, about 72px tall: a 40px icon chip on the
 * left, the name and its one line on the right, and the count pill ("2 new") or
 * a quiet chevron at the far end. On a phone it stays a small stacked tile (icon
 * above the name) so two still sit side by side. The whole card is the link.
 */
export function PictureTile({ href, title, detail, photo, alert, mark: Mark, prefetch, trailing, className }: PictureTileProps) {
  return (
    <Link
      href={href}
      prefetch={prefetch === false ? false : undefined}
      className={cn(
        "group relative flex h-full min-h-28 flex-col items-start gap-3 rounded-xl border border-border bg-surface p-3.5 text-left",
        "sm:min-h-[72px] sm:flex-row sm:items-center sm:gap-3 sm:px-4 sm:py-3.5",
        "transition-[border-color,background-color] duration-150 hover:border-border-strong hover:bg-surface-hover motion-reduce:transition-none",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        className,
      )}
    >
      <span className="relative shrink-0">
        <IconChip icon={artIcon(photo)} size="lg" tone="accent" />
        {Mark ? (
          <span className="absolute -bottom-1 -right-1 flex size-[18px] items-center justify-center rounded-full border-2 border-surface bg-accent text-accent-foreground">
            <Mark className="size-2.5" strokeWidth={3} aria-hidden />
          </span>
        ) : null}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[15px] font-semibold leading-snug text-foreground">{title}</span>
        {detail ? <span className="line-clamp-2 text-[13px] leading-snug text-muted-foreground sm:line-clamp-1">{detail}</span> : null}
      </span>
      {alert ? (
        <StatusPill tone="danger" label={alert} className="absolute right-3 top-3 sm:static sm:shrink-0" />
      ) : trailing ? (
        <span className="absolute right-3 top-3 sm:static sm:shrink-0">{trailing}</span>
      ) : (
        <ChevronRight aria-hidden className="hidden size-4 shrink-0 text-faint-foreground sm:block" />
      )}
      {/* A tap always shows it took, even while the next screen is on its way. */}
      <LinkPending />
    </Link>
  );
}
