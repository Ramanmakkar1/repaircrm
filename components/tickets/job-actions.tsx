"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { BellRing, Copy, Phone, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { ACTIONS } from "@/components/ui/icons";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  markPickedUpAction,
  notifyReadyForPickupAction,
  postUpdateAction,
} from "@/app/(app)/tickets/actions";
import { canPlaceCalls } from "@/lib/native/capacitor";
import { EMPTY_STATE } from "./action-state";
import type { Canned } from "./canned-manager";
import { READY_CALL_REASON, sheetShortcut, type ReadyReach } from "./job-screen-logic";
import { READY_FOR_PICKUP_STATUS, RESOLVED_STATUS } from "./ticket-meta";
import { useSetOptimisticStatus, useTicketStatus } from "./ticket-status";
import { UpdateComposer } from "./update-composer";

/**
 * Every press on the repair screen that changes what state the repair is in.
 *
 * ---------------------------------------------------------------------------
 * WHY ONE PROVIDER
 * ---------------------------------------------------------------------------
 * The status pills, the big action button (rendered twice: in the side column on
 * a tablet, pinned above the tab bar on a phone) and the Reopen button all end
 * in the same few sheets. One provider owns them, so each is mounted once and
 * the buttons only ask for it.
 *
 * Nothing here is a new rule. A status move is `postUpdateAction`, the same
 * action the update composer posts; the pickup notice and the hand-over are
 * `notifyReadyForPickupAction` and `markPickedUpAction`, the same ones the
 * pickup buttons press. What is new is only WHERE the confirmation shows: in a
 * sheet, so a press that sends a message or closes the repair is never silent.
 */

type JobActionsValue = {
  ticketId: string;
  /** The status being shown right now (a press paints ahead of the round trip). */
  status: string;
  /** A write is in flight. */
  busy: boolean;
  /**
   * A plain move with no note and no message: Start repair, Resume repair.
   * `success` words the toast when the caller knows more (Mark ready · Copy number).
   */
  changeStatus: (target: string, success?: () => string | Promise<string>) => void;
  /** The status sheet: an optional note, an optional message to the customer, then the move. */
  openStatus: (target: string) => void;
  /** "Tell the customer it is ready" confirmation. */
  openReady: () => void;
  /** "The customer collected it" confirmation. */
  openHandover: () => void;
};

const JobActionsContext = React.createContext<JobActionsValue | null>(null);

export function useJobActions(): JobActionsValue {
  const value = React.useContext(JobActionsContext);
  if (!value) throw new Error("useJobActions must be used inside <JobActionsProvider>.");
  return value;
}

type SheetKind = "status" | "ready" | "handover";

