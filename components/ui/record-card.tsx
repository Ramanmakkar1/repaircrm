import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import type { LucideIcon } from "lucide-react";
import { cn } from "./cn";
import { nameInitials } from "@/lib/initials";
import { ART, artKeyFromSrc, isHomeArt, pictureSrc, type ArtKey } from "./art";

/**
 * One record in a list, so Repairs, Invoices, Customers and Stock all read the
 * same way. The whole row is the link.
 *
 * Inside a `RecordGrid` it is a row of one panel. Where the list is wide
 * (768px and up, measured on the list, not the screen) the parts are columns,
 * so names, dates and amounts line up down the page:
 *
 *   [visual] Title          detail        ● Status    fact · fact      $450.00
 *            subtitle                                                  due
 *
 * Where it is narrow (a phone, a side column) they stack under the title:
 *
 *   [visual] Title, up to two lines                                    $450.00
 *            subtitle                                                  due
 *            ● Status  fact  fact
 *
 * On its own, outside a list, it draws its own border.
 *
 * COLUMNS: `undefined` means this list has no such column. Pass `null` when the
 * list has the column but this record has nothing in it, so the row keeps the
 * empty cell and the columns after it still line up.
 *
 * Status always carries its word (use StatusBadge or StatusPill), never colour
 * alone. A late record says so in words; the row itself is never outlined red.
 */
export function RecordCard({
  href,
  visual,
  title,
  subtitle,
  detail,
  meta,
  status,
  trailing,
  scroll,
  className,
  trailingClassName,
}: {
  href: string;
  /** PhotoVisual, InitialsVisual or IconVisual. Leave it out when every row would show the same icon. */
  visual?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** A second column of words: how to reach a customer, what an enquiry asked. */
  detail?: React.ReactNode;
  /** A few MetaChip facts. Keep it to three or fewer. */
  meta?: React.ReactNode;
  /** The status pill, in its own column. */
  status?: React.ReactNode;
  /** Right edge: an amount, a count. */
  trailing?: React.ReactNode;
  /** Pass false when the card opens a dialog on the same page, so the list keeps its scroll position. */
  scroll?: boolean;
  className?: string;
  /** The width of the right-hand column, when 112px is wrong for it. */
  trailingClassName?: string;
}) {
  const has = (slot: React.ReactNode) => slot !== undefined;
  return (
    <Link
      href={href}
      scroll={scroll}
      className={cn(
        "group flex min-h-[68px] w-full items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3 @3xl:gap-3.5",
        "transition-colors duration-150 hover:bg-surface-hover/60 active:bg-surface-hover motion-reduce:transition-none",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        // A row of the list's panel: the panel owns the border and the corners.
        "in-data-record-list:rounded-none in-data-record-list:border-0 in-data-record-list:bg-transparent in-data-record-list:hover:bg-surface-hover/60 in-data-record-list:active:bg-surface-hover",
        className,
      )}
    >
      {visual ? <span className="shrink-0">{visual}</span> : null}
      <span className="flex min-w-0 flex-1 flex-col gap-1 @3xl:flex-row @3xl:items-center @3xl:gap-5">
        <span className="flex min-w-0 flex-col gap-0.5 @3xl:flex-[5] @3xl:basis-0">
          <span className="line-clamp-2 min-w-0 text-[15px] font-semibold leading-snug [overflow-wrap:anywhere] @3xl:text-[14px]">{title}</span>
          {subtitle ? <span className="line-clamp-2 text-[13px] leading-snug text-muted-foreground">{subtitle}</span> : null}
        </span>
        {has(detail) ? (
          <span className={cn("min-w-0 text-[13px] leading-snug text-muted-foreground @3xl:flex-[4] @3xl:basis-0", !detail && "hidden @3xl:block")}>
            {detail}
          </span>
        ) : null}
        {/* One wrapping line of status and facts when stacked; two separate columns when wide. */}
        {has(status) || has(meta) ? (
          <span className={cn("flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 @3xl:contents", !status && !meta && "hidden")}>
            {has(status) ? (
              <span className={cn("flex min-w-0 items-center @3xl:w-40 @3xl:shrink-0", !status && "hidden @3xl:flex")}>{status}</span>
            ) : null}
            {has(meta) ? (
              <span className={cn("flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 @3xl:flex-[4] @3xl:gap-x-3 @3xl:basis-0", !meta && "hidden @3xl:flex")}>
                {meta}
              </span>
            ) : null}
          </span>
        ) : null}
      </span>
      {has(trailing) ? (
        <span className={cn("shrink-0 text-right @3xl:w-28", !trailing && "hidden @3xl:block", trailingClassName)}>{trailing}</span>
      ) : null}
    </Link>
  );
}

