import { ChevronDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ACTIONS } from "@/components/ui/icons";
import { cn } from "@/components/ui/cn";
import type { ReportPeriod } from "./period";

/**
 * "Show me April 3rd to the 19th."
 *
 * A plain GET form, not a client component — submitting it navigates to
 * `/reports?period=custom&from=…&to=…`, which is the same URL the pills produce
 * and therefore bookmarkable, shareable and back-button-able in exactly the
 * same way. No JavaScript is involved in any of that.
 *
 * The inputs are seeded with the range currently on screen, so switching from
 * "Last month" to a custom window starts from last month's dates rather than
 * from nothing.
 *
 * Easy mode tucks the two dates behind one big "Pick your own dates" button
 * (open already when a custom range is on screen), so the page starts with
 * four choices instead of four choices and a form. Full mode keeps it inline.
 */
export function DateRangeForm({
  period,
  location,
  simple = false,
}: {
  period: ReportPeriod;
  /** Carried through so picking a range does not silently reset the location. */
  location?: string | null;
  simple?: boolean;
}) {
  const active = period.key === "custom";

  const form = (
    <form
      method="get"
      action="/reports"
      className="flex flex-wrap items-end gap-3 max-sm:grid max-sm:grid-cols-2 max-sm:[&>button]:col-span-2"
    >
      <input type="hidden" name="period" value="custom" />
      {location ? (
        <input type="hidden" name="location" value={location} />
      ) : null}

      <Field label="From" name="from" value={period.fromValue} />
      <Field label="To" name="to" value={period.toValue} />

      <Button
        type="submit"
        variant={active ? "default" : "outline"}
        className="rounded-lg"
      >
        <ACTIONS.filter />
        Apply dates
      </Button>
    </form>
  );

  if (!simple) return form;

  return (
    // A phone opens this from the "Pick dates" chip, with the two dates already in view.
    <details open={active || undefined} className={cn("group relative w-full sm:w-fit", !active && "max-sm:hidden")}>
      <summary
        className={cn(
          // The chip above already says it on a phone.
          "flex h-10 max-sm:hidden pointer-coarse:h-12 cursor-pointer list-none items-center justify-between gap-4 rounded-lg border px-3.5 text-[14px] font-medium transition-colors",
          active ? "border-border-strong bg-selected text-foreground" : "border-border bg-surface text-foreground hover:border-border-strong",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden",
        )}
      >
        <span>
          Pick your own dates
          {active ? (
            <span className="ml-2 font-normal opacity-80">
              {period.rangeLabel}
            </span>
          ) : null}
        </span>
        <ChevronDown
          aria-hidden
          className="size-4 shrink-0 opacity-70 transition-transform group-open:rotate-180"
        />
      </summary>
      {/* A small panel under the button, not a second row that pushes the page down. */}
      <div className="z-20 rounded-xl border border-border bg-surface p-4 sm:absolute sm:mt-2 sm:shadow-lg sm:right-0 sm:top-full sm:w-max">{form}</div>
    </details>
  );
}

function Field({
  label,
  name,
  value,
}: {
  label: string;
  name: string;
  value: string;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-label font-semibold text-muted-foreground">
        {label}
      </span>
      <input
        type="date"
        name={name}
        defaultValue={value}
        className={cn(
          "h-10 w-full min-w-0 rounded-lg border border-border-strong bg-surface px-3 text-[14px] font-medium text-foreground",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
        )}
      />
    </label>
  );
}
