"use client";

import * as React from "react";
import Link from "next/link";
import { Ban, Check, HandHelping, Mail, Plus, Printer, Smartphone } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { formatCents, type Totals } from "@/lib/money";
import { emailInvoiceReceiptAction } from "@/app/(app)/invoices/actions";
import { markPickedUpAction } from "@/app/(app)/tickets/actions";
import { METHOD_LABELS, type CartLine, type TenderMethod } from "./types";

/** A finished sale, with a copy of what was on the bill so the paid screen can show it. */
export type TillSale = {
  invoiceId: string;
  number: number;
  totalCents: number;
  depositAppliedCents: number;
  changeDueCents: number;
  method: TenderMethod;
  ticketId?: string | null;
  ticketNumber?: number | null;
  lines: CartLine[];
  totals: Totals;
  /** Money that came off the sale, for the paid bill's Discount line. */
  discount?: { label: string; cents: number } | null;
  taxRateBps: number;
  customerId: string | null;
  customerLabel: string | null;
  customerEmail: string | null;
  /** What the repair was, for "Sam is collecting the iPhone 13". */
  ticketSubject?: string | null;
  tenderedCents: number | null;
  /** Cash + card: the cash part (the card took the rest). */
  cashPartCents?: number | null;
};

type ReceiptChoice = "print" | "email" | "none" | null;

/**
 * The paid screen's work area: the change in the biggest type on the screen
 * (it is what the cashier is counting out), then how the customer wants their
 * receipt. Print opens the 80mm receipt; Email sends it to the address on the
 * customer; No receipt is a choice, not a skip.
 */
