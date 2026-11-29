import * as React from "react";
import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "./cn";
import { IconChip, type IconTone } from "./chip";
import { StatusPill, type StatusTone } from "./badge";
import { LinkPending } from "./link-pending";

/** The card shell every big touch tile shares: soft 16px corners, 1px border, calm hover. */
export const TILE_SHELL =
  "group relative flex h-full flex-col rounded-2xl border border-border bg-surface text-left " +
  "transition-[border-color,box-shadow,background-color] duration-200 hover:border-border-strong hover:shadow-md " +
  "active:bg-surface-hover motion-reduce:transition-none " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export type ActionTileProps = {
  /** A link tile. Give `href` or `onClick`, not both. */
  href?: string;
  onClick?: () => void;
  icon: LucideIcon;
  /** Accent for a tile that starts something; a status tone only when the tile is about that status. */
  tone?: IconTone;
  title: string;
  /** One line of live detail ("5 unpaid") or what the tile does. */
  detail?: React.ReactNode;
  /** A count that needs someone, with its word ("2 ready"), so it never relies on colour alone. */
  alert?: string;
  alertTone?: StatusTone;
  /** Small round mark on the icon that tells look-alike tiles apart (add vs find). */
  mark?: LucideIcon;
  /** `md` for hubs and grids, `lg` for Home's main tiles. */
  size?: "md" | "lg";
  /** For pickers: the chosen tile gets an accent border and `aria-pressed`. */
  selected?: boolean;
  /** false for the long tail, so a hub does not prefetch thirty screens. */
  prefetch?: boolean;
  className?: string;
};

/**
 * The one big touch tile: an icon you recognise at a glance, a plain name and
 * one line of detail. The whole tile is the tap target (never under 8.5rem
 * tall). Used by Home, the hubs, stock groups, settings and quick actions, so
 * every "tap here to do X" looks the same everywhere in the app.
 */
export function ActionTile({
  href,
  onClick,
  icon,
  tone = "accent",
  title,
  detail,
  alert,
  alertTone = "danger",
  mark: Mark,
  size = "md",
  selected,
  prefetch,
  className,
}: ActionTileProps) {
  const body = (
    <>
      <span className="flex items-start justify-between gap-3">
        <span className="relative">
          <IconChip icon={icon} size={size === "lg" ? "2xl" : "xl"} tone={tone} />
          {Mark ? (
            <span className="absolute -bottom-1.5 -right-1.5 flex size-6 items-center justify-center rounded-full border-2 border-surface bg-accent text-accent-foreground">
              <Mark className="size-3.5" strokeWidth={2.75} aria-hidden />
            </span>
          ) : null}
        </span>
        {alert ? (
          <StatusPill tone={alertTone} label={alert} />
        ) : (
          <ChevronRight
            aria-hidden
            className="size-5 text-faint-foreground opacity-0 transition-opacity duration-200 group-hover:opacity-100 motion-reduce:transition-none"
          />
        )}
      </span>
      <span className="mt-auto flex flex-col gap-1 pt-4">
        <span className={cn("font-semibold leading-tight text-foreground", size === "lg" ? "text-heading" : "text-lead")}>{title}</span>
        {detail ? <span className="text-label leading-snug text-muted-foreground">{detail}</span> : null}
      </span>
    </>
  );

  const shell = cn(
    TILE_SHELL,
    size === "lg" ? "min-h-44 p-5" : "min-h-36 p-4 sm:p-5",
    selected && "border-accent ring-1 ring-accent hover:border-accent",
    className,
  );

  if (href) {
    return (
      <Link href={href} prefetch={prefetch === false ? false : undefined} className={shell} aria-current={selected ? "true" : undefined}>
        {body}
        {/* A tap always shows it took, even while the next screen is on its way. */}
        <LinkPending />
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} aria-pressed={selected} className={shell}>
      {body}
    </button>
  );
}
