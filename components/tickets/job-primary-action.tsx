"use client";

import * as React from "react";
import Link from "next/link";
import { BellRing, Play } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { ACTIONS, ICONS } from "@/components/ui/icons";
import { useShopProfile } from "@/components/shop-profile/shop-profile-provider";
import { useJobActions } from "./job-actions";
import {
  jobActionCopy,
  jobActions,
  jobMoney,
  jobTabHref,
  takePaymentHref,
  type JobActionKind,
  type JobInvoice,
  type JobMoney,
  type ReadyReach,
} from "./job-screen-logic";
import { MakeInvoiceButton } from "./ticket-actions";

type InvoiceProps = React.ComponentProps<typeof MakeInvoiceButton>;

// The screen's one finishing action is 48px at most; the quieter one and the inline pair are the 40px control size.
// A touch screen's Easy workspace lifts every button to its 48px floor (globals.css).
const BIG = "h-12 w-full px-5 text-[15px] [&_svg]:size-[18px]";
const NEXT = "h-10 w-full px-4 text-[14px] [&_svg]:size-4";
const INLINE = "h-10 px-4 text-[14px] [&_svg]:size-4";

/**
 * The one big button of the repair screen, chosen by where the repair is, and at
 * most one quieter button beside it.
 *
 *   New .................. Start repair
 *   In Progress .......... Mark ready for pickup (tells the customer, or says to call)
 *   Waiting ... .......... Resume repair
 *   Ready for Pickup ..... Take payment $X / Make invoice / Add a charge, with Hand over anyway;
 *                          Hand over once it is paid
 *   Resolved ............. View invoice, then Reopen
 *
 * `jobActions` is the table, and it is the SAME table for both views: Easy
 * renders this twice (in the side column from `lg`, pinned above the tab bar on
 * a phone, each copy hiding itself with CSS) and Full renders it once, inline in
 * the header.
 */
export function JobPrimaryAction({
  pickedUp,
  unbilled,
  timeOnly = false,
  customerName,
  invoice,
  invoiceProps,
  inProgress,
  placement,
  money = null,
  seesMoney = true,
  warranty = false,
  reach,
  counterPos,
}: {
  /** `pickedUpAt` is stamped: the device has gone home. */
  pickedUp: boolean;
  /** Charges or billable time are still waiting to go on an invoice. */
  unbilled: boolean;
  /** Only logged time is left to bill, which the till cannot do. */
  timeOnly?: boolean;
  customerName: string;
  invoice: JobInvoice | null;
  invoiceProps: Omit<InvoiceProps, "trigger" | "label" | "triggerNode">;
  /** The state Start / Resume / Reopen move to; null when the shop's pipeline has no step to move to. */
  inProgress: string | null;
  /** "inline": the Full view's header, both buttons in a row and no hint. */
  placement: "side" | "pinned" | "inline";
  /** The repair's balance (`pickupMoney`), for "Take payment $X". */
  money?: JobMoney | null;
  /** False for a technician: no money button (lib/money-access.ts). */
  seesMoney?: boolean;
  warranty?: boolean;
  /** How "it is ready" would reach the customer. */
  reach?: ReadyReach;
  /** Override for whether the counter POS module is on; defaults to the browser's shop profile. */
  counterPos?: boolean;
}) {
  // From the status being shown, not the server's: a press moves the buttons the moment it is made.
  const { status } = useJobActions();
  const shopProfile = useShopProfile();
  const counterPosEnabled = counterPos ?? (shopProfile ? shopProfile.profile.enabledModules.counter_pos !== false : true);
  const actions = jobActions({ status, pickedUp, unbilled, timeOnly, invoice, money, seesMoney, warranty, counterPos: counterPosEnabled });
  if (!actions.primary) return null;

  const dueCents = jobMoney({ money, invoice }).dueCents;
  const context = { customerName, invoiceNumber: invoice?.number ?? null, inProgress: inProgress ?? undefined, dueCents, reach };
  const primary = jobActionCopy(actions.primary, context);
  const buttonProps = { invoice, invoiceProps, inProgress, dueCents };

  if (placement === "inline") {
    return (
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <ActionButton kind={actions.primary} primary compact {...buttonProps} />
        {actions.secondary ? <ActionButton kind={actions.secondary} compact {...buttonProps} /> : null}
      </div>
    );
  }

  // Pinned: only the big button, fixed just above the phone's tab bar (64px tall, plus the home-bar inset).
  // The shell keeps 7rem free at the bottom of the page, which is room enough for it.
  if (placement === "pinned") {
    return (
      <div className="rf-sticky-bar sm:hidden print:hidden">
        {primary.hint ? <p className="mb-1.5 text-center text-[13px] leading-snug text-muted-foreground">{primary.hint}</p> : null}
        <ActionButton kind={actions.primary} primary {...buttonProps} />
      </div>
    );
  }

  // In the page: from `sm` both buttons and the line saying what pressing it does; on a phone only the quieter one
  // (the big one is pinned), and nothing at all when there is no quieter one.
  return (
    <div className={cn("flex flex-col gap-2 print:hidden", !actions.secondary && "max-sm:hidden")}>
      <div className="flex flex-col gap-2 max-sm:hidden">
        <ActionButton kind={actions.primary} primary {...buttonProps} />
        {primary.hint ? <p className="px-1 text-center text-label text-muted-foreground">{primary.hint}</p> : null}
      </div>
      {actions.secondary ? <ActionButton kind={actions.secondary} {...buttonProps} /> : null}
    </div>
  );
}

