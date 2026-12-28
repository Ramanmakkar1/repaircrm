"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Check, HandHelping, PackageCheck, Plus, Wrench } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { formatCents } from "@/lib/money";
import { markPickedUpAction } from "@/app/(app)/tickets/actions";
import { QuoteToBill } from "@/components/tickets/quote-to-bill";
import { takePaymentHref } from "@/components/tickets/job-screen-logic";
import type { PosPickup, PosTicket } from "./types";

/**
 * The register's "Ready for pickup" tab: every repair waiting at the counter,
 * and the one thing to do with each.
 *
 *   Add to bill   — puts the repair on this sale, deposit already off; add a
 *                   case from the shelf below, then Pay, then Hand over.
 *   Take payment  — it was invoiced earlier and is still owed: pay that bill.
 *   Hand over     — already paid: give the device back.
 *   Open repair   — nothing billed yet: add the work on the repair first.
 */
export function PickupList({
  pickups,
  tickets,
  attachedTicketId,
  onAdd,
  disabled,
  children,
}: {
  pickups: PosPickup[];
  /** The billable repairs (their charges), to put one on the sale. */
  tickets: PosTicket[];
  attachedTicketId: string | null;
  onAdd: (ticket: PosTicket) => void;
  disabled: boolean;
  /** Under the cards: something from the shelf for the same sale. */
  children?: React.ReactNode;
}) {
  if (pickups.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4 md:overflow-y-auto">
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border-strong bg-surface px-6 py-10 text-center">
          <PackageCheck className="size-9 text-faint-foreground" aria-hidden />
          <p className="text-[15px] font-semibold">Nothing is waiting to be collected</p>
          <p className="max-w-md text-[14px] text-muted-foreground">
            A repair shows up here when it is marked Ready for pickup. To bill one that is still being worked on, use{" "}
            <span className="font-semibold text-foreground">From repair</span> at the top.
          </p>
          <Button asChild variant="outline" className="mt-2 h-10 rounded-lg pointer-coarse:h-12">
            <Link href="/tickets">Open Repairs</Link>
          </Button>
        </div>
        {children}
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 md:-m-1 md:overflow-y-auto md:p-1">
      {/* Measured on the till's own column, not the screen: beside the bill on a tablet two across cut the names and laid the date over the number. */}
      <div className="grid shrink-0 gap-3 @2xl/till:grid-cols-2 @5xl/till:grid-cols-3">
        {pickups.map((pickup) => (
          <PickupCard
            key={pickup.id}
            pickup={pickup}
            ticket={tickets.find((ticket) => ticket.id === pickup.id) ?? null}
            onBill={attachedTicketId === pickup.id}
            otherOnBill={attachedTicketId !== null && attachedTicketId !== pickup.id}
            onAdd={onAdd}
            disabled={disabled}
          />
        ))}
      </div>
      {children}
    </div>
  );
}