export function JobActionsProvider({
  ticketId,
  status,
  statuses,
  pickedUp,
  customerName,
  customerEmail,
  cannedResponses,
  reach,
  handoverWarning = null,
  children,
}: {
  ticketId: string;
  /** The server's status; the provider paints the optimistic one on top. */
  status: string;
  statuses: string[];
  pickedUp: boolean;
  /** First name, for "Tell Owen it is ready". */
  customerName: string;
  customerEmail: string | null;
  cannedResponses: Canned[];
  /**
   * How "it is ready" would reach the customer (consent and messaging checked
   * on the server). Without it the dialog offers the message, as it always did.
   */
  reach?: ReadyReach;
  /**
   * What is not sorted out on the money ("They still owe $120.00."), shown as a
   * warning in the hand-over dialog, which then says "Hand over anyway".
   */
  handoverWarning?: string | null;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const liveStatus = useTicketStatus(status);
  const setOptimisticStatus = useSetOptimisticStatus();
  const [sheet, setSheet] = React.useState<SheetKind | null>(null);
  // Kept after the sheet closes, so the words do not change while it fades out.
  const [target, setTarget] = React.useState(status);
  const [busy, setBusy] = React.useState(false);
  const [, startTransition] = React.useTransition();

  const readyStatus =
    statuses.find((s) => s.trim().toLowerCase() === READY_FOR_PICKUP_STATUS.toLowerCase()) ??
    READY_FOR_PICKUP_STATUS;

  const changeStatus = React.useCallback(
    (target: string, success?: () => string | Promise<string>) => {
      setBusy(true);
      startTransition(async () => {
        setOptimisticStatus(target);
        const body = new FormData();
        body.set("status", target);
        const result = await postUpdateAction(ticketId, EMPTY_STATE, body);
        setBusy(false);
        if (result.error) {
          toast.error(result.error);
          return;
        }
        // `done` says what really happened ("Started. It's yours now.") when the server did more than move it.
        toast.success(success ? await success() : (result.done ?? `Moved to ${target}.`));
      });
    },
    [ticketId, setOptimisticStatus],
  );

  /** The pickup notice: marks it ready AND tells the customer. Same toasts the pickup button has. */
  function notify() {
    setBusy(true);
    setSheet(null);
    startTransition(async () => {
      setOptimisticStatus(READY_FOR_PICKUP_STATUS);
      const result = await notifyReadyForPickupAction(ticketId);
      setBusy(false);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      if (result.notice) toast.warning(result.notice, { duration: 12_000 });
      else toast.success(result.done ?? "Marked ready for pickup.");
      router.refresh();
    });
  }

  /** Hand-over: stamps the pickup and closes the repair. */
  function handOver() {
    setBusy(true);
    setSheet(null);
    startTransition(async () => {
      setOptimisticStatus(RESOLVED_STATUS);
      const result = await markPickedUpAction(ticketId);
      setBusy(false);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Marked picked up and closed.");
      router.refresh();
    });
  }

  const value = React.useMemo<JobActionsValue>(
    () => ({
      ticketId,
      status: liveStatus,
      busy,
      changeStatus,
      openStatus: (next) => {
        setTarget(next);
        setSheet("status");
      },
      openReady: () => setSheet("ready"),
      openHandover: () => setSheet("handover"),
    }),
    [ticketId, liveStatus, busy, changeStatus],
  );

  const close = () => setSheet(null);
  const shortcut = sheetShortcut(target, status, pickedUp);
  // Nothing would reach the customer: offer the call, never a message that does not go.
  const callInstead = reach?.kind === "call" ? reach : null;
  const sendWord = reach?.kind === "message" ? (reach.channel === "text" ? "text" : "email") : "tell";
  /** Marks it ready with no message. The call (or the copied number) happens beside it. */
  const markReadyAndCall = (success?: () => string | Promise<string>) => {
    setSheet(null);
    changeStatus(readyStatus, success);
  };

  return (
    <JobActionsContext.Provider value={value}>
      {children}

      {/* A status move: the note (optional) and the message to the customer (optional) ride along. */}
      <Dialog open={sheet === "status"} onOpenChange={(open) => !open && close()}>
        <DialogContent
          className="max-h-[90dvh] max-w-lg overflow-y-auto"
          // Focus starts on the sheet's title, not on its first button: that is the
          // "Mark ready and tell Owen" shortcut, which a stray Enter (or a barcode
          // scanner's Enter) would otherwise press, texting the customer. The title
          // also does not pop the on-screen keyboard over the sheet the way the
          // note field would; one Tab reaches the buttons and the note.
          onOpenAutoFocus={(event) => {
            const title = (event.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>("[data-sheet-title]");
            if (!title) return;
            event.preventDefault();
            title.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle data-sheet-title tabIndex={-1} className="text-xl outline-none">
              Move to {target}?
            </DialogTitle>
            <DialogDescription className="text-sm">
              Add a note if you like. It is saved in Updates with the move.
            </DialogDescription>
          </DialogHeader>

          {shortcut === "notify" && !callInstead ? (
            <ShortcutBlock
              title="Want the customer told too?"
              hint={`Marks it ${readyStatus} and sends the shop's pickup message to ${customerName}${reach?.kind === "message" ? ` by ${reach.channel} to ${reach.to}` : " by text or email"}.`}
              action={
                // Outline: the sheet's own button below is the one primary.
                <Button type="button" variant="outline" className="h-12 w-full text-base sm:w-auto" disabled={busy} onClick={notify}>
                  <BellRing aria-hidden />
                  Mark ready and {sendWord} {customerName}
                </Button>
              }
            />
          ) : null}
          {shortcut === "handover" ? (
            <ShortcutBlock
              title="Did the customer collect it?"
              hint="Marks it picked up and closes the repair."
              action={
                <Button type="button" variant="outline" className="h-12 w-full text-base sm:w-auto" disabled={busy} onClick={() => setSheet("handover")}>
                  <ACTIONS.receive aria-hidden />
                  Hand over to customer
                </Button>
              }
            />
          ) : null}

          <UpdateComposer
            easy
            ticketId={ticketId}
            currentStatus={status}
            fixedStatus={target}
            statuses={statuses}
            cannedResponses={cannedResponses}
            customerEmail={customerEmail}
            onPosted={close}
          />
        </DialogContent>
      </Dialog>

      {/* Tell the customer it is ready, or, when nothing would reach them, mark it and call. ONE primary. */}
      <Dialog open={sheet === "ready"} onOpenChange={(open) => !open && close()}>
        <DialogContent className="max-w-md">
          {callInstead ? (
            <>
              <DialogHeader>
                <DialogTitle className="text-xl">Mark it ready and call {customerName}?</DialogTitle>
                <DialogDescription className="text-sm">
                  No message will be sent: {READY_CALL_REASON[callInstead.reason]}.
                  {callInstead.phone ? " Give them a call to say it is ready." : " There is no number to call either; add one on the customer."}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter className="flex-col-reverse items-stretch gap-2 sm:flex-row sm:items-center">
                <Button type="button" variant="outline" className="h-12 text-base" onClick={() => {
                    setTarget(readyStatus);
                    setSheet("status");
                  }}>
                  Add a note first
                </Button>
                {callInstead.phone ? (
                  <MarkReadyCallButton phone={callInstead.phone} busy={busy} onMarkReady={markReadyAndCall} />
                ) : (
                  <Button type="button" className="h-12 text-base" disabled={busy} onClick={() => markReadyAndCall()}>
                    Mark ready
                  </Button>
                )}
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle className="text-xl">Tell {customerName} it is ready?</DialogTitle>
                <DialogDescription className="text-sm">
                  This marks the repair {readyStatus} and sends the shop&rsquo;s pickup message
                  {reach?.kind === "message" ? ` by ${reach.channel} to ${reach.to}.` : " by text or email."}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter className="flex-col-reverse items-stretch gap-2 sm:flex-row sm:items-center">
                <Button type="button" variant="outline" className="h-12 text-base" onClick={() => {
                    setTarget(readyStatus);
                    setSheet("status");
                  }}>
                  Just change the status
                </Button>
                <Button type="button" className="h-12 text-base" disabled={busy} onClick={notify}>
                  <BellRing aria-hidden />
                  Mark ready and {sendWord} {customerName}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Hand-over closes the repair, so it asks first. */}
      <Dialog open={sheet === "handover"} onOpenChange={(open) => !open && close()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl">
              {handoverWarning ? "Hand it over before it is paid?" : "Hand this repair over?"}
            </DialogTitle>
            <DialogDescription className="text-sm">
              This marks it picked up and closes the repair. Do it once the customer has the device in
              their hands.
            </DialogDescription>
          </DialogHeader>
          {handoverWarning ? (
            <p role="alert" className="flex items-start gap-2.5 rounded-xl bg-destructive-soft px-4 py-3 text-base font-medium text-destructive">
              <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
              <span>{handoverWarning}</span>
            </p>
          ) : null}
          <DialogFooter className="flex-col-reverse items-stretch gap-2 sm:flex-row sm:items-center">
            <Button type="button" variant="outline" className="h-12 text-base" onClick={close}>
              Not yet
            </Button>
            <Button
              type="button"
              variant={handoverWarning ? "destructive" : "default"}
              className="h-12 text-base"
              disabled={busy}
              onClick={handOver}
            >
              <ACTIONS.receive aria-hidden />
              {handoverWarning ? "Hand over anyway" : "Hand over to customer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </JobActionsContext.Provider>
  );
}

/** A one-tap alternative shown above the note: the same button the repair screen already has. */
function ShortcutBlock({ title, hint, action }: { title: string; hint: string; action: React.ReactNode }) {
  return (
    <div className={cn("flex flex-col gap-3 rounded-xl bg-accent-soft p-4")}>
      <div className="flex flex-col gap-1">
        <p className="text-base font-semibold text-foreground">{title}</p>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
      {action}
    </div>
  );
}

/**
 * "Mark ready · Call": a tel: link where it rings a phone (the app, a phone or
 * tablet browser). On a counter PC a tel: link only opens the system's "pick an
 * app" box, so there it marks the repair ready and copies the number instead.
 *
 * Rendered only inside the open Ready dialog, so the device check runs in the
 * browser, never on the server.
 */
function MarkReadyCallButton({
  phone,
  busy,
  onMarkReady,
}: {
  phone: string;
  busy: boolean;
  onMarkReady: (success?: () => string | Promise<string>) => void;
}) {
  const [dials] = React.useState(canPlaceCalls);

  if (dials) {
    return (
      <Button asChild className="h-12 text-base">
        <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} onClick={() => onMarkReady()} aria-disabled={busy || undefined}>
          <Phone aria-hidden />
          Mark ready · Call {phone}
        </a>
      </Button>
    );
  }

  return (
    <Button
      type="button"
      className="h-12 text-base"
      disabled={busy}
      onClick={() => {
        // The copy starts inside the click itself: Safari (and Firefox on a slow
        // reply) drops clipboard permission once anything has been awaited first.
        // If marking ready then fails, the number on the clipboard does no harm.
        const copied = copyText(phone);
        onMarkReady(async () => ((await copied) ? `Marked ready. Number copied: ${phone}` : `Marked ready. Call ${phone}`));
      }}
    >
      <Copy aria-hidden />
      Mark ready · Copy number
    </Button>
  );
}

/** True once the text is on the clipboard; false where there is no clipboard (an insecure page, a locked-down browser). */
function copyText(text: string): Promise<boolean> {
  try {
    return navigator.clipboard.writeText(text).then(
      () => true,
      () => false,
    );
  } catch {
    return Promise.resolve(false);
  }
}
