"use client";

import * as React from "react";
import { useActionState } from "react";
import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { PAGE_TITLE_CLASS } from "@/components/ui/page-header";

import { createTicketAction } from "@/app/(app)/tickets/actions";
import { EMPTY_STATE } from "../action-state";
import { CustomerStep } from "./step-customer";
import { DetailsStep } from "./step-details";
import { DeviceStep } from "./step-device";
import { ProblemStep } from "./step-problem";
import { Stepper } from "./stepper";
import { MobileBar, SummaryPanel } from "./summary";
import {
  LAST_STEP,
  STEPS,
  advanceDevice,
  fieldValues,
  initialState,
  initialStep,
  stepForServerError,
  stepMessage,
  stepStatus,
  submitBlocker,
  summaryLine,
  summaryRows,
  validate,
  type AssetOption,
  type CheckInContext,
  type CheckInState,
  type Option,
  type WarrantyOption,
} from "./flow";
import type { SearchCustomer } from "@/lib/customers/search-options";
import { DEFAULT_DEVICE_KINDS, deviceKindsForShopType, type DeviceKind, type SaveIntakeOptions } from "@/lib/intake-options";
import { useShopProfile } from "@/components/shop-profile/shop-profile-provider";

export type EasyCheckInProps = {
  timeZone?: string;
  customers: SearchCustomer[];
  assetsByCustomer: Record<string, AssetOption[]>;
  techs: Option[];
  problemTypes: string[];
  defaultCustomerId?: string;
  locations?: Option[];
  defaultLocationId?: string;
  checklists?: Option[];
  warrantiesByCustomer?: Record<string, WarrantyOption[]>;
  slaHint?: string;
  /** The shop's device boxes (Settings, Workflow). The standard list when left out. */
  deviceKinds?: readonly DeviceKind[];
  /** A picture chosen for a problem, by the problem's name. */
  problemPictures?: Record<string, string>;
  /**
   * The owner only: the one action that saves the device and problem boxes. Its presence
   * switches on "Add this to my devices" and the "Add more devices / problems" links.
   */
  saveOptions?: SaveIntakeOptions;
};

/**
 * The Easy-mode check-in: choices on the left, a live "This repair" on the
 * right, like the Sell screen.
 *
 * Every choice lives in one CheckInState and reaches the server as hidden
 * inputs (see fieldValues), so the form posts exactly what createTicketAction
 * has always read, whichever step happens to be on screen. The inputs you type
 * into have no name of their own; the hidden ones carry the value.
 */
