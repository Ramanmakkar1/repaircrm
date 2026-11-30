"use client";

import * as React from "react";
import { useActionState } from "react";

import { toast } from "sonner";

import { Button, type ButtonProps } from "@/components/ui/button";
import { ACTIONS, ICONS } from "@/components/ui/icons";
import { SubmitButton } from "@/components/ui/submit-button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  deleteTicketAction,
  makeInvoiceAction,
  updateTicketAction,
} from "@/app/(app)/tickets/actions";
import { EMPTY_STATE, type ActionState } from "./action-state";
import type { Option, WarrantyOption } from "./ticket-form";
import { PRIORITIES, PRIORITY_META } from "./ticket-meta";
import { useShopProfile } from "@/components/shop-profile/shop-profile-provider";

// ---------------------------------------------------------------------------

export type TicketEditValues = {
  subject: string;
  problemType: string;
  priority: string;
  assignedToId: string | null;
  assetId: string | null;
  /** Pre-formatted yyyy-MM-dd so the date input doesn't re-parse a timestamp. */
  dueDate: string;
  diagnosticNotes: string;
  /** The warranted line this ticket claims against, if any. */
  warrantyInvoiceLineId?: string | null;
};

/** How a dialog's opening button looks, so the header can set it in the menu or as the big one. */
export type TriggerLook = Pick<ButtonProps, "variant" | "size" | "className">;

