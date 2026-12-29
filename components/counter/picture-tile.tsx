import type * as React from "react";
import Image from "next/image";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { pictureSrc } from "@/components/ui/art";
import { StatusPill } from "@/components/ui/badge";
import { cn } from "@/components/ui/cn";
import { LinkPending } from "@/components/ui/link-pending";

export type PictureTileProps = {
  href: string;
  title: string;
  detail?: string;
  /** The tile's photo: a picture name ("cash-register") or a path (components/ui/art.tsx, pictureSrc). */
  photo: string;
  /** Count to flag, with its word ("2 ready"), so it never relies on colour alone. */
  alert?: string;
  /** Small round mark on the icon to tell look-alike tiles apart (add vs find). */
  mark?: LucideIcon;
  /** false for the long tail, so Home does not fetch thirty screens nobody is about to open. */
  prefetch?: boolean;
  /** A pill over the photo in place of a count ("Current", say). */
  trailing?: React.ReactNode;
  className?: string;
};

/**
 * The box the stock shelves are built from: a photo you recognise at a glance,
 * a plain name, one line of live detail.
 *
 * The photo sits above the name at every size, the same box as Home's, so the
 * boxes in a row are always one height and no name or count is cut short. The
 * count pill ("2 new") sits over the photo. The whole card is the link.
 */
export function PictureTile({ href, title, detail, photo, alert, mark: Mark, prefetch, trailing, className }: PictureTileProps) {
  return (
    <Link
      href={href}
      prefetch={prefetch === false ? false : undefined}
      className={cn(
        "group relative flex h-full min-h-28 flex-col items-start gap-2.5 rounded-xl border border-border bg-surface p-3 text-left shadow-xs sm:p-4",
        "transition-[border-color,box-shadow] duration-150 hover:border-ring/50 hover:shadow-md motion-reduce:transition-none",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        className,
      )}
    >
      <span className="rf-photo-frame relative block aspect-[16/10] w-full shrink-0 overflow-hidden rounded-lg">
        <Image src={pictureSrc(photo) ?? photo} alt="" fill unoptimized sizes="(max-width: 640px) 45vw, 240px" className="object-contain p-1" />
        {Mark ? (
          <span className="absolute bottom-0 right-0 flex size-[18px] items-center justify-center rounded-full border-2 border-surface bg-accent text-accent-foreground">
            <Mark className="size-2.5" aria-hidden />
          </span>
        ) : null}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[15px] font-semibold leading-snug text-foreground">{title}</span>
        {detail ? <span className="line-clamp-2 text-[13px] leading-snug text-muted-foreground">{detail}</span> : null}
      </span>
      {alert ? (
        <StatusPill tone="danger" label={alert} className="absolute right-3 top-3" />
      ) : trailing ? (
        <span className="absolute right-3 top-3">{trailing}</span>
      ) : null}
      {/* A tap always shows it took, even while the next screen is on its way. */}
      <LinkPending />
    </Link>
  );
}
