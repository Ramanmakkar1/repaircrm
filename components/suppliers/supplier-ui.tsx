import * as React from "react";

import { StatusPill, type StatusTone } from "@/components/ui/badge";
import { cn } from "@/components/ui/cn";
import { Label } from "@/components/ui/label";

/**
 * Small pieces the supplier screens share. Built only from the design system's
 * own parts (StatusPill tones, the Input's border and focus ring), so a restyle
 * of those carries through here without touching this folder.
 */

/** A native select dressed as an Input: 40px, 44px+ under a finger. */
export const SELECT_CLASS =
  "h-10 w-full min-w-0 rounded-md border border-border-strong bg-surface px-3 text-[14px] text-foreground shadow-xs outline-none transition-colors pointer-coarse:min-h-11 pointer-coarse:text-base focus-visible:border-accent focus-visible:ring-[3px] focus-visible:ring-ring/20 disabled:opacity-50";

/** Inputs on these screens: the app's 40px, 48px under a finger. */
export const FIELD_CLASS = "h-10 text-[14px] pointer-coarse:h-12";

export function Field({
  label,
  htmlFor,
  hint,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint ? <p className="text-[13px] leading-snug text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

/** "In stock (12)", "Out of stock", "Stock not listed": always a word, never colour alone. */
export function StockPill({ inStock, stockQty }: { inStock: boolean | null; stockQty: number | null }) {
  const tone: StatusTone = inStock === true ? "success" : inStock === false ? "danger" : "neutral";
  const label =
    inStock === true
      ? stockQty !== null
        ? `In stock (${stockQty.toLocaleString("en-US")})`
        : "In stock"
      : inStock === false
        ? "Out of stock"
        : "Stock not listed";
  return <StatusPill size="sm" tone={tone} label={label} />;
}

export const CONNECTION_META: Record<string, { label: string; tone: StatusTone }> = {
  connected: { label: "Connected", tone: "success" },
  error: { label: "Needs attention", tone: "danger" },
  disconnected: { label: "Disconnected", tone: "neutral" },
};

/** "just now", "5 min ago", "3 h ago", "Dec 9". */
export function agoWords(iso: string | null, nowMs: number): string {
  if (!iso) return "never";
  const ms = nowMs - new Date(iso).getTime();
  if (ms < 60_000) return "just now";
  if (ms < 3_600_000) return `${Math.round(ms / 60_000)} min ago`;
  if (ms < 86_400_000) return `${Math.round(ms / 3_600_000)} h ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** "$12.50" typed → 1250; blank → undefined. */
export function centsFromInput(value: string): number | undefined {
  const text = value.replace(/[^0-9.]/g, "");
  if (!text) return undefined;
  const parsed = Math.round(Number(text) * 100);
  return Number.isFinite(parsed) ? parsed : undefined;
}
