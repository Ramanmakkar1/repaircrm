"use client";

import { Check } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { STEPS } from "./flow";

export type StepState = { done: boolean; text: string };

/**
 * 1 Customer, 2 Device, 3 Problem, 4 Details. Never locked: any step can be
 * tapped at any time. The current one is filled in AND carries aria-current;
 * a finished one shows a tick and the choice made, so the whole repair can be
 * read off this one row.
 */
export function Stepper({
  step,
  statuses,
  onStep,
}: {
  step: number;
  statuses: StepState[];
  onStep: (next: number) => void;
}) {
  return (
    // Sized by its own column, not the window: on a 10" tablet the summary
    // panel leaves the steps ~330px, where "1 C…" side by side was cut off.
    <nav aria-label="Check-in steps" className="@container">
      <ol className="grid grid-cols-4 gap-2">
        {STEPS.map((item, index) => {
          const current = index === step;
          const status = statuses[index];
          return (
            <li key={item.label} className="min-w-0">
              <button
                type="button"
                onClick={() => onStep(index)}
                aria-current={current ? "step" : undefined}
                className={cn(
                  "flex h-full min-h-10 w-full min-w-0 flex-col items-center justify-center gap-1 rounded-lg border px-1 py-1 text-center transition-colors @md:flex-row @md:py-0.5 @md:justify-start @md:gap-2 @md:px-2.5 @md:text-left",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  current
                    ? "border-accent bg-accent text-accent-foreground"
                    : "border-border bg-surface text-foreground hover:border-ring",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold",
                    current
                      ? "bg-accent-foreground text-accent"
                      : status.done
                        ? "bg-accent-soft text-accent-soft-foreground"
                        : "bg-surface-hover text-muted-foreground",
                  )}
                >
                  {status.done && !current ? <Check className="size-3.5" strokeWidth={3} /> : index + 1}
                </span>
                <span className="flex min-w-0 max-w-full flex-col">
                  <span className="truncate text-[13px] font-semibold leading-4 @md:text-[14px]">
                    {item.label}
                    {status.done && !current ? <span className="sr-only"> (done)</span> : null}
                  </span>
                  {/* The choice made, under the name from a laptop up; on a tablet "This repair" already shows it and the names need the room. */}
                  {status.text ? (
                    <span className={cn("hidden truncate text-[12px] leading-4 xl:block", current ? "text-accent-foreground/80" : "text-muted-foreground")}>
                      {status.text}
                    </span>
                  ) : null}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
