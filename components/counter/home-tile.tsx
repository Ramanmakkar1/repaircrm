import Link from "next/link";
import Image from "next/image";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { LinkPending } from "@/components/ui/link-pending";

export type HomeTileProps = {
  href: string;
  title: string;
  detail?: string;
  /** A picture from Home's 3D set (components/counter/home-art.ts). */
  picture: string;
  /** Count to flag, with its word ("2 ready"), so it never relies on colour alone. */
  alert?: string;
  /** Small round mark over the picture to tell look-alike tiles apart (add vs find). */
  mark?: LucideIcon;
  /** false for the long tail, so Home does not fetch thirty screens nobody is about to open. */
  prefetch?: boolean;
  className?: string;
};

/**
 * The one tile Home is built from: a picture you recognise at a glance, a
 * plain name, one line of live detail. The whole tile is the tap target.
 * The picture sits on a soft stage that is light in both themes, so the
 * glossy objects keep their colours in Dark mode too.
 */
export function HomeTile({ href, title, detail, picture, alert, mark: Mark, prefetch, className }: HomeTileProps) {
  return (
    <Link
      href={href}
      prefetch={prefetch === false ? false : undefined}
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface",
        "transition-[border-color,box-shadow,transform] duration-150 hover:border-foreground/30 hover:shadow-md active:scale-[0.98]",
        "motion-reduce:transition-none motion-reduce:active:scale-100",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        className,
      )}
    >
      <span className="rf-tile-stage relative block aspect-[16/10] w-full">
        {/*
          `unoptimized`: the pictures are already 768px WebPs (sharp at 2x up to
          the 384px a tile ever draws them),
          and Next's optimizer wedges a URL for the life of the server once a
          request for it is aborted mid-resize (a tap away from Home while
          tiles load). Served as-is, they cannot.
        */}
        <Image
          src={picture}
          alt=""
          fill
          unoptimized
          sizes="(min-width: 1024px) 260px, 45vw"
          className="object-contain p-2.5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:transform-none sm:p-3"
        />
        {Mark ? (
          <span className="absolute bottom-2 right-2 flex size-8 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-sm ring-2 ring-surface">
            <Mark className="size-4" strokeWidth={2.5} aria-hidden />
          </span>
        ) : null}
      </span>
      <span className="flex flex-1 flex-col gap-0.5 border-t border-border px-3 pb-3 pt-2.5 sm:px-4 sm:pb-3.5">
        <span className="text-body font-semibold sm:text-lead">{title}</span>
        {detail ? <span className="text-label text-muted-foreground">{detail}</span> : null}
      </span>
      {alert ? (
        <span className="absolute left-2.5 top-2.5 rounded-full bg-destructive px-2.5 py-0.5 text-label font-semibold text-destructive-foreground shadow-sm">
          {alert}
        </span>
      ) : null}
      {/* A tap always shows it took, even while the next screen is still on its way. */}
      <LinkPending />
    </Link>
  );
}
