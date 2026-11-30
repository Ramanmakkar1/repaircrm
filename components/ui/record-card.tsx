import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import type { LucideIcon } from "lucide-react";
import { cn } from "./cn";
import { nameInitials } from "@/lib/initials";
import { ART, artKeyFromSrc, isHomeArt, pictureSrc, type ArtKey } from "./art";

/**
 * The card every list screen is made of, so Repairs, Invoices, Customers and
 * Stock all read like the Home tiles: one big tap target, a picture or mark on
 * the left, a plain title, one quiet line, at most a few small facts, and the
 * state on the right.
 *
 *   [ visual ]  Title, up to two lines .............. [ trailing ]
 *               [ status ]
 *               one line of detail
 *               (fact) (fact) (fact)
 *
 * The status sits under the title, not beside it: on a counter tablet a pill
 * on the title's line cut every name to "Okonkwo De...".
 *
 * The whole card is the link. Status always carries its word (use StatusBadge
 * or StatusPill), never colour alone.
 */
export function RecordCard({
  href,
  visual,
  title,
  subtitle,
  meta,
  status,
  trailing,
  scroll,
  className,
}: {
  href: string;
  /** PhotoVisual, InitialsVisual or IconVisual. */
  visual?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** A row of MetaChip. Keep it to three or fewer. */
  meta?: React.ReactNode;
  /** Top right: the status badge. */
  status?: React.ReactNode;
  /** Right edge, under the status: an amount, a date, a count. */
  trailing?: React.ReactNode;
  /** Pass false when the card opens a dialog on the same page, so the list keeps its scroll position. */
  scroll?: boolean;
  className?: string;
}) {
  return (
    <Link
      href={href}
      scroll={scroll}
      className={cn(
        "group flex min-h-[76px] items-center gap-3.5 rounded-xl border border-border bg-surface px-4 py-3.5",
        "transition-[border-color,transform] duration-150 hover:border-ring active:scale-[0.99]",
        "motion-reduce:transition-none motion-reduce:active:scale-100",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      {visual ? <span className="shrink-0">{visual}</span> : null}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="line-clamp-2 min-w-0 text-[15px] font-semibold leading-snug [overflow-wrap:anywhere]">{title}</span>
        {status ? <span className="flex min-w-0 flex-wrap items-center">{status}</span> : null}
        {subtitle ? <span className="line-clamp-2 text-[13px] leading-snug text-muted-foreground">{subtitle}</span> : null}
        {meta ? <span className="mt-1 flex flex-wrap items-center gap-1">{meta}</span> : null}
      </span>
      {trailing ? <span className="shrink-0 self-stretch text-right">{trailing}</span> : null}
    </Link>
  );
}

/**
 * The responsive grid for a page of RecordCards: full-width rows on a phone
 * and a counter tablet (up to 1024px, where two columns squeezed each card to
 * ~370px and stacked its chips one per line), two columns on a laptop, three
 * on a wide screen.
 */
export function RecordGrid({ children, className }: { children: React.ReactNode; className?: string }) {
  return <ul className={cn("grid grid-cols-1 gap-2.5 lg:grid-cols-2 2xl:grid-cols-3", className)}>{children}</ul>;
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

/** Initials in a soft circle: the picture for a person or a business. */
export function InitialsVisual({ name, className }: { name: string; className?: string }) {
  const initials = nameInitials(name);
  return (
    <span
      aria-hidden
      // Bold, so the 20px initials count as large text: blue on the soft fill is 4.3:1, enough for large text only.
      className={cn("flex size-11 items-center justify-center rounded-full bg-accent-soft text-[14px] font-semibold text-accent-soft-foreground", className)}
    >
      {initials}
    </span>
  );
}

/** A big icon in a soft square, for records with no picture (an invoice, a purchase order). */
export function IconVisual({ icon: Icon, className }: { icon: LucideIcon; className?: string }) {
  return (
    <span aria-hidden className={cn("flex size-11 items-center justify-center rounded-full bg-accent-soft text-accent-soft-foreground", className)}>
      <Icon className="size-5" strokeWidth={1.8} />
    </span>
  );
}

/** A small fact on a card: "Due in 23h", "Parts: 1 ordered". Words always; the tone only adds emphasis. */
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
        "inline-flex items-center gap-1 rounded-md px-1.5 py-[3px] text-[12px] font-medium leading-none",
        tone === "alert" ? "bg-destructive-soft text-destructive" : "bg-surface-hover text-muted-foreground",
      )}
    >
      {Icon ? <Icon className="size-3 shrink-0" aria-hidden /> : null}
      {children}
    </span>
  );
}