function ActionButton({
  kind,
  primary = false,
  compact = false,
  invoice,
  invoiceProps,
  inProgress,
  dueCents,
}: {
  kind: JobActionKind;
  primary?: boolean;
  /** The Full header's size: 40px tall, as wide as its words. */
  compact?: boolean;
  invoice: JobInvoice | null;
  invoiceProps: Omit<InvoiceProps, "trigger" | "label" | "triggerNode">;
  inProgress: string | null;
  dueCents: number;
}) {
  const { ticketId, busy, changeStatus, openStatus, openReady, openHandover } = useJobActions();
  const size = compact ? INLINE : primary ? BIG : NEXT;
  const variant = primary ? "default" : "outline";
  // Marks the screen's one big button, so the repair side panel can put focus on it when it opens.
  const mark = primary ? { "data-primary-action": "" } : {};
  const copy = jobActionCopy(kind, { invoiceNumber: invoice?.number ?? null, inProgress: inProgress ?? undefined, dueCents });

  switch (kind) {
    case "start":
    case "resume":
      return (
        <Button {...mark} type="button" variant={variant} className={size} disabled={busy || !inProgress} onClick={() => inProgress && changeStatus(inProgress)}>
          <Play aria-hidden />
          {copy.label}
        </Button>
      );
    case "ready":
      return (
        <Button {...mark} type="button" variant={variant} className={size} disabled={busy} onClick={openReady}>
          <BellRing aria-hidden />
          {copy.label}
        </Button>
      );
    case "charge":
      // The charges live on the Money tab (Easy); in Full they are on the page, under #charges.
      return (
        <Button {...mark} asChild variant={variant} className={size}>
          <Link href={`${jobTabHref(ticketId, "money")}&charge=1#charges`}>
            <ACTIONS.add aria-hidden />
            {copy.label}
          </Link>
        </Button>
      );
    case "handover":
    case "handover-anyway":
      return (
        <Button {...mark} type="button" variant={variant} className={size} disabled={busy} onClick={openHandover}>
          <ACTIONS.receive aria-hidden />
          {copy.label}
        </Button>
      );
    case "payment":
    case "view-invoice":
      return invoice ? (
        <Button {...mark} asChild variant={variant} className={size}>
          {/* Take payment opens the invoice with the payment window already open: one step. */}
          <Link href={kind === "payment" ? takePaymentHref(invoice.id) : `/invoices/${invoice.id}`}>
            {kind === "payment" ? <ACTIONS.pay aria-hidden /> : <ICONS.invoice aria-hidden />}
            {copy.label}
          </Link>
        </Button>
      ) : null;
    case "till":
      return (
        <Button {...mark} asChild variant={variant} className={size}>
          <Link href={`/pos?ticket=${encodeURIComponent(ticketId)}`}>
            <ACTIONS.pay aria-hidden />
            {copy.label}
          </Link>
        </Button>
      );
    case "invoice":
      return (
        <MakeInvoiceButton
          {...invoiceProps}
          label={copy.label}
          trigger={{ variant, size: "lg", className: size }}
        />
      );
    case "reopen":
      return (
        <Button {...mark} type="button" variant={variant} className={size} disabled={busy || !inProgress} onClick={() => inProgress && openStatus(inProgress)}>
          <ACTIONS.refresh aria-hidden />
          {copy.label}
        </Button>
      );
  }
}
