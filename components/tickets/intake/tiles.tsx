"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, ExternalLink, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Label } from "@/components/ui/label";
import { IconChip } from "@/components/ui/chip";
import { ART, artKeyForBox, pictureSrc } from "@/components/ui/art";

/**
 * The boxes the check-in is made of. Every one is a real button with
 * aria-pressed and a tick when chosen (shape as well as colour). Desktop sized
 * (40px controls, 14px words); a touch screen gets its 48px floor from
 * globals.css. Same family as the Home PictureTile and the Sell screen's tiles.
 *
 * `compact` (the staff check-in): from a tablet up a picture box is a row, the
 * photo small on the left and its name beside it, about 68px tall; a phone keeps
 * the picture-above-name box.
 */

export const TILE =
  "group relative flex min-w-0 flex-col overflow-hidden rounded-xl border bg-surface text-left transition-[border-color,transform] duration-150 " +
  "active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function tone(selected: boolean) {
  return selected ? "border-accent ring-1 ring-accent" : "border-border hover:border-ring";
}

export function Tick({ compact = false }: { compact?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "absolute right-2 top-2 flex size-6 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-sm",
        // In a row the tick sits at the right end, clear of the photo and the name.
        compact && "sm:right-2.5 sm:top-1/2 sm:size-5 sm:-translate-y-1/2",
      )}
    >
      <Check className={cn("size-3.5", compact && "sm:size-3")} strokeWidth={3} />
    </span>
  );
}

export function Caption({ title, detail, className }: { title: string; detail?: string; className?: string }) {
  return (
    <span className={cn("flex flex-col gap-0.5 px-2.5 pb-2.5 pt-2", className)}>
      <span className="text-[14px] font-semibold leading-tight [overflow-wrap:anywhere]">{title}</span>
      {detail ? <span className="text-[12.5px] leading-snug text-muted-foreground [overflow-wrap:anywhere]">{detail}</span> : null}
    </span>
  );
}

/** A picture box laid out as a row from a tablet up (see `compact` above). */
const ROW = "sm:min-h-[68px] sm:flex-row sm:items-center sm:gap-3 sm:p-1.5 sm:pr-3";
/** The caption beside the photo in a row: no padding of its own, room for the tick. */
const ROW_CAPTION = "sm:flex-1 sm:p-0 sm:pr-5";

/**
 * The picture half of a box: the device or problem as its photo (the phone,
 * the battery, the charging port) on the light photo frame, the same in Light
 * and Dark. A box with no picture gets its icon in a soft blue square. Shared
 * by the check-in tiles and by the editor in Settings, so the owner sees
 * exactly what staff will see.
 */
export function TileFace({ photo, icon: Icon, compact = false }: { photo?: string | null; icon?: LucideIcon; compact?: boolean }) {
  const src = pictureSrc(photo);
  if (src) {
    return (
      <span
        className={cn(
          "rf-photo-frame relative block aspect-[3/2] w-full border-b border-border",
          // A row: the photo as a 56px square on its frame, still the real photo.
          compact && "sm:aspect-square sm:size-14 sm:shrink-0 sm:rounded-lg sm:border",
        )}
      >
        <Image
          src={src}
          alt=""
          fill
          sizes={compact ? "(max-width: 640px) 45vw, 56px" : "(max-width: 640px) 45vw, 180px"}
          className={cn("object-contain p-1.5", compact && "sm:p-1")}
        />
      </span>
    );
  }
  const art = artKeyForBox(photo);
  const Glyph = art ? ART[art] : Icon;
  return (
    <span className={cn("flex aspect-[3/2] w-full items-center justify-center", compact && "sm:aspect-auto sm:size-14 sm:shrink-0")}>
      {Glyph ? (
        <IconChip
          icon={Glyph}
          size="xl"
          tone="accent"
          className={compact ? "sm:size-10 sm:rounded-lg sm:[&>svg]:size-5" : undefined}
        />
      ) : null}
    </span>
  );
}

/**
 * The box that opens a longer list in place ("More devices"). A disclosure, not a choice: it says
 * aria-expanded rather than aria-pressed, and never shows a tick.
 */
