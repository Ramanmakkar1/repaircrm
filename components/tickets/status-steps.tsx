"use client";

import * as React from "react";
import { Check } from "lucide-react";

import { cn } from "@/components/ui/cn";
import { useJobActions } from "./job-actions";
import { jobSteps, type StepState } from "./job-screen-logic";

/**
 * Where the repair is, as the main control of the screen.
 *
 *   [ ✓ New ] [ In Progress ] [ Waiting for Parts ] [ Waiting on Customer ] [ Ready ] [ Resolved ]
 *
 * One segment per state of the shop's pipeline (a 40px segmented row from `sm`,
 * a grid of pills on a phone). The ones this repair has been
 * through are ticked, the ones before the current step that it skipped are
 * dashed and muted (and say "Skipped" in words on a phone), the current one is
 * filled dark (the same "chosen" fill as the tabs, so the screen's one blue
 * button stays the only blue) and marked `aria-current`, the rest are plain. Tapping one opens the status sheet (an
 * optional note, an optional message to the customer, then the move), so a
 * change is never silent.
 *
 * Unlike the older tracker this is a control, not a picture of one: it lives in
 * the repair screen's Easy mode, and the tracker still draws Full mode.
 */
export function StatusSteps({
  statuses,
  visited,
}: {
  statuses: string[];
  /**
   * Every status the repair has really been in (its status-change history and
   * the status it is in now), so a skipped step is never ticked as done.
   */
  visited?: string[];
}) {
  const { status, openStatus } = useJobActions();
  const steps = jobSteps(statuses, status, visited);

  return (
    <nav aria-label="Repair status">
      <ol
        // Three across on a phone (two rows), all in one row from `sm`. The column count is the
        // number of steps, so a shop with five or eight states still fills the row evenly.
        style={{ "--steps": steps.length } as React.CSSProperties}
        className="grid grid-cols-3 gap-1.5 sm:gap-0.5 sm:rounded-lg sm:border sm:border-border sm:bg-surface sm:p-0.5 sm:[grid-template-columns:repeat(var(--steps),minmax(0,1fr))]"
      >
        {steps.map((step) => (
          <li key={step.status} className="min-w-0">
            <button
              type="button"
              aria-current={step.state === "current" ? "step" : undefined}
              // The current step is the one place nothing can be done: it is already there.
              aria-disabled={step.state === "current" ? true : undefined}
              onClick={step.state === "current" ? undefined : () => openStatus(step.status)}
              // The full name (and "skipped") on hover, for the rare name that is cut short from `sm`.
              title={step.state === "skipped" ? `${step.status} (skipped)` : step.status}
              className={cn(
                "flex h-full min-h-11 w-full items-center justify-center rounded-lg border px-2 py-1.5 text-center text-label font-medium leading-tight transition-colors sm:min-h-9 sm:rounded-md sm:px-2.5 sm:py-0.5",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                STEP_CLASS[step.state],
              )}
            >
              {/* The tick sits in the text, so a long name wraps around it instead of being squeezed beside it.
                  With a mouse, from `sm`, every step is one line and a name that does not fit ends in "…" (the
                  title says it in full); a touch screen's 48px steps keep room for a second line instead. */}
              <span className="min-w-0 text-balance sm:pointer-fine:truncate">
                {step.state === "done" ? (
                  <Check aria-hidden className="mr-1 inline size-3.5 align-[-2px]" strokeWidth={3} />
                ) : null}
                {step.status}
                {/* On a phone the word sits under the name; from `sm` the dashed border and muted text say it
                    (and the screen reader and the hover title still say the word). */}
                {step.state === "skipped" ? (
                  <span aria-hidden className="block text-[11.5px] font-medium sm:hidden">
                    Skipped
                  </span>
                ) : null}
              </span>
              <span className="sr-only">, {STEP_WORDS[step.state]}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** What a screen reader hears after the step's name. */
const STEP_WORDS: Record<StepState, string> = {
  done: "done",
  skipped: "skipped",
  current: "current step",
  todo: "not reached yet",
};

const STEP_CLASS: Record<StepState, string> = {
  done: "border-transparent bg-status-resolved-bg font-semibold text-status-resolved-fg hover:brightness-95",
  skipped: "border-dashed border-border-strong bg-surface text-muted-foreground hover:border-ring hover:text-foreground",
  // Dark, like the chosen tab: blue is kept for the screen's one big button beside it.
  current: "cursor-default border-foreground bg-foreground font-semibold text-background",
  // Inside the segmented row (from `sm`) a step still to come has no box of its own, only a hover.
  todo: "border-border bg-surface text-muted-foreground hover:border-ring hover:text-foreground sm:border-transparent sm:hover:border-transparent sm:hover:bg-surface-hover",
};
