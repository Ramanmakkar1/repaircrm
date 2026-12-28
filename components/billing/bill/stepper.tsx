"use client";


import { stepClass, StepWords } from "@/components/ui/step-line";
import { STEPS, type StepStatus } from "./flow";

/**
 * 1 Customer, 2 Items, 3 Review. Never locked: any step can be tapped at any
 * time. The current one is in strong ink AND carries aria-current; a finished one
 * shows a tick and the choice made, so the whole bill can be read off this row.
 * The same box as the check-in's stepper, with three columns.
 */
export function BillStepper({
  step,
  statuses,
  onStep,
  label,
  labels,
}: {
  step: number;
  statuses: StepStatus[];
  onStep: (next: number) => void;
  label: string;
  /** Other names for the steps (a recurring invoice's last step is "How often"). */
  labels?: string[];
}) {
  return (
    <nav aria-label={label}>
      <ol className="grid grid-cols-3 gap-1.5">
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
                <StepWords label={labels?.[index] ?? item.label} current={current} done={status.done} text={status.text} />
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