/**
 * The list of RecordCards: one panel, a hairline between rows. The panel is the
 * rows' container, so a list in a narrow side column stacks its rows the way a
 * phone does, whatever the screen.
 *
 * A child that draws its own box (`rounded border`) loses it here: rows never
 * become cards inside a card.
 */
export function RecordGrid({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <ul
      data-record-list=""
      className={cn(
        "@container overflow-hidden rounded-xl border border-border bg-surface",
        "[&>li]:rounded-none [&>li]:border-x-0 [&>li]:border-b-0 [&>li]:border-t [&>li]:border-border [&>li:first-child]:border-t-0",
        className,
      )}
    >
      {children}
    </ul>
  );
}

/** A product or device photo on its white canvas (photos are shot on white, in every theme). */
export function PhotoVisual({ src, alt = "", className }: { src: string; alt?: string; className?: string }) {
  // A Home hub picture (decorative art) is drawn as an icon, the same in Light
  // and Dark. A device or a part is always its photo.
  const art = isHomeArt(src) || !pictureSrc(src) ? artKeyFromSrc(src) : null;
  if (art) {
    return (
      <span aria-hidden className={cn("flex size-14 items-center justify-center rounded-lg bg-accent-soft text-accent-soft-foreground", className)}>
        <ArtGlyph art={art} />
      </span>
    );
  }
  return (
    <span className={cn("rf-photo-frame relative block size-14 overflow-hidden rounded-lg border border-border", className)}>
      <Image src={pictureSrc(src) ?? src} alt={alt} fill sizes="56px" className="object-contain p-1.5" />
    </span>
  );
}

function ArtGlyph({ art }: { art: ArtKey }) {
  const Icon = ART[art];
  return <Icon className="size-1/2" strokeWidth={1.7} />;
}

/** Five calm tints (the status tints, which are AA in light and dark). Red is left out: it means late. */
const PERSON_TINT = [
  "bg-status-new-bg text-status-new-fg",
  "bg-status-ready-bg text-status-ready-fg",
  "bg-status-waiting-bg text-status-waiting-fg",
  "bg-status-in-progress-bg text-status-in-progress-fg",
  "bg-status-resolved-bg text-status-resolved-fg",
];

/** The same person is the same tint everywhere, so a list can be scanned. */
export function personTint(name: string): string {
  let sum = 0;
  for (const letter of name.trim().toLowerCase()) sum = (sum * 31 + letter.codePointAt(0)!) % 9973;
  return PERSON_TINT[sum % PERSON_TINT.length];
}

/** Initials in a softly tinted circle: the picture for a person or a business. The tint only tells people apart; it has no meaning. */
export function InitialsVisual({ name, className }: { name: string; className?: string }) {
  const initials = nameInitials(name);
  return (
    <span
      aria-hidden
      className={cn("flex size-10 items-center justify-center rounded-full text-[13px] font-semibold", personTint(name), className)}
    >
      {initials}
    </span>
  );
}

/** A big icon in a soft square, for records with no picture (an invoice, a purchase order). */
export function IconVisual({ icon: Icon, className }: { icon: LucideIcon; className?: string }) {
  return (
    <span aria-hidden className={cn("flex size-10 items-center justify-center rounded-full bg-avatar text-muted-foreground", className)}>
      <Icon className="size-5" strokeWidth={1.8} />
    </span>
  );
}

/**
 * A small fact on a row: "Due in 23h", "Parts: 1 ordered". Plain quiet words,
 * so the few that matter (`tone="alert"`: late, owed) are the only pills.
 */
export function MetaChip({
  children,
  icon: Icon,
  tone = "neutral",
}: {
  children: React.ReactNode;
  icon?: LucideIcon;
  tone?: "neutral" | "alert";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-[13px] leading-snug",
        tone === "alert" ? "rounded-md bg-destructive-soft px-1.5 text-[12px] font-medium leading-5 text-destructive" : "text-muted-foreground",
      )}
    >
      {Icon ? <Icon className="size-3.5 shrink-0" aria-hidden /> : null}
      {children}
    </span>
  );
}