export function PaidWork({
  sale,
  onReceipt,
  receipt,
  onNoReceipt,
}: {
  sale: TillSale;
  receipt: ReceiptChoice;
  onReceipt: (choice: ReceiptChoice) => void;
  /** A plain sale with nothing to hand over: "No receipt" is also "next customer". */
  onNoReceipt?: () => void;
}) {
  const [emailing, startEmail] = React.useTransition();
  const paidCents = sale.totalCents - sale.depositAppliedCents;
  const cash = sale.method === "CASH" || sale.method === "SPLIT";
  const printHref = `/print/receipts/${sale.invoiceId}?from=pos${sale.changeDueCents > 0 ? `&change=${sale.changeDueCents}` : ""}`;

  const email = () => {
    if (!sale.customerEmail) return;
    startEmail(async () => {
      const result = await emailInvoiceReceiptAction(sale.invoiceId);
      if (result.ok) {
        toast.success(`Receipt emailed to ${sale.customerEmail}.`);
        onReceipt("email");
      } else {
        toast.error(result.message);
      }
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <section
        aria-live="polite"
        className="flex min-h-[16rem] flex-1 flex-col items-center justify-center gap-1 rounded-2xl border border-border bg-surface px-6 py-8 text-center"
      >
        <span className="mb-3 flex size-16 items-center justify-center rounded-full bg-status-resolved-bg text-status-resolved-fg">
          <Check className="size-8" strokeWidth={2.5} aria-hidden />
        </span>
        {cash && sale.changeDueCents > 0 ? (
          <>
            <span className="text-[15px] font-semibold text-muted-foreground">Change due</span>
            <span className="text-[64px] font-bold leading-none tabular-nums tracking-tight text-status-resolved-fg xl:text-[88px]" data-testid="change-due">
              {formatCents(sale.changeDueCents)}
            </span>
          </>
        ) : (
          <>
            <span className="text-[15px] font-semibold text-muted-foreground">Paid by {METHOD_LABELS[sale.method].toLowerCase()}{cash ? ", no change due" : ""}</span>
            <span className="text-[56px] font-bold leading-none tabular-nums tracking-tight text-status-resolved-fg xl:text-[72px]">
              {formatCents(paidCents)}
            </span>
          </>
        )}
        <p className="mt-3 text-[15px] font-medium text-muted-foreground">
          {sale.method === "SPLIT" && sale.cashPartCents != null
            ? `Cash ${formatCents(sale.cashPartCents)} + card ${formatCents(paidCents - sale.cashPartCents)} · `
            : null}
          Paid {formatCents(paidCents)}
          {cash && sale.tenderedCents ? ` · Cash received ${formatCents(sale.tenderedCents)}` : ""}
          {" · "}
          <Link href={`/invoices/${sale.invoiceId}`} className="underline-offset-2 hover:underline">
            Invoice #{sale.number}
          </Link>
        </p>
      </section>

      <span className="text-[13px] font-semibold text-muted-foreground">Receipt</span>
      <div className="grid shrink-0 gap-3 sm:grid-cols-3">
        <ReceiptButton
          icon={Printer}
          title="Print receipt"
          hint="Receipt printer"
          on={receipt === "print"}
          href={printHref}
          onClick={() => onReceipt("print")}
        />
        <ReceiptButton
          icon={Mail}
          title={emailing ? "Sending…" : receipt === "email" ? "Emailed" : "Email receipt"}
          hint={sale.customerEmail ?? (sale.customerId ? "No email on file" : "Add a customer to email")}
          on={receipt === "email"}
          disabled={!sale.customerEmail || emailing || receipt === "email"}
          onClick={email}
        />
        <ReceiptButton
          icon={Ban}
          title="No receipt"
          hint={sale.ticketId ? "Finish without one" : "Straight to the next sale"}
          on={receipt === "none"}
          onClick={() => (sale.ticketId || !onNoReceipt ? onReceipt("none") : onNoReceipt())}
        />
      </div>
    </div>
  );
}

function ReceiptButton({
  icon: Icon,
  title,
  hint,
  on,
  disabled,
  href,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  hint: string;
  on: boolean;
  disabled?: boolean;
  href?: string;
  onClick: () => void;
}) {
  const className = cn(
    // `!`: Easy mode gives every button 48px, which squashed these beside the Print link.
    "flex !min-h-[72px] items-center gap-3.5 rounded-2xl border bg-surface px-4 py-2 text-left transition-colors",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    on ? "border-2 border-accent bg-accent-soft px-[15px]" : "border-border hover:bg-surface-hover",
    disabled && !on ? "cursor-not-allowed opacity-60" : "",
  );
  const body = (
    <>
      <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg", on ? "bg-accent text-accent-foreground" : "bg-surface-hover text-foreground")}>
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-[15px] font-semibold text-foreground">{title}</span>
        <span className="truncate text-label font-medium text-muted-foreground">{hint}</span>
      </span>
    </>
  );
  if (href && !disabled) {
    return (
      <a href={href} target="_blank" rel="noopener" onClick={onClick} className={className}>
        {body}
      </a>
    );
  }
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={className}>
      {body}
    </button>
  );
}

/** On a phone the next step is pinned above the tab bar (the bill is a scroll away under the receipt choices); from `md` it is the foot of the bill. */
const PINNED = "rf-sticky-bar md:static md:z-auto md:border-0 md:bg-transparent md:p-0 print:hidden";

/**
 * The paid bill's foot: when a repair was on it, the device goes back over the
 * counter (Hand over device closes the repair); otherwise straight to the next
 * customer.
 */
export function PaidFooter({ sale, onNewSale }: { sale: TillSale; onNewSale: () => void }) {
  const [handedOver, setHandedOver] = React.useState(false);
  const [pending, start] = React.useTransition();
  const repair = Boolean(sale.ticketId);

  const handOver = () => {
    if (!sale.ticketId) return;
    start(async () => {
      const result = await markPickedUpAction(sale.ticketId!);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      setHandedOver(true);
      toast.success(`Handed over. Repair #${sale.ticketNumber} is closed.`);
    });
  };

  if (repair && !handedOver) {
    return (
      <>
        <div className="flex items-center gap-3 rounded-xl bg-status-ready-bg px-3.5 py-3 text-status-ready-fg">
          <Smartphone className="size-6 shrink-0" aria-hidden />
          <span className="flex min-w-0 flex-col">
            <span className="text-[14.5px] font-bold leading-snug">
              {sale.customerLabel ? `${sale.customerLabel} is collecting` : "Collecting"} {sale.ticketSubject ? `“${shortSubject(sale.ticketSubject)}”` : `repair #${sale.ticketNumber}`}
            </span>
            <span className="text-label font-semibold">Hand over closes repair #{sale.ticketNumber}.</span>
          </span>
        </div>
        <div className={PINNED}>
          <Button onClick={handOver} disabled={pending} className="h-14 w-full rounded-xl text-[17px] font-bold">
            <HandHelping aria-hidden className="size-5" />
            {pending ? "Handing over…" : "Hand over device"}
          </Button>
        </div>
        <Button variant="outline" onClick={onNewSale} disabled={pending} className="h-12 w-full rounded-xl text-[14.5px] font-semibold">
          Not now, new sale
        </Button>
      </>
    );
  }

  return (
    <>
      {repair ? (
        <div className="flex items-center gap-3 rounded-xl bg-status-resolved-bg px-3.5 py-3 text-status-resolved-fg">
          <Check className="size-5 shrink-0" aria-hidden />
          <span className="text-[14.5px] font-bold">Handed over. Repair #{sale.ticketNumber} is closed.</span>
        </div>
      ) : null}
      <div className={PINNED}>
        <Button onClick={onNewSale} className="h-14 w-full rounded-xl text-[17px] font-bold" autoFocus>
          <Plus aria-hidden className="size-5" />
          New sale
        </Button>
      </div>
    </>
  );
}

/** "Sam Carter — iPhone 13 — Cracked screen" → the part a customer would say. */
function shortSubject(subject: string): string {
  return subject.length > 48 ? `${subject.slice(0, 46)}…` : subject;
}