export function EditTicketDialog({
  ticketId,
  values,
  problemTypes,
  techs,
  assets,
  warranties = [],
  trigger,
}: {
  ticketId: string;
  values: TicketEditValues;
  problemTypes: string[];
  techs: Option[];
  assets: Option[];
  /** This customer's still-live warranted purchases. Empty hides the field. */
  warranties?: WarrantyOption[];
  trigger?: TriggerLook;
}) {
  const [open, setOpen] = React.useState(false);

  // Closing on success is part of the submit, not an effect watching `state`.
  const [state, formAction, pending] = useActionState(
    async (previous: ActionState, formData: FormData): Promise<ActionState> => {
      const result = await updateTicketAction(ticketId, previous, formData);
      if (result.ok) {
        setOpen(false);
        toast.success("Repair updated.");
      }
      return result;
    },
    EMPTY_STATE,
  );

  // The shop may have retired a problem type after this ticket was written —
  // keep the current value selectable so saving can't silently change it.
  const problemOptions = problemTypes.includes(values.problemType)
    ? problemTypes
    : [values.problemType, ...problemTypes];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" {...trigger}>
          <ACTIONS.edit className="size-4" />
          Edit
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit repair</DialogTitle>
          <DialogDescription>
            Status changes belong in the update composer, so they always carry a note.
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} className="flex flex-col gap-3">
          {state.error ? (
            <p role="alert" className="text-xs text-destructive">
              {state.error}
            </p>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-subject">Subject</Label>
            <Input
              id="edit-subject"
              name="subject"
              required
              defaultValue={values.subject}
              maxLength={200}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-problem">Problem type</Label>
              <Select name="problemType" defaultValue={values.problemType}>
                <SelectTrigger id="edit-problem">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-64">
                  {problemOptions.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-priority">Priority</Label>
              <Select name="priority" defaultValue={values.priority}>
                <SelectTrigger id="edit-priority">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRIORITIES.map((priority) => (
                    <SelectItem key={priority} value={priority}>
                      {PRIORITY_META[priority].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-tech">Assigned to</Label>
              <Select
                name="assignedToId"
                defaultValue={values.assignedToId ?? "none"}
              >
                <SelectTrigger id="edit-tech">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-64">
                  <SelectItem value="none">Unassigned</SelectItem>
                  {techs.map((tech) => (
                    <SelectItem key={tech.value} value={tech.value}>
                      {tech.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-due">Due date</Label>
              <Input
                id="edit-due"
                name="dueDate"
                type="date"
                defaultValue={values.dueDate}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-asset">Device</Label>
            <Select name="assetId" defaultValue={values.assetId ?? "none"}>
              <SelectTrigger id="edit-asset">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-64">
                <SelectItem value="none">No device</SelectItem>
                {assets.map((asset) => (
                  <SelectItem key={asset.value} value={asset.value}>
                    {asset.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Warranty claim. The already-claimed line stays selectable even
              once its cover has lapsed, so saving an old claim cannot silently
              drop it. */}
          {warranties.length > 0 || values.warrantyInvoiceLineId ? (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-warranty">Warranty claim</Label>
              <Select
                name="warrantyInvoiceLineId"
                defaultValue={values.warrantyInvoiceLineId ?? "none"}
              >
                <SelectTrigger id="edit-warranty">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-64">
                  <SelectItem value="none">Not a warranty job</SelectItem>
                  {values.warrantyInvoiceLineId &&
                  !warranties.some(
                    (w) => w.value === values.warrantyInvoiceLineId,
                  ) ? (
                    <SelectItem value={values.warrantyInvoiceLineId}>
                      Current claim (cover has lapsed)
                    </SelectItem>
                  ) : null}
                  {warranties.map((warranty) => (
                    <SelectItem key={warranty.value} value={warranty.value}>
                      {warranty.label} · {warranty.hint}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-notes">Diagnostic notes</Label>
            <Textarea
              id="edit-notes"
              name="diagnosticNotes"
              rows={4}
              defaultValue={values.diagnosticNotes}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={pending}>
              <ACTIONS.save />
              {pending ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------

/** OWNER-only, and behind a confirm — deleting takes the charges and time with it. */
export function DeleteTicketDialog({
  ticketId,
  ticketNumber,
  labelled = false,
}: {
  ticketId: string;
  ticketNumber: number;
  /** A full-width "Delete repair" row for a menu, instead of the bare bin icon. */
  labelled?: boolean;
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        {labelled ? (
          <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">
            <ACTIONS.delete className="size-4" />
            Delete repair
          </Button>
        ) : (
          /* size-8, not the 36px `icon` default: it sits in a header row of
             `sm` buttons and a 4px height difference reads as a mistake. */
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label="Delete repair"
          >
            <ACTIONS.delete className="size-4 text-faint-foreground" />
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete repair #{ticketNumber}?</DialogTitle>
          <DialogDescription>
            This permanently removes the repair along with its notes, charges and
            logged time. Invoices already created from it are kept.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <form action={deleteTicketAction.bind(null, ticketId)}>
            <SubmitButton variant="destructive" size="sm" pendingLabel="Deleting…">
              <ACTIONS.delete />
              Delete repair
            </SubmitButton>
          </form>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------

/**
 * Ticket → invoice, behind a confirm.
 *
 * The confirm exists for one reason: the time checkbox. Billing the clock is a
 * decision (some of that hour was the tech learning the board, some of it was
 * the customer talking), and it is a decision that has to be made BEFORE the
 * invoice exists, because after that the entries are stamped and read-only.
 *
 * On success the action redirects to the new invoice, so the only thing to
 * surface here is the "nothing to invoice" case.
 *
 * Two ways out: "Create & take payment" (the primary: the customer is at the
 * counter, so the invoice opens with the payment already up) and "Create
 * invoice" (just make it). Logged time starts UNticked when the repair already
 * carries a flat labour charge, so the bench hour is never billed on top of the
 * price the customer was quoted.
 */
export function MakeInvoiceButton({
  ticketId,
  chargeCount,
  unbilledTimeCount,
  unbilledTimeLabel,
  unbilledTimeValue,
  hasFlatLabour = false,
  trigger,
  label,
  triggerNode,
  hideWhenPosOff = false,
}: {
  ticketId: string;
  chargeCount: number;
  /** Stopped, billable, not-yet-billed entries. */
  unbilledTimeCount: number;
  /** Those entries as h:mm, already rounded to the shop's increment. */
  unbilledTimeLabel: string;
  /** …and what they are worth, formatted. */
  unbilledTimeValue: string;
  /** A labour charge is already on the repair: logged time starts unticked. */
  hasFlatLabour?: boolean;
  trigger?: TriggerLook;
  /** The words on the opening button, when "Make Invoice (3)" is not the right ones for where it sits. */
  label?: string;
  /**
   * A whole opening button of the caller's own (the repair screen's picture tile).
   * It replaces the default button; the dialog it opens is the same.
   */
  triggerNode?: React.ReactNode;
  /** Hide this secondary entry when counter POS is switched off (the big button already shows Make invoice). */
  hideWhenPosOff?: boolean;
}) {
  const shopProfile = useShopProfile();
  const [open, setOpen] = React.useState(false);
  const [includeTime, setIncludeTime] = React.useState(!hasFlatLabour);

  const [, formAction, pending] = useActionState(
    async (_previous: ActionState, formData: FormData): Promise<ActionState> => {
      const result = await makeInvoiceAction(ticketId, {
        includeTime,
        takePayment: formData.get("next") === "pay",
      });
      if (result.error) toast.error(result.error);
      return result;
    },
    EMPTY_STATE,
  );

  if (hideWhenPosOff && shopProfile?.profile.enabledModules.counter_pos === false) {
    return null;
  }

  const nothingToBill = chargeCount === 0 && unbilledTimeCount === 0;
  const billable = chargeCount + (includeTime ? unbilledTimeCount : 0);

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <DialogTrigger asChild>
        {triggerNode ?? (
          <Button type="button" size="sm" disabled={nothingToBill} {...trigger}>
            <ICONS.invoice className="size-4" />
            {label ??
              (nothingToBill ? "Make invoice" : `Make invoice (${chargeCount + unbilledTimeCount})`)}
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Create an invoice</DialogTitle>
          <DialogDescription>
            Everything picked here is stamped onto the new invoice and becomes
            read-only on the repair.
          </DialogDescription>
        </DialogHeader>

        <ul className="flex flex-col gap-2 text-sm">
          <li className="flex items-baseline justify-between gap-3">
            <span className="text-muted-foreground">Un-invoiced charges</span>
            <span className="font-semibold tabular-nums text-foreground">
              {chargeCount}
            </span>
          </li>
        </ul>

        {unbilledTimeCount > 0 ? (
          <label className="flex items-start gap-2.5 rounded-md border border-border bg-surface-hover/60 p-3.5">
            <Checkbox
              className="mt-0.5"
              checked={includeTime}
              onCheckedChange={(next) => setIncludeTime(next === true)}
              aria-label="Bill the logged time"
            />
            <span className="flex flex-col gap-0.5">
              <span className="text-[14px] font-semibold text-foreground">
                Bill {unbilledTimeCount} time{" "}
                {unbilledTimeCount === 1 ? "entry" : "entries"}
              </span>
              <span className="text-label text-muted-foreground">
                {unbilledTimeLabel} of labour · {unbilledTimeValue}
              </span>
              {hasFlatLabour ? (
                <span className="text-label font-medium text-status-in-progress-fg">
                  There is already a labour charge on this repair. Tick this only to bill the time as well.
                </span>
              ) : null}
              {!includeTime ? (
                <span className="text-label text-muted-foreground">Left unticked, the time stays on the repair as not billed.</span>
              ) : null}
            </span>
          </label>
        ) : (
          <p className="text-label text-muted-foreground">
            No unbilled time on this repair.
          </p>
        )}

        {/* One form, two submit buttons: `next` says where to land afterwards. */}
        <form action={formAction}>
          <DialogFooter className="flex-col-reverse items-stretch gap-2 sm:flex-row sm:items-center">
            <Button
              type="button"
              variant="ghost"
              className="h-12 text-base"
              disabled={pending}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" name="next" value="invoice" variant="outline" className="h-12 text-base" disabled={pending || billable === 0}>
              <ICONS.invoice />
              Create invoice
            </Button>
            {/* The dialog opens on its primary, not on Cancel: Enter at the counter should bill, not back out. */}
            <Button type="submit" name="next" value="pay" className="h-12 text-base" disabled={pending || billable === 0} autoFocus>
              <ACTIONS.pay />
              {pending ? "Creating…" : "Create & take payment"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
