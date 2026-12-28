"use client";

import * as React from "react";
import { Check, ChevronDown, ChevronRight } from "lucide-react";

import { cn } from "@/components/ui/cn";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { stepClass } from "@/components/ui/step-line";
import { useJobActions } from "./job-actions";
import { jobSteps, type JobStep, type StepState } from "./job-screen-logic";

/**
 * Where the repair is, and the way to move it.
 *
 * A phone: one progress line. The status in large words, "Step 5 of 6", a thin
 * bar with a segment per state, and "Change", which opens a sheet with every
 * status. From `sm`: the whole pipeline as one thin line with a name under each
 * segment, each of them a button.
 *
 *   Step 5 of 6                              [New ✓][In Progress ✓][…][Ready][Resolved]
 *   Ready for Pickup            Change ⌄
 *   ▬▬▬ ▬▬▬ ▬▬▬ ▬▬▬ ▬▬▬ ───
 *
 * Both only pick the status. The move itself is the same status sheet as ever
 * (an optional note, an optional message to the customer, then the move, in
 * job-actions.tsx), so the rules, the permissions and the messages have not
 * changed and a change is never silent.
 *
 * A step the repair never went through is not ticked, and says "Skipped" in
 * words in the sheet, to a screen reader and on hover.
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
    <>
      <PhoneProgress steps={steps} onPick={openStatus} />
      <nav aria-label="Repair status" className="max-sm:hidden">
        <ol
          // The column count is the number of steps, so a shop with five or eight states still fills the row evenly.
          style={{ "--steps": steps.length } as React.CSSProperties}
          className="grid gap-1.5 [grid-template-columns:repeat(var(--steps),minmax(0,1fr))]"
        >
          {steps.map((step) => (
            <li key={step.status} className="min-w-0">
              <button
                type="button"
                aria-current={step.state === "current" ? "step" : undefined}
                // The current step is the one place nothing can be done: it is already there.
                aria-disabled={step.state === "current" ? true : undefined}
                onClick={step.state === "current" ? undefined : () => openStatus(step.status)}
                // The full name (and "skipped") on hover, for the rare name that is cut short.
                title={step.state === "skipped" ? `${step.status} (skipped)` : step.status}
                className={stepClass(step.state, step.state === "current" ? "cursor-default" : "hover:bg-surface-hover")}
              >
                {/* The tick sits in the text, so a long name wraps around it instead of being squeezed beside it. */}
                <span className={cn("min-w-0 max-w-full text-label leading-snug sm:pointer-fine:truncate", step.state === "current" ? "font-bold" : "font-medium")}>
                  {step.state === "done" ? <Check aria-hidden className="mr-1 inline size-3.5 align-[-2px] text-brand-ink" /> : null}
                  {step.status}
                </span>
                <span className="sr-only">, {STEP_WORDS[step.state]}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>
    </>
  );
}

/** The phone's line, and the sheet with every status behind its one button. */
function PhoneProgress({ steps, onPick }: { steps: JobStep[]; onPick: (status: string) => void }) {
  const [open, setOpen] = React.useState(false);
  const at = steps.findIndex((step) => step.state === "current");
  const current = steps[at];

  return (
    <section aria-label="Progress" className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:hidden">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <p className="rf-num text-[13px] text-muted-foreground">
            Step {at + 1} of {steps.length}
          </p>
          <p className="text-balance text-[22px] font-bold leading-tight tracking-tight">{current?.status}</p>
        </div>
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label="Change status"
          onClick={() => setOpen(true)}
          className="-mr-2 inline-flex min-h-12 shrink-0 items-center gap-1 rounded-lg px-2 text-[15px] font-semibold text-accent-soft-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Change
          <ChevronDown aria-hidden className="size-4" />
        </button>
      </div>
      <div aria-hidden className="flex gap-1">
        {steps.map((step, index) => (
          <span key={step.status} className={cn("h-1.5 flex-1 rounded-full", index <= at ? "bg-brand-ink" : "bg-selected")} />
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[88dvh] max-w-md flex-col gap-3 p-5">
          <div className="flex flex-col gap-1 pr-12">
            <DialogTitle className="text-heading font-semibold">Change status</DialogTitle>
            <DialogDescription className="text-sm">Pick one. You can add a note or a message before it moves.</DialogDescription>
          </div>
          <ul className="min-h-0 divide-y divide-border overflow-y-auto rounded-xl border border-border">
            {steps.map((step) => (
              <li key={step.status}>
                <button
                  type="button"
                  disabled={step.state === "current"}
                  onClick={() => {
                    setOpen(false);
                    onPick(step.status);
                  }}
                  className="flex min-h-13 w-full items-center gap-3 px-4 text-left text-[15px] font-medium transition-colors enabled:hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <span className={cn("min-w-0 flex-1", step.state === "current" && "font-bold")}>{step.status}</span>
                  <span className="text-[13px] font-normal text-muted-foreground">{SHEET_WORDS[step.state]}</span>
                  {step.state === "current" ? <Check aria-hidden className="size-4 shrink-0 text-brand-ink" /> : <ChevronRight aria-hidden className="size-4 shrink-0 text-faint-foreground" />}
                </button>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/** What a screen reader hears after the step's name. */
const STEP_WORDS: Record<StepState, string> = {
  done: "done",
  skipped: "skipped",
  current: "current step",
  todo: "not reached yet",
};

const SHEET_WORDS: Record<StepState, string> = { done: "Done", skipped: "Skipped", current: "Now", todo: "" };