export function MoreTile({
  icon,
  title,
  detail,
  expanded,
  onClick,
  className,
  compact = false,
  ...rest
}: {
  icon: LucideIcon;
  title: string;
  detail?: string;
  expanded: boolean;
  onClick: () => void;
  className?: string;
  compact?: boolean;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onClick" | "title">) {
  return (
    <button type="button" aria-expanded={expanded} onClick={onClick} className={cn(TILE, "border-dashed border-border-strong hover:border-ring", "min-h-36", compact && ROW, className)} {...rest}>
      <TileFace icon={icon} compact={compact} />
      <Caption title={title} detail={detail} className={compact ? ROW_CAPTION : undefined} />
    </button>
  );
}

/** A box with a photo on its white canvas (the photos are shot on white in every theme). */
export function PhotoTile({
  photo,
  title,
  detail,
  selected = false,
  onClick,
  className,
  compact = false,
}: {
  photo: string;
  title: string;
  detail?: string;
  selected?: boolean;
  onClick: () => void;
  className?: string;
  compact?: boolean;
}) {
  return (
    <button type="button" aria-pressed={selected} onClick={onClick} className={cn(TILE, tone(selected), "min-h-36", compact && ROW, className)}>
      <TileFace photo={photo} compact={compact} />
      <Caption title={title} detail={detail} className={compact ? ROW_CAPTION : undefined} />
      {selected ? <Tick compact={compact} /> : null}
    </button>
  );
}

/** The same box with a clear icon in a soft square, for things with no photo. */
export function IconTile({
  icon: Icon,
  title,
  detail,
  selected = false,
  onClick,
  className,
  compact = false,
  row = false,
}: {
  icon: LucideIcon;
  title: string;
  detail?: string;
  selected?: boolean;
  onClick: () => void;
  className?: string;
  compact?: boolean;
  /** A row at every width: the icon, then its words. */
  row?: boolean;
}) {
  return (
    // `row`: a row at every width, for a list of icon choices (a campaign's). Beside photo boxes it stays a box.
    <button type="button" aria-pressed={selected} onClick={onClick} className={cn(TILE, tone(selected), "min-h-36", (compact || row) && ROW, row && "min-h-16 flex-row items-center gap-3 p-1.5 pr-3", className)}>
      {row ? (
        <span aria-hidden className="flex size-11 shrink-0 items-center justify-center text-foreground">
          <Icon className="size-6" />
        </span>
      ) : (
        <TileFace icon={Icon} compact={compact} />
      )}
      <Caption title={title} detail={detail} className={row ? cn(ROW_CAPTION, "flex-1 p-0 pr-7") : compact ? ROW_CAPTION : undefined} />
      {selected ? <Tick compact={compact || row} /> : null}
    </button>
  );
}

/**
 * A plain box with a name: brands, priorities, pickup times. Chosen, it fills blue like a
 * ChipButton (and the booking dialog's choices), so every text choice looks the same; only the
 * picture boxes keep tone()'s ring, where the photo must stay visible.
 */
export function TextTile({
  title,
  detail,
  selected = false,
  onClick,
  className,
}: {
  title: string;
  detail?: string;
  selected?: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        TILE,
        selected ? "border-accent bg-accent text-accent-foreground" : "border-border bg-surface text-foreground hover:border-ring",
        "min-h-11 items-center justify-center rounded-lg px-3 py-1.5 text-center",
        className,
      )}
    >
      <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold leading-tight [overflow-wrap:anywhere]">
        {selected ? <Check aria-hidden className="size-3.5 shrink-0" strokeWidth={3} /> : null}
        {title}
      </span>
      {detail ? <span className={cn("text-[12.5px] leading-snug", selected ? "text-accent-foreground/80" : "text-muted-foreground")}>{detail}</span> : null}
    </button>
  );
}

/** A smaller box for long lists (models, technicians). */
export function ChipButton({
  children,
  selected = false,
  onClick,
  className,
  id,
}: {
  children: React.ReactNode;
  selected?: boolean;
  onClick: () => void;
  className?: string;
  id?: string;
}) {
  return (
    <button
      id={id}
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3.5 text-[14px] font-semibold transition-colors pointer-coarse:min-h-12",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected ? "border-accent bg-accent text-accent-foreground" : "border-border bg-surface text-foreground hover:border-ring",
        className,
      )}
    >
      {selected ? <Check aria-hidden className="size-3.5" strokeWidth={3} /> : null}
      {children}
    </button>
  );
}

/** A section inside a step: a quiet title and its content. */
export function Block({
  title,
  hint,
  children,
  className,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("flex flex-col gap-2.5", className)}>
      <div>
        <h3 className="text-[15px] font-semibold">{title}</h3>
        {hint ? <p className="text-[13px] text-muted-foreground">{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}

/** The one-line "show more" button: aria-expanded, 40px (48px on a touch screen). */
export function MoreToggle({
  open,
  onToggle,
  children,
}: {
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      className="flex min-h-10 w-full items-center justify-between gap-3 rounded-lg border border-border bg-surface px-3.5 text-left text-[14px] font-semibold transition-colors hover:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-12"
    >
      <span>{children}</span>
      <span aria-hidden className="text-base leading-none text-muted-foreground">{open ? "−" : "+"}</span>
    </button>
  );
}

/** A label above one input, with a quiet hint under it. */
export function Field({
  label,
  htmlFor,
  hint,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={htmlFor} className="text-[14px]">{label}</Label>
      {children}
      {hint ? <p className="text-[12.5px] text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

/**
 * What is wrong with this step, in plain words. Announced when it appears.
 * Put it at the TOP of the step, under the heading: on a phone anything below
 * the tiles is off screen. The scroll margins keep it clear of the fixed top
 * bar and the bottom bar when it is scrolled into view (data-issues is how the
 * check-in finds it).
 */
export function IssueLines({ messages }: { messages: string[] }) {
  if (messages.length === 0) return null;
  return (
    <div
      role="alert"
      data-issues=""
      className="flex scroll-mt-28 scroll-mb-44 flex-col gap-1 rounded-lg border border-destructive/40 bg-destructive-soft px-3.5 py-2.5 text-[14px] font-medium text-destructive"
    >
      {Array.from(new Set(messages)).map((message) => <p key={message}>{message}</p>)}
    </div>
  );
}

/**
 * The step's main button. On a phone the sticky bar carries "Next", so this one
 * only shows from the large layout up, where the summary sits to the side.
 */
/**
 * A step's own Next, beside its fields on a wide screen. The till's check-in
 * hides it (its big Next is at the foot of "This repair"; see checkin.tsx), so it
 * carries a marker the till can find; the invoice builder still shows it.
 */
export function NextButton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <div data-inline-next className="hidden lg:block">
      <Button type="button" onClick={onClick} className="h-12 px-6 text-[15px] font-semibold">{children}</Button>
    </div>
  );
}

/**
 * A quiet link to Settings, Workflow, where the owner adds boxes. It opens in a new tab so the
 * repair being checked in is not lost.
 */
export function OwnerLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      target="_blank"
      rel="noopener"
      className="inline-flex min-h-10 items-center gap-1.5 self-start rounded-lg px-1 text-[14px] font-semibold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-12"
    >
      {children}
      <ExternalLink aria-hidden className="size-3.5" />
      <span className="sr-only">(opens in a new tab)</span>
    </Link>
  );
}
