import type * as React from "react";
import { Check } from "lucide-react";

import { cn } from "./cn";

/**
 * One step of a flow (check-in, a bill, a booking, an order) or of a repair's
 * progress: a segment of one thin line with its name under it. The line is the
 * brand blue up to where you are; the current name is in strong ink and the
 * button carries aria-current, a finished one has a tick, so nothing rests on
 * colour alone. The button belongs to the caller, which keeps it always
 * tappable.
 */
export function stepClass(state: "done" | "current" | "todo" | "skipped", className?: string) {
  return cn(
    "flex h-full min-h-11 w-full min-w-0 flex-col items-start gap-0.5 rounded-b-md border-t-[3px] px-0.5 pb-1 pt-2 text-left transition-colors",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    state === "current" ? "border-brand-ink text-foreground"
    : state === "done" ? "border-brand-ink text-muted-foreground hover:text-foreground"
    : "border-border-strong text-muted-foreground hover:text-foreground",
    className,
  );
}

/** The words under the line: the step's name (ticked when finished) and, where there is room, the choice made. */
export function StepWords({ label, current, done, text }: { label: React.ReactNode; current: boolean; done: boolean; text?: string | null }) {
  const ticked = done && !current;
  return (
    <span className="flex w-full min-w-0 flex-col">
      <span className={cn("flex min-w-0 items-center gap-1 text-[13px] leading-5 max-sm:gap-0.5 max-sm:text-[12px] lg:text-[14px]", current ? "font-bold" : "font-medium")}>
        {ticked ? <Check aria-hidden className="size-3.5 shrink-0 text-brand-ink max-sm:size-3" /> : null}
        <span className="truncate">
          {label}
          {ticked ? <span className="sr-only"> (done)</span> : null}
        </span>
      </span>
      {text ? <span className="hidden truncate text-[12.5px] leading-4 text-muted-foreground lg:block">{text}</span> : null}
    </span>
  );
}
