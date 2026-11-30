"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
// Play / Square are transport controls and Timer is the concept; the bin
// comes from ACTIONS.
import { Play, Square, Timer } from "lucide-react";
import { toast } from "sonner";

import { SubmitButton } from "@/components/ui/submit-button";
import { ACTIONS } from "@/components/ui/icons";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/components/ui/cn";
import {
  deleteTimeEntryAction,
  startTimerAction,
  stopTimerAction,
} from "@/app/(app)/tickets/actions";
import { setTimeEntryBillableAction } from "@/app/(app)/tickets/time-actions";
import { formatCents } from "@/lib/money";
import { formatHm } from "@/lib/labour";
import { formatClock, formatDuration } from "./ticket-meta";

export type TimeEntryRow = {
  id: string;
  userName: string;
  startedAtISO: string;
  startedAtLabel: string;
  seconds: number | null;
  running: boolean;
  note: string | null;
  billable: boolean;
  /** Set once this entry has been charged onto an invoice. */
  invoiceId: string | null;
  /** What it will bill as, rounded up to the shop's increment. */
  amountCents: number;
  /** Those rounded seconds, so the row can show what is actually charged. */
  billableSeconds: number;
};

/**
 * Built-in time tracking. One running timer per user per ticket, enforced
 * server-side — the button state here is convenience, not the guarantee.
 */
