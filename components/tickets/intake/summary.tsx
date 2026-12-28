"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { LAST_STEP, STEPS, type SummaryRow } from "./flow";

/**
 * "This repair": what has been chosen so far, one row each with a Change that
 * jumps back to that step, and the one big button. When the button cannot be
 * pressed yet it says why in plain words, and pressing it anyway takes you to
 * the step that is missing something.
 */
export function SummaryPanel({
  rows,
  onChange,
  reason,
  pending,
  showActions = true,
  className,
  till = false,
  step = LAST_STEP,
  onNext,
  onBack,
}: {
  rows: SummaryRow[];
  onChange: (step: number) => void;
  /** Why checking in is not possible yet, or null when it is. */
  reason: string | null;
  pending: boolean;
  /** Off where the phone's bar carries the button instead. */
  showActions?: boolean;
  className?: string;
  /**
   * The till's right-hand panel: full height like the Sell screen's bill, the rows
   * in the middle, and the one big button at the foot: Next on the way through,
   * Check in repair on the last step, with Back (or Cancel) under it.
   */
  till?: boolean;
  step?: number;
  onNext?: () => void;
  onBack?: () => void;
}) {
  if (till) {
    const last = step === LAST_STEP;
    return (
      <div className={cn("flex min-h-0 flex-1 flex-col", className)}>
        <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border px-5">
          <h2 className="text-[17px] font-bold tracking-tight">This repair</h2>
          <span className="rounded-md bg-surface-hover px-2 py-0.5 text-[12px] font-semibold text-muted-foreground">Not saved yet</span>
        </div>
        <ul className="min-h-0 flex-1 divide-y divide-border overflow-y-auto px-5">
          {rows.map((row) => {
            const current = row.step === step;
            return (
              <li key={row.label} className="flex min-h-14 items-center gap-3 py-2.5">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className={cn("text-[12.5px] font-medium leading-4", current ? "text-accent-soft-foreground" : "text-muted-foreground")}>{row.label}</span>
                  <span className="min-w-0 break-words text-[14.5px] font-semibold leading-snug">
                    {row.value || <span className="font-normal text-faint-foreground">{row.empty}</span>}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-8 shrink-0 px-2.5 text-[13px] font-semibold"
                  aria-label={`Change ${row.label.toLowerCase()}`}
                  onClick={() => onChange(row.step)}
                >
                  Change
                </Button>
              </li>
            );
          })}
        </ul>
        <div className="flex shrink-0 flex-col gap-2 border-t border-border px-5 pb-4 pt-3.5">
          {last && reason ? (
            <p id="ci-reason" role="status" className="text-[13.5px] font-medium text-muted-foreground">{reason}</p>
          ) : null}
          {last ? (
            <Button
              type="submit"
              disabled={pending}
              aria-disabled={reason ? true : undefined}
              aria-describedby={reason ? "ci-reason" : undefined}
              className={cn("h-12 w-full rounded-lg text-[15px] font-semibold", reason && "opacity-60")}
            >
              {pending ? "Checking in…" : "Check in repair"}
            </Button>
          ) : (
            <Button type="button" onClick={onNext} className="h-12 w-full rounded-lg text-[15px] font-semibold">
              Next: {STEPS[step + 1]?.label}
              <ArrowRight aria-hidden className="size-4" />
            </Button>
          )}
          {step > 0 && onBack ? (
            <Button type="button" variant="outline" onClick={onBack} className="h-10 w-full rounded-lg text-[14px] font-semibold">
              <ArrowLeft aria-hidden className="size-4" />
              Back to {STEPS[step - 1]?.label}
            </Button>
          ) : null}
        </div>
      </div>
    );
  }
  return (
    <div className={cn("flex flex-col gap-3 rounded-xl border border-border bg-surface p-4", className)}>
      <h2 className="text-[16px] font-semibold">This repair</h2>
      <ul className="divide-y divide-border">
        {rows.map((row) => (
          <li key={row.label} className="flex min-h-11 items-center gap-3 py-1">
            <span className="w-20 shrink-0 text-[13px] text-muted-foreground">{row.label}</span>
            <span className="min-w-0 flex-1 break-words text-[14px] font-semibold leading-snug">
              {row.value || <span className="font-normal text-muted-foreground">{row.empty}</span>}
            </span>
            <Button
              type="button"
              variant="ghost"
              className="h-9 shrink-0 px-3 text-[14px]"
              aria-label={`Change ${row.label.toLowerCase()}`}
              onClick={() => onChange(row.step)}
            >
              Change
            </Button>
          </li>
        ))}
      </ul>
      {showActions ? <div className="flex flex-col gap-2">
        {reason ? (
          <p id="ci-reason" role="status" className="text-[14px] font-medium text-muted-foreground">{reason}</p>
        ) : null}
        <Button
          type="submit"
          disabled={pending}
          aria-disabled={reason ? true : undefined}
          aria-describedby={reason ? "ci-reason" : undefined}
          className={cn("h-12 w-full text-[15px] font-semibold", reason && "opacity-60")}
        >
          {pending ? "Checking in…" : "Check in repair"}
        </Button>
        <Button asChild variant="ghost" className="h-10 text-[14px]">
          <Link href="/counter">Cancel</Link>
        </Button>
      </div> : null}
    </div>
  );
}

/**
 * The phone's version of the summary: one line of what is chosen and the one
 * button, pinned to the bottom of the screen above the tab bar. "Next" on the
 * way through, "Check in repair" on the last step.
 */
export function MobileBar({
  step,
  line,
  reason,
  warning = null,
  pending,
  onNext,
}: {
  step: number;
  line: string;
  reason: string | null;
  /** What Next / Check in was refused for on this step: the bar is always on screen, so it says so too. */
  warning?: string | null;
  pending: boolean;
  onNext: () => void;
}) {
  const last = step === LAST_STEP;
  const message = warning ?? (last ? reason : null);
  return (
    <div
      role="region"
      aria-label="This repair"
      // Fixed just above the phone's tab bar (4rem tall; there is none from sm up, where the
      // assistant button sits at the right, hence the extra padding there). <main> keeps 7rem
      // of bottom padding, so the last of the page is never hidden behind it.
      className="rf-sticky-bar flex items-center gap-3 md:hidden print:hidden"
    >
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-xs font-semibold text-muted-foreground">Step {step + 1} of {LAST_STEP + 1}</span>
        <span className={cn("text-[14px] font-semibold", message ? "line-clamp-2 leading-snug text-destructive" : "truncate")}>{message ?? line}</span>
      </div>
      {last ? (
        <Button
          type="submit"
          disabled={pending}
          aria-disabled={reason ? true : undefined}
          className={cn("h-12 shrink-0 px-5 text-[15px] font-semibold", reason && "opacity-60")}
        >
          {pending ? "Checking in…" : "Check in repair"}
        </Button>
      ) : (
        <Button type="button" onClick={onNext} className="h-12 shrink-0 px-7 text-[15px] font-semibold">Next</Button>
      )}
    </div>
  );
}