function PickupCard({
  pickup,
  ticket,
  onBill,
  otherOnBill,
  onAdd,
  disabled,
}: {
  pickup: PosPickup;
  ticket: PosTicket | null;
  onBill: boolean;
  otherOnBill: boolean;
  onAdd: (ticket: PosTicket) => void;
  disabled: boolean;
}) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const handOver = () =>
    start(async () => {
      const result = await markPickedUpAction(pickup.id);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(`Handed over. Repair #${pickup.number} is closed.`);
      router.refresh();
    });

  // Money is the loud figure; a status word ("Paid", "Not billed") is said quietly beside the label.
  const money = pickup.kind !== "paid" && pickup.kind !== "none";
  const amount =
    pickup.kind === "paid" ? "Paid" : pickup.kind === "none" ? "Not billed" : formatCents(pickup.dueCents);

  return (
    <article
      className={cn(
        "flex flex-col gap-2 rounded-xl border bg-surface p-4",
        onBill ? "border-2 border-accent p-[15px]" : "border-border",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex h-7 min-w-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-status-ready-bg px-2.5 text-caption font-extrabold text-status-ready-fg">
          <span aria-hidden className="size-1.5 rounded-full bg-status-ready" />
          {pickup.readyLabel}
        </span>
        <Link href={`/tickets/${pickup.id}`} className="text-label font-extrabold tabular-nums text-muted-foreground hover:text-foreground">
          #{pickup.number}
        </Link>
      </div>
      <h3 className="truncate text-[15px] font-semibold leading-tight">{pickup.customerLabel}</h3>
      {/* The device's photo beside what was fixed, so the right phone is handed back at a glance. */}
      <div className="flex min-w-0 items-center gap-3">
        {pickup.devicePhoto ? (
          <span aria-hidden className="rf-photo-frame relative block size-12 shrink-0 overflow-hidden rounded-lg border border-border">
            <Image src={pickup.devicePhoto} alt="" fill sizes="48px" className="object-contain p-1" />
          </span>
        ) : (
          <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-soft-foreground">
            <Wrench className="size-5" strokeWidth={1.8} />
          </span>
        )}
        <p className="line-clamp-2 min-w-0 text-[14px] font-medium leading-5 text-muted-foreground">{pickup.subject}</p>
      </div>
      {pickup.depositCents > 0 ? (
        <p className="text-label font-semibold text-status-ready-fg">Deposit paid {formatCents(pickup.depositCents)}</p>
      ) : null}
      {/* mt-auto: the amount and the action sit at the foot of every card, so they line up across a row. */}
      <div className="mt-auto flex items-baseline justify-between gap-3 border-t border-border pt-3">
        <span className="text-label font-semibold text-muted-foreground">{pickup.kind === "paid" ? "Nothing to pay" : "To pay"}</span>
        <span
          className={cn(
            "tabular-nums",
            money ? "text-[22px] font-bold tracking-tight" : "text-[14px] font-semibold text-muted-foreground",
          )}
        >
          {amount}
        </span>
      </div>

      {pickup.kind === "bill" && ticket ? (
        onBill ? (
          <div className="flex h-10 items-center justify-center gap-2 rounded-lg bg-accent-soft text-[14px] font-semibold text-accent-soft-foreground pointer-coarse:h-12">
            <Check className="size-4" aria-hidden />
            On the bill
          </div>
        ) : (
          <Button
            onClick={() => onAdd(ticket)}
            disabled={disabled || otherOnBill}
            title={otherOnBill ? "One repair per sale. Finish or remove the one on the bill first." : undefined}
            className="h-10 w-full rounded-lg text-[14px] font-semibold pointer-coarse:h-12"
          >
            <Plus aria-hidden className="size-4" />
            {otherOnBill ? "Another repair is on the bill" : "Add to bill"}
          </Button>
        )
      ) : pickup.kind === "owed" && pickup.invoiceId ? (
        <Button asChild className="h-10 w-full rounded-lg text-[14px] font-semibold pointer-coarse:h-12">
          <Link href={takePaymentHref(pickup.invoiceId)}>Take payment on its bill</Link>
        </Button>
      ) : pickup.kind === "paid" ? (
        <Button onClick={handOver} disabled={pending || disabled} className="h-10 w-full rounded-lg text-[14px] font-semibold pointer-coarse:h-12">
          <HandHelping aria-hidden className="size-4" />
          {pending ? "Handing over…" : "Hand over device"}
        </Button>
      ) : pickup.quotedCents ? (
        // Quoted at check-in but never billed: bill the quote here, then Add to bill.
        <QuoteToBill ticketId={pickup.id} quotedCents={pickup.quotedCents} description={pickup.subject} />
      ) : (
        <Button asChild variant="outline" className="h-10 w-full rounded-lg text-[14px] font-semibold pointer-coarse:h-12">
          <Link href={`/tickets/${pickup.id}`}>Open repair to add the work</Link>
        </Button>
      )}
    </article>
  );
}
