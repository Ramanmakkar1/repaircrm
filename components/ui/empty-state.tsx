import * as React from "react";
import Link from "next/link";
import { cn } from "./cn";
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
 * One icon on a soft blue circle, no photo: `icon` takes any Lucide icon,
 * `photo` a picture name from components/ui/art.tsx, drawn as its icon. `action` still takes any
 * node, but one primary action is the rule.
 *
 * Sized for the inside of a card (docs/ui-sizing.md): a 28px icon, a 15px
 * title, a 14px hint and a 40px button (48px under a finger). An empty list
 * should be quiet, never the biggest thing on the screen.
 */
const GLYPH = { "aria-hidden": true, className: "size-7" };

export function EmptyState({
  icon: Icon,
  photo,
  title,
  hint,
  action,
  actionLabel,
  actionHref,
  className,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  /** A picture name (components/ui/art.tsx), drawn as an icon. */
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
      {Icon || photo ? (
        <span className="mb-1 flex size-14 items-center justify-center rounded-full bg-accent-soft text-accent-soft-foreground">{React.createElement(Icon ?? artIcon(photo), GLYPH)}</span>
      ) : null}
      <div className="flex max-w-md flex-col gap-1">
        <p className="text-body font-semibold leading-snug text-foreground">
          {title}
        </p>
        {hint ? (
          <p className="text-balance text-sm leading-relaxed text-muted-foreground">{hint}</p>
        ) : null}
      </div>
      {actionLabel && actionHref ? (
        <Link
          href={actionHref}
          data-touch-control
          className="mt-1 inline-flex min-h-10 items-center justify-center rounded-lg bg-accent px-4 text-sm font-semibold text-accent-foreground shadow-xs transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background pointer-coarse:min-h-12"
        >
          {actionLabel}
        </Link>
      ) : null}
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}