export function TimerCard({
  ticketId,
  entries,
  completedSeconds,
  myRunningEntry,
  showMoney = true,
}: {
  ticketId: string;
  entries: TimeEntryRow[];
  completedSeconds: number;
  myRunningEntry: TimeEntryRow | null;
  /** False for a technician: the hours show, what they bill as does not (lib/money-access.ts). */
  showMoney?: boolean;
}) {
  const unbilled = entries.filter(
    (entry) => entry.billable && !entry.invoiceId && !entry.running,
  );
  const unbilledSeconds = unbilled.reduce(
    (sum, entry) => sum + entry.billableSeconds,
    0,
  );
  const unbilledCents = unbilled.reduce(
    (sum, entry) => sum + entry.amountCents,
    0,
  );

  return (
    <Card>
      <CardHeader
        icon={Timer}
        title="Time"
        // min-h-13: the same 52px band as the cards with a 32px header button.
        className="min-h-13"
        action={
          <span className="text-xs font-medium tabular-nums text-muted-foreground">
            {formatDuration(completedSeconds)} logged
          </span>
        }
      />

      <CardContent className="flex flex-col gap-3">
        {myRunningEntry ? (
          <form
            action={stopTimerAction.bind(null, ticketId)}
            className="flex flex-wrap items-center gap-2 rounded-md bg-status-in-progress-bg px-3 py-2"
          >
            <span className="flex items-center gap-1.5 text-sm font-semibold text-status-in-progress-fg">
              <span className="size-1.5 animate-pulse rounded-full bg-status-in-progress" />
              <LiveDuration startedAtISO={myRunningEntry.startedAtISO} />
            </span>
            <Input
              name="note"
              placeholder="What are you working on?"
              className="h-9 min-w-[10rem] flex-1 bg-surface"
              aria-label="Note for this time entry"
            />
            <SubmitButton size="sm" variant="outline" pendingLabel="Stopping…">
              <Square className="size-3.5" />
              Stop
            </SubmitButton>
          </form>
        ) : (
          <form action={startTimerAction.bind(null, ticketId)}>
            {/* A real 40px button as wide as its words (a full-width 32px bar read as a strip, not a button). */}
            <SubmitButton
              variant="outline"
              className="w-full sm:w-fit"
              pendingLabel="Starting…"
            >
              <Play className="size-4" />
              Start timer
            </SubmitButton>
          </form>
        )}

        {entries.length === 0 ? (
          <p className="text-xs text-muted-foreground">No time logged yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {entries.map((entry) => (
              <TimeRow key={entry.id} entry={entry} showMoney={showMoney} />
            ))}
          </ul>
        )}

        {unbilled.length > 0 ? (
          <div className="flex items-baseline justify-between gap-3 border-t border-border pt-3">
            <span className="text-label font-semibold text-muted-foreground">
              {unbilled.length} unbilled · {formatHm(unbilledSeconds)}
            </span>
            {showMoney ? (
              <span className="text-body font-bold tabular-nums text-foreground">
                {formatCents(unbilledCents)}
              </span>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

/**
 * One logged stretch of bench time.
 *
 * The billable checkbox is the only control here that costs money, so it is the
 * only one that reports back: an entry already on an invoice is locked, and
 * says so, rather than silently ignoring the click.
 */
function TimeRow({ entry, showMoney }: { entry: TimeEntryRow; showMoney: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const billed = entry.invoiceId !== null;

  async function toggle(next: boolean) {
    setBusy(true);
    const result = await setTimeEntryBillableAction(entry.id, next);
    setBusy(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    router.refresh();
  }

  return (
    <li className="flex items-start justify-between gap-2 py-2 text-sm first:pt-0 last:pb-0">
      {/* The whole row is the checkbox's label, so it is a 48px target in Easy mode (globals.css). */}
      <label className={cn("flex min-w-0 flex-1 items-start gap-2.5", !(busy || billed || entry.running) && "cursor-pointer")}>
        <Checkbox
          className="mt-0.5 size-4"
          checked={entry.billable}
          disabled={busy || billed || entry.running}
          onCheckedChange={(next) => toggle(next === true)}
          aria-label={`Bill ${entry.userName}'s time on this repair`}
        />
        <span className="block min-w-0">
          <span className="block truncate text-foreground">
            {entry.userName}
            <span className="ml-1.5 text-xs text-faint-foreground">
              {entry.startedAtLabel}
            </span>
          </span>
          {entry.note ? (
            <span className="block truncate text-xs text-muted-foreground">{entry.note}</span>
          ) : null}
          {entry.running ? null : (
            <span className="block text-xs text-faint-foreground">
              {billed
                ? "Billed"
                : entry.billable
                  ? showMoney ? `Unbilled · ${formatCents(entry.amountCents)}` : "Unbilled"
                  : "Not billable"}
            </span>
          )}
        </span>
      </label>
      <div className="flex shrink-0 items-center gap-1">
        <span
          className={cn(
            "tabular-nums",
            entry.running
              ? "font-medium text-status-in-progress-fg"
              : "text-muted-foreground",
          )}
        >
          {entry.running ? (
            <LiveDuration startedAtISO={entry.startedAtISO} />
          ) : (
            formatDuration(entry.seconds ?? 0)
          )}
        </span>
        {billed ? (
          // No delete button: the money is on an invoice. Voiding it releases
          // the entry, which is the only honest way back.
          <span className="size-6" aria-hidden />
        ) : (
          <form action={deleteTimeEntryAction.bind(null, entry.id)}>
            <SubmitButton
              variant="ghost"
              size="icon"
              pendingLabel=""
              aria-label="Delete time entry"
              className="size-6 text-faint-foreground hover:text-destructive"
            >
              <ACTIONS.delete className="size-3.5" />
            </SubmitButton>
          </form>
        )}
      </div>
    </li>
  );
}

/**
 * Ticks a running timer once a second.
 *
 * Renders a dashed placeholder until mounted: computing elapsed time from
 * `Date.now()` during render would differ between the server HTML and the first
 * client paint, which React reports as a hydration mismatch.
 */
function LiveDuration({ startedAtISO }: { startedAtISO: string }) {
  const [seconds, setSeconds] = React.useState<number | null>(null);

  React.useEffect(() => {
    const startedAt = new Date(startedAtISO).getTime();
    const tick = () =>
      setSeconds(Math.max(0, Math.round((Date.now() - startedAt) / 1000)));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [startedAtISO]);

  return (
    <span className="tabular-nums">
      {seconds === null ? "--:--:--" : formatClock(seconds)}
    </span>
  );
}
