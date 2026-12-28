"use client";

import { stepClass, StepWords } from "@/components/ui/step-line";
import { STEPS } from "./flow";

export type StepState = { done: boolean; text: string };

/**
 * 1 Customer, 2 Device, 3 Problem, 4 Details. Never locked: any step can be
 * tapped at any time. The current one is in strong ink AND carries aria-current;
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
    <nav aria-label="Check-in steps">
      <ol className="grid grid-cols-4 gap-1.5">
        {STEPS.map((item, index) => {
          const current = index === step;
          const status = statuses[index];
          return (
            <li key={item.label} className="min-w-0">
              <button
                type="button"
                onClick={() => onStep(index)}
                aria-current={current ? "step" : undefined}
                className={stepClass(current ? "current" : status.done ? "done" : "todo")}
              >
                <StepWords label={item.label} current={current} done={status.done} text={status.text} />
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
