import * as React from "react";
import Link from "next/link";
import { ArrowRight, type LucideIcon } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle, StatTile } from "@/components/ui/card";
import { cn } from "@/components/ui/cn";
import type { StatusTone } from "@/components/ui/badge";

/**
 * The two boxes this page is built from.
 *
 * `KpiTile` is the shared `StatTile`, optionally made a link — the report's
 * headline row is the same metric tile the rest of the app uses, so a number
 * here and the same number on the dashboard are the same object.
 * `ReportCard` is the titled panel every chart sits in, with an optional
 * right-hand action (an export link, a jump to the matching list screen).
 */

export type KpiTileProps = {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  tone?: StatusTone;
  /** When the figure has a list behind it, the whole tile opens it. */
  href?: string;
};

/**
 * `stat` is the dense dashboard tile (Full mode). `large` and `small` are the
 * Easy-mode "figure" tiles: the label in plain words, the number big enough to
 * read across the counter, and one quiet line of context under it. `large` is
 * for the two or three numbers a shop owner actually opens this page for.
 */
export function KpiTile({
  variant = "stat",
  ...props
}: KpiTileProps & { variant?: "stat" | "large" | "small" }) {
  if (variant !== "stat") return <FigureTile size={variant} {...props} />;
  return <StatKpiTile {...props} />;
}

function FigureTile({
  size,
  label,
  value,
  hint,
  icon: Icon,
  href,
}: KpiTileProps & { size: "large" | "small" }) {
  const large = size === "large";
  const body = (
    <div
      className={cn(
        "flex h-full flex-col gap-1.5 bg-surface px-4 py-3 sm:gap-2 sm:px-5",
        large ? "sm:py-5" : "sm:py-4",
        href && "transition-colors group-hover:bg-surface-hover group-active:bg-surface-hover",
      )}
    >
      <span className="flex items-center gap-2">
        <span aria-hidden className={cn("flex shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-soft-foreground max-sm:hidden", large ? "size-9" : "size-8")}>
          <Icon className="size-[18px]" />
        </span>
        <span
          className={cn(
            "min-w-0 font-medium text-muted-foreground",
            large ? "text-[13px] sm:text-[14px]" : "text-[13px] sm:text-[13.5px]",
          )}
        >
          {label}
        </span>
      </span>
      <span
        className={cn(
          "rf-num break-words font-semibold leading-none tracking-tight text-foreground",
          // A state in words ("None yet") is not a figure: it reads at text size.
          !/\d/.test(value) ? "py-0.5 text-[17px]" : large ? "text-[22px] sm:text-[28px]" : "text-[20px] sm:text-[22px]",
        )}
      >
        {value}
      </span>
      {hint ? (
        <span className="text-[12.5px] leading-snug text-muted-foreground sm:text-[13px]">{hint}</span>
      ) : null}
    </div>
  );

  if (!href) return body;

  return (
    <Link
      href={href}
      className="group block h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      {body}
    </Link>
  );
}

/** The figures as one panel: rows of cells split by hairlines, not a scatter of boxes. */
export function FigurePanel({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col gap-px overflow-hidden rounded-xl border border-border bg-border">{children}</div>;
}

function StatKpiTile({
  label,
  value,
  hint,
  icon,
  tone,
  href,
}: KpiTileProps) {
  const tile = (
    <StatTile
      icon={icon}
      tone={tone}
      value={value}
      label={label}
      hint={hint}
      // `interactive` is the shared hover/focus treatment; it reacts to the
      // link's focus through `focus-within`, so the anchor only has to be the
      // hit target.
      interactive={Boolean(href)}
      className="h-full"
    />
  );

  if (!href) return tile;

  return (
    <Link href={href} className="rounded-lg focus-visible:outline-none">
      {tile}
    </Link>
  );
}

export function ReportCard({
  title,
  description,
  action,
  children,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <CardTitle>{title}</CardTitle>
          {description ? (
            <p className="text-label text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4 py-5">{children}</CardContent>
    </Card>
  );
}

/** The small "Export CSV" / "All invoices" link in a card header. */
export function CardLink({
  href,
  children,
  download,
}: {
  href: string;
  children: React.ReactNode;
  download?: boolean;
}) {
  const className =
    "inline-flex items-center gap-1 text-label font-semibold text-accent-soft-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 rounded-xs";

  // A CSV route is a download, not a route transition — a plain <a> keeps the
  // router out of it so the browser handles Content-Disposition itself.
  if (download) {
    return (
      <a href={href} className={className} data-touch-control>
        {children}
      </a>
    );
  }

  return (
    <Link href={href} className={className} data-touch-control>
      {children}
      <ArrowRight className="size-4" />
    </Link>
  );
}