export function EasyCheckIn({
  timeZone,
  customers,
  assetsByCustomer,
  techs,
  problemTypes,
  defaultCustomerId,
  locations = [],
  defaultLocationId,
  checklists = [],
  warrantiesByCustomer = {},
  slaHint,
  deviceKinds = DEFAULT_DEVICE_KINDS,
  problemPictures,
  saveOptions,
}: EasyCheckInProps) {
  const [server, formAction, pending] = useActionState(createTicketAction, EMPTY_STATE);
  // "Add this to my devices" changes the list without leaving the check-in; the page's own copy follows on its next load.
  const [addedKinds, setAddedKinds] = React.useState<readonly DeviceKind[] | null>(null);
  const shop = useShopProfile();
  // The standard boxes put this shop's kind of work first; a list edited in Settings is left as it is.
  const kinds = deviceKindsForShopType(addedKinds ?? deviceKinds, shop?.hydrated ? shop.profile.shopType : null);
  const ctx = React.useMemo<CheckInContext>(
    () => ({ timeZone, customers, assetsByCustomer, warrantiesByCustomer, techs, problemTypes, locations, checklists, deviceKinds: kinds, problemPictures }),
    [timeZone, customers, assetsByCustomer, warrantiesByCustomer, techs, problemTypes, locations, checklists, kinds, problemPictures],
  );

  const [state, setState] = React.useState<CheckInState>(() => initialState({ customerId: defaultCustomerId, locationId: defaultLocationId }));
  const [step, setStep] = React.useState(() => initialStep(defaultCustomerId));
  /** The steps something was refused on: their messages stay up until each is fixed. A step nobody has tried to leave yet is not scolded. */
  const [attempted, setAttempted] = React.useState<number[]>([]);
  /** Counts refusals (a Next or a Check in that was stopped), so each one brings its message into view. */
  const [refusals, setRefusals] = React.useState(0);
  const refuse = (steps: number[]) => {
    setAttempted((current) => [...new Set([...current, ...steps])]);
    setRefusals((count) => count + 1);
  };

  // A refusal from the server lands on the step that can fix it.
  const [seen, setSeen] = React.useState(server);
  if (server !== seen) {
    setSeen(server);
    if (server?.error) {
      setStep(stepForServerError(server.error));
      setRefusals((count) => count + 1);
    }
  }

  const blocker = submitBlocker(state, ctx);
  const issues = validate(state, ctx).filter((issue) => attempted.includes(issue.step));
  const values = fieldValues(state, ctx);
  const statuses = STEPS.map((_, index) => stepStatus(state, ctx, index));

  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const stepperRef = React.useRef<HTMLDivElement>(null);
  const leftRef = React.useRef<HTMLDivElement>(null);
  const firstRender = React.useRef(true);
  const shownRefusals = React.useRef(0);
  React.useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    // Step 1 puts the cursor in its search box itself.
    if (step !== 0) headingRef.current?.focus({ preventScroll: true });
    // A refusal brings its message into view (it is under the heading, but the page may be
    // scrolled to the bottom of the tiles); an ordinary step change shows the top of the step.
    const refused = refusals !== shownRefusals.current;
    shownRefusals.current = refusals;
    // The step's own message first; a refusal from the server (above the heading) when there is none.
    const message = refused ? (leftRef.current?.querySelector("section [data-issues]") ?? leftRef.current?.querySelector("[data-issues]")) : null;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (message) {
      message.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
      return;
    }
    // A new step starts at the top, title and all: whichever box scrolls (the page on a phone, the
    // left column on a till screen) goes back to its start at once, so no step opens part way down.
    for (let box: HTMLElement | null = stepperRef.current; box; box = box.parentElement) box.scrollTop = 0;
  }, [step, refusals]);

  const goTo = (next: number) => setStep(Math.max(0, Math.min(LAST_STEP, next)));
  const advance = () => goTo(step + 1);

  /** The Next button, here and on the phone's bar. A required choice that is missing stops it with its message. */
  function goNext() {
    if (step === 1) {
      const next = advanceDevice(state);
      setState(next.state);
      if (next.leave) goTo(2);
      return;
    }
    const missing = validate(state, ctx).some((issue) => issue.step === step && (step === 0 || step === 2));
    if (missing) {
      refuse([step]);
      return;
    }
    advance();
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    const found = validate(state, ctx);
    const first = found[0];
    if (pending || first) {
      event.preventDefault();
      if (first) {
        // Everything in the way is shown on its own step, the first one right now.
        refuse(found.map((issue) => issue.step));
        goTo(first.step);
      }
    }
  }

  // A scanner, a keyboard or a stray Enter must never check a repair in. In a field marked
  // data-enter="next" (the name, the model, ...) it means Next instead.
  function onKeyDown(event: React.KeyboardEvent<HTMLFormElement>) {
    if (event.key !== "Enter" || event.nativeEvent.isComposing || !(event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
    if (event.target.dataset.enter === "next") goNext();
  }

  const reason = blocker?.message ?? null;
  const rows = summaryRows(state, ctx);

  return (
    // The till frame: the questions on the left, "This repair" on the right where the bill
    // sits on the Sell screen, and the one big button (Next, then Check in) at its foot.
    <form
      action={formAction}
      noValidate
      onSubmit={onSubmit}
      onKeyDown={onKeyDown}
      onReset={(event) => event.preventDefault()}
      // A tablet's "This repair" is 340px so the four steps keep their names; 400px from a laptop up.
      className="grid w-full grid-cols-1 md:h-full md:grid-cols-[minmax(0,1fr)_minmax(0,340px)] md:grid-rows-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,400px)] 2xl:grid-cols-[minmax(0,1fr)_minmax(0,420px)]"
    >
      {Object.entries(values).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}

        {/* md:relative: the scroller is the containing block of the hidden native <select>s and checkboxes that
            Radix positions absolutely, so they are clipped here instead of stretching the whole page. */}
        <div ref={leftRef} className="flex min-w-0 flex-col gap-4 px-4 pb-32 pt-3.5 sm:p-4 sm:pb-32 md:relative md:min-h-0 md:overflow-y-auto md:px-6 md:py-5 [&_[data-inline-next]]:hidden">
          <div className="flex min-h-10 items-center justify-between gap-3">
            <h1 className={PAGE_TITLE_CLASS}>New repair</h1>
            <Button asChild variant="outline" className="h-10 rounded-lg">
              <Link href="/counter">Cancel</Link>
            </Button>
          </div>
          <div ref={stepperRef}>
            <Stepper step={step} statuses={statuses} onStep={goTo} />
          </div>

          {server?.error ? (
            <div role="alert" data-issues="" className="flex scroll-mt-28 scroll-mb-44 items-start gap-2.5 rounded-lg border border-destructive/40 bg-destructive-soft px-3.5 py-2.5 text-[14px] font-medium text-destructive">
              <AlertCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
              <span>{server.error}</span>
            </div>
          ) : null}

          <section aria-labelledby="ci-heading" className="flex flex-col gap-4">
            <div className="flex flex-col gap-0.5">
              <h2 id="ci-heading" ref={headingRef} tabIndex={-1} className="text-[20px] font-semibold tracking-tight outline-none">
                {STEPS[step].title}
              </h2>
              {/* On a phone the search box and New customer right below say this themselves. */}
              <p className={cn("text-[14px] text-muted-foreground", step === 0 && "max-sm:hidden")}>{STEPS[step].hint}</p>
            </div>

            {step === 0 ? <CustomerStep state={state} ctx={ctx} setState={setState} onChosen={() => goTo(1)} onNext={goNext} issues={issues} /> : null}
            {step === 1 ? (
              <DeviceStep state={state} ctx={ctx} setState={setState} onAdvance={() => goTo(2)} onNext={goNext} issues={issues} saveOptions={saveOptions} onKindsChanged={setAddedKinds} />
            ) : null}
            {step === 2 ? <ProblemStep state={state} ctx={ctx} setState={setState} onChosen={() => goTo(3)} onNext={goNext} issues={issues} canEditOptions={Boolean(saveOptions)} /> : null}
            {step === 3 ? <DetailsStep state={state} ctx={ctx} setState={setState} issues={issues} slaHint={slaHint} /> : null}
          </section>

          {/* On a phone the summary is not beside the choices, so the last step shows it above the bar. From an iPad in portrait (md) it sits beside them. */}
          {step === LAST_STEP ? (
            <div className="md:hidden">
              <SummaryPanel rows={rows} onChange={goTo} reason={reason} pending={pending} showActions={false} />
            </div>
          ) : null}
        </div>

        <aside aria-label="This repair" className="hidden min-h-0 border-l border-border bg-surface md:flex md:flex-col">
          <SummaryPanel
            till
            rows={rows}
            onChange={goTo}
            reason={reason}
            pending={pending}
            step={step}
            onNext={goNext}
            onBack={() => goTo(step - 1)}
          />
        </aside>

      <MobileBar step={step} line={summaryLine(state, ctx)} reason={reason} warning={stepMessage(issues, step)} pending={pending} onNext={goNext} />
    </form>
  );
}
