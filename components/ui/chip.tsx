import * as React from "react";
import { cn } from "./cn";
import { TONE_CLASS, type StatusTone } from "./badge";

/**
 * The small rounded fact-tags that sit at the bottom of every card: device
 * type, problem, assigned tech, due date, open-ticket count, balance.
 *
 * Deliberately quieter than a StatusBadge — a card carries one loud colour
 * (its status) and any number of these grey ones, so the eye still lands on
 * the thing that matters.
 */
export function Chip({
  icon: Icon,
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <span
      className={cn(
        "inline-flex w-fit max-w-full items-center gap-1.5 rounded-md bg-surface-hover px-2 py-[3px] text-caption font-medium leading-none text-muted-foreground",
        className,
      )}
      {...props}
    >
      {Icon ? <Icon className="size-3.5 shrink-0" /> : null}
      <span className="truncate">{children}</span>
    </span>
  );
}

/** What an icon tile is tinted with: the one accent, quiet neutral, or a status tone. */
export type IconTone = "accent" | "neutral" | StatusTone;

const ICON_TONE: Record<IconTone, string> = {
  // Plain: an icon needs no box round it to be seen. Only a status keeps its tint.
  accent: "text-foreground",
  neutral: "text-muted-foreground",
  info: TONE_CLASS.info.chip,
  active: TONE_CLASS.active.chip,
  waiting: TONE_CLASS.waiting.chip,
  ready: TONE_CLASS.ready.chip,
  success: TONE_CLASS.success.chip,
  danger: TONE_CLASS.danger.chip,
};

const ICON_BOX = {
  sm: { box: "size-6 rounded-md", glyph: "size-4" },
  md: { box: "size-6 rounded-md", glyph: "size-5" },
  lg: { box: "size-8 rounded-lg", glyph: "size-6" },
  xl: { box: "size-10 rounded-xl", glyph: "size-7" },
  "2xl": { box: "size-16 rounded-2xl", glyph: "size-8" },
} as const;

export type IconChipSize = keyof typeof ICON_BOX;

/**
 * One icon in a fixed square, so the words beside a column of them line up.
 *
 * Plain ink, no tinted box, unless it carries a status tone, and that only on
 * something genuinely about that status (ready, overdue). Callers' own classes still land last.
 */
export function IconChip({
  icon: Icon,
  className,
  size = "md",
  tone = "neutral",
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  className?: string;
  size?: IconChipSize;
  tone?: IconTone;
}) {
  const { box, glyph } = ICON_BOX[size];
  return (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center", ICON_TONE[tone], box, className)}>
      <Icon className={glyph} />
    </span>
  );
}
