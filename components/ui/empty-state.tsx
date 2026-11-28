import * as React from "react";
import Link from "next/link";
import { cn } from "./cn";
import { IconChip } from "./chip";
import { artIcon } from "./art";

/**
 * The calm "nothing here yet" moment: an icon you recognise, one plain
 * sentence, one line saying what to do, and at most ONE big button.
 *
 *   <EmptyState
 *     photo="pickup-bag"
 *     title="Nothing ready for pickup"
 *     hint="Repairs marked Ready show up here."
 *     actionLabel="See all repairs"
 *     actionHref="/tickets"
 *   />
 *
 * `photo` takes a picture name from components/ui/art.tsx (old picture paths
 * still resolve) and draws it as a soft blue icon tile, the same family as the
 * Home tiles. `icon` takes any Lucide icon directly. `action` still takes any
 * node, but one primary action is the rule.
 */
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
  /** A picture name (components/ui/art.tsx), drawn as an icon tile. */
  photo?: string;
  title: string;
  hint?: string;
  action?: React.ReactNode;
  /** The one next step, drawn as the big blue button. Needs `actionHref`. */
  actionLabel?: string;
  actionHref?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 px-6 py-12 text-center",
        className,
      )}
    >
      {photo || Icon ? (
        <IconChip icon={Icon ?? artIcon(photo)} size="2xl" tone="accent" className="mb-1" />
      ) : null}
      <div className="flex max-w-md flex-col gap-1.5">
        <p className="text-lead font-semibold text-foreground">
          {title}
        </p>
        {hint ? (
          <p className="text-body text-muted-foreground">{hint}</p>
        ) : null}
      </div>
      {actionLabel && actionHref ? (
        <Link
          href={actionHref}
          data-touch-control
          className="mt-1 inline-flex min-h-12 items-center justify-center rounded-md bg-accent px-6 text-body font-semibold text-accent-foreground shadow-xs transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          {actionLabel}
        </Link>
      ) : null}
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}
