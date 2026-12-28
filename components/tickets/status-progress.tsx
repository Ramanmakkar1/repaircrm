import { Check } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { stepClass } from "@/components/ui/step-line";
import { jobSteps } from "./job-screen-logic";
import { isResolved } from "./ticket-meta";

/**
 * Horizontal pipeline tracker across the shop's workflow states.
 *
 * One thin line in segments (components/ui/step-line.tsx): the steps it went
 * through are blue with a tick, the current one is in strong ink, later ones
 * are grey. A Resolved ticket ticks every step it went through.
 *
 * The states come from `jobSteps`, the same model as the Easy view's status
 * row, so a step the repair jumped past says "Skipped" on both screens instead
 * of being ticked as done on one of them.
 *
 * Purely presentational — status is changed through the update composer, not by
 * clicking a step, so a status change always carries a note with it.
 */
export function StatusProgress({
  statuses,
  current,
  visited,
  className,
}: {
  statuses: string[];
  current: string;
  /** Every status the repair has really been in; without it every earlier step reads as done. */
  visited?: string[];
  className?: string;
}) {
  const steps = jobSteps(statuses, current, visited);
  const allDone = isResolved(current);

  return (
    // One thin line, the same as the Easy view's status row. On a phone the names would crush, so each
    // step keeps enough width for its own words and the row scrolls sideways.
    <ol className={cn("grid w-full auto-cols-[minmax(6.5rem,1fr)] grid-flow-col gap-1.5 overflow-x-auto pb-1 sm:auto-cols-[minmax(0,1fr)] sm:overflow-x-visible sm:pb-0", className)}>
      {steps.map(({ status, state }) => {
        const done = state === "done" || (allDone && state === "current");
        const active = !allDone && state === "current";
        const words = state === "skipped" ? "skipped" : done ? "done" : active ? "current step" : "not reached yet";

        return (
          <li key={status} aria-current={active ? "step" : undefined} title={status} className={stepClass(active ? "current" : done ? "done" : state)}>
            <span className={cn("text-label leading-snug", active ? "font-bold" : "font-medium")}>
              {done ? <Check aria-hidden className="mr-1 inline size-3.5 align-[-2px] text-brand-ink" /> : null}
              {status}
              {state === "skipped" ? <span aria-hidden className="block text-caption font-normal">Skipped</span> : null}
              <span className="sr-only">, {words}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
