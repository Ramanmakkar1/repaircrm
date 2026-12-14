import * as React from "react";
import Link from "next/link";
import { cn } from "./cn";
import { IconChip } from "./chip";
import { artIcon } from "./art";

/**
 * The calm "nothing here yet" moment: an icon you recognise, one plain
 * sentence, one line saying what to do, and at most ONE button.
 *
 *   <EmptyState
 *     photo="pickup-bag"
 *     title="Nothing ready for pickup"
 *     hint="Repairs marked Ready show up here."
 *     actionLabel="See all repairs"
 *     actionHref="/tickets"
 *   />
 *
 * `picture` takes a path to one of the glossy 3D pictures (Home's set,
 * components/counter/home-art.ts) and draws it at 72px, decorative.
 * `photo` takes a picture name from components/ui/art.tsx (old picture paths
 * still resolve) and draws it as a soft icon tile. `icon` takes any Lucide
 * icon directly. `action` still takes any
 * node, but one primary action is the rule.
 *
 * Sized for the inside of a card (docs/ui-sizing.md): a 40px icon chip, a 15px
 * title, a 14px hint and a 40px button (48px under a finger). An empty list
 * should be quiet, never the biggest thing on the screen.
 */
export function EmptyState({
  icon: Icon,
  picture,
  photo,
  title,
  hint,
  action,
  actionLabel,
  actionHref,
  className,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  /** A 3D picture path under /public (decorative). Wins over `photo` and `icon`. */
  picture?: string;
  /** A picture name (components/ui/art.tsx), drawn as an icon tile. */
  photo?: string;
  title: string;
  hint?: string;
  action?: React.ReactNode;
  /** The one next step, drawn as the blue button. Needs `actionHref`. */
  actionLabel?: string;
  actionHref?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2.5 px-6 py-8 text-center",
        className,
      )}
    >
      {picture ? (
        // eslint-disable-next-line @next/next/no-img-element -- a tiny pre-sized WebP; no optimizer round trip
        <img src={picture} alt="" width={72} height={72} loading="lazy" decoding="async" className="mb-0.5 size-[72px] object-contain" />
      ) : photo || Icon ? (
        <IconChip icon={Icon ?? artIcon(photo)} size="lg" tone="accent" className="mb-0.5" />
      ) : null}
      <div className="flex max-w-md flex-col gap-1">
        <p className="text-[15px] font-semibold leading-snug text-foreground">
          {title}
        </p>
        {hint ? (
          <p className="text-balance text-[14px] leading-relaxed text-muted-foreground">{hint}</p>
        ) : null}
      </div>
      {actionLabel && actionHref ? (
        <Link
          href={actionHref}
          data-touch-control
          className="mt-1 inline-flex min-h-10 items-center justify-center rounded-lg bg-accent px-4 text-[14px] font-semibold text-accent-foreground shadow-xs transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background pointer-coarse:min-h-12"
        >
          {actionLabel}
        </Link>
      ) : null}
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}
