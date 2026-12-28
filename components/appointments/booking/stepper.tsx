"use client";


import { stepClass, StepWords } from "@/components/ui/step-line";
import { STEPS } from "./flow";

/**
 * 1 Who, 2 When, 3 What for. Never locked: any step can be tapped at any time.
 * The current one is in strong ink AND carries aria-current; a finished one shows a
 * tick, so how far the booking has got reads off this one row.
 */
export function Stepper({
  step,
  done,
  onStep,
}: {
  step: number;
  done: boolean[];
  onStep: (next: number) => void;
}) {
  return (
    <nav aria-label="Booking steps">
      <ol className="grid grid-cols-3 gap-1.5">
        {STEPS.map((item, index) => {
          const current = index === step;
          const finished = done[index] && !current;
          return (
            <li key={item.label} className="min-w-0">
              <button
                type="button"
                onClick={() => onStep(index)}
                aria-current={current ? "step" : undefined}
                className={stepClass(current ? "current" : finished ? "done" : "todo")}
              >
                <StepWords label={item.label} current={current} done={finished} text={null} />
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
