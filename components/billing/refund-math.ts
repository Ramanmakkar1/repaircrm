/**
 * REFUND-AWARE INVOICE MATH.
 *
 * ---------------------------------------------------------------------------
 * WHY THIS IS NOT IN lib/money.ts
 * ---------------------------------------------------------------------------
 * `invoiceTotals()` in lib/money.ts knows about lines, tax and payments, and
 * nothing else. It is shared by estimates, recurring invoices, the portal, the
 * public API and the print sheets, so widening its signature to carry refunds
 * would force a fourth argument on every one of those callers for a concept
 * most of them have no opinion about. Refunds are a billing-module concern, so
 * the refund-aware layer lives here, in the billing module, and *wraps* the
 * shared primitive rather than replacing it.
 *
 * Everything that needs refund-aware numbers imports from this file:
 *   · app/(app)/invoices/[id]/page.tsx   — the balance card + refunds table
 *   · app/(app)/invoices/actions.ts      — refundInvoiceAction's validation
 *                                          and the status it recomputes
 *
 * ---------------------------------------------------------------------------
 * THE MATH
 * ---------------------------------------------------------------------------
 *   paid        = Σ payments                     (append-only; never edited)
 *   refunded    = Σ refunds                      (append-only; never edited)
 *   netPaid     = paid − refunded                (what the shop actually kept)
 *   balance     = total − paid, plus any refund of an OVERPAYMENT
 *                 (what the customer still owes); 0 once every payment has
 *                 gone back
 *   refundable  = paid − refunded                (never more than came in)
 *
 * A REFUND CLOSES, IT DOES NOT RE-OPEN (owner decision, 2026-12-14; QA HE-21).
 * Money handed back is the shop agreeing the customer no longer pays it: a
 * returned part, a goodwill credit, the whole job called off. So a refund
 * never turns into a debt. A paid invoice with $25 handed back stays Paid and
 * shows "Refunded $25"; one where every payment went back shows as Refunded
 * and owes nothing. Only a refund of an overpayment (they paid $120 on $100
 * and got $20 change) is just change: it settles the extra, nothing more.
 *
 * `netPaid` and `refundable` are the same subtraction seen from two directions,
 * and both are named because the call sites mean different things by it.
 *
 * A Payment row is NEVER deleted or amended to represent a refund. The money
 * came in, then some went back out; both facts stay on the record, which is
 * what makes a till reconcilable and a chargeback arguable.
 */

import { calcTotals, sumPayments, type LineLike, type Totals } from "@/lib/money";

export type RefundLike = {
  amountCents: number;
  /**
   * "completed" | "pending" | "failed". Optional: rows recorded by hand carry
   * "completed" by default and callers that never had a Stripe refund can omit
   * it entirely.
   */
  status?: string | null;
};

/**
 * Sum of refund amounts, in cents. Mirrors `sumPayments`.
 *
 * FAILED REFUNDS DO NOT COUNT. A Stripe refund that the API rejected is money
 * that never left — the row survives as an audit trail of the attempt, but
 * counting it would tell the customer they had been paid back when they had
 * not. A PENDING refund does count: the shop has instructed Stripe to send it,
 * and reporting a balance that is about to be wrong in the customer's favour
 * is the safer of the two errors.
 */
export function sumRefunds(refunds: readonly RefundLike[]): number {
  return refunds.reduce(
    (sum, r) => (r.status === "failed" ? sum : sum + (Math.round(r.amountCents) || 0)),
    0,
  );
}

/**
 * How much of this invoice can still be handed back.
 *
 * Clamped at zero so an over-refunded invoice (only reachable by a direct
 * database edit) reports "nothing left" rather than a negative ceiling that
 * would read as a credit.
 */
export function refundableCents(
  payments: readonly { amountCents: number }[],
  refunds: readonly RefundLike[],
): number {
  return Math.max(0, sumPayments(payments) - sumRefunds(refunds));
}

export type RefundAwareTotals = Totals & {
  paidCents: number;
  refundedCents: number;
  /** paid − refunded: the money the shop is actually still holding. */
  netPaidCents: number;
  /**
   * What the customer still owes (see THE MATH above): a refund never adds
   * to it. Negative means the customer overpaid.
   */
  balanceCents: number;
  /** What a further refund is capped at. */
  refundableCents: number;
  /**
   * "full" when every payment has gone back, "part" when some has, null when
   * nothing has. A fully refunded invoice reads "Refunded" and owes nothing.
   */
  refundState: "full" | "part" | null;
};

export function refundAwareTotals(
  lines: readonly LineLike[],
  taxRateBps: number,
  payments: readonly { amountCents: number }[] = [],
  refunds: readonly RefundLike[] = [],
): RefundAwareTotals {
  const totals = calcTotals(lines, taxRateBps);
  const paidCents = sumPayments(payments);
  const refundedCents = sumRefunds(refunds);
  const netPaidCents = paidCents - refundedCents;
  const refundState = refundedCents <= 0 ? null : paidCents > 0 && refundedCents >= paidCents ? "full" : "part";
  // A refund first hands back anything paid over the total (that is change),
  // and only the rest is taken off the sale. Neither re-opens the debt.
  const overpaidCents = Math.max(0, paidCents - totals.totalCents);
  const changeBackCents = Math.min(Math.max(0, refundedCents), overpaidCents);
  const balanceCents = refundState === "full" ? 0 : totals.totalCents - paidCents + changeBackCents;

  return {
    ...totals,
    paidCents,
    refundedCents,
    netPaidCents,
    balanceCents,
    refundableCents: Math.max(0, netPaidCents),
    refundState,
  };
}

/**
 * The stored status an invoice should carry, given its refund-aware totals.
 * Used after a refund is recorded, fails or completes.
 *
 *   owes nothing (balance <= 0, incl. fully refunded)  → PAID
 *   owes something and something was paid              → PARTIAL
 *   nothing paid                                       → SENT
 *
 * PAID is right for a fully refunded invoice too: it is closed, nothing is
 * owed, and the badge reads "Refunded" (`invoiceDisplayStatus`). VOID is left
 * alone by the callers; a draft has no payments to refund.
 */
export function statusAfterRefund(totals: Pick<RefundAwareTotals, "balanceCents" | "paidCents">): "SENT" | "PARTIAL" | "PAID" {
  if (totals.balanceCents <= 0) return "PAID";
  if (totals.paidCents > 0) return "PARTIAL";
  return "SENT";
}

/**
 * The status to SHOW for an invoice, from its money rather than only the
 * stored column. Invoices refunded before 2026-12-14 were stored as Sent or
 * Partial (a refund used to re-open the debt); this reads them the new way
 * without touching the rows. "REFUNDED" is display-only, never stored.
 */
export function invoiceDisplayStatus(
  status: string,
  totals: Pick<RefundAwareTotals, "balanceCents" | "paidCents" | "refundState">,
): string {
  if (status === "VOID" || status === "DRAFT" || !totals.refundState) return status;
  if (totals.refundState === "full") return "REFUNDED";
  return statusAfterRefund(totals);
}

/**
 * Which method tile the refund dialog opens on: the way the money came in.
 * Store credit wins (it almost always goes back as credit), then the newest
 * payment's own method, so an invoice paid in cash does not open on "Their
 * card" and get written down as a card refund the cash drawer never sees.
 */
export function refundDefaultMethod(
  payments: readonly { method: string; amountCents: number }[],
): "CARD" | "CASH" | "CHECK" | "CREDIT" | "OTHER" {
  if (payments.some((payment) => payment.method === "CREDIT")) return "CREDIT";
  const newest = [...payments].reverse().find((payment) => payment.amountCents > 0);
  switch (newest?.method) {
    case "CASH":
    case "CHECK":
    case "OTHER":
      return newest.method;
    default:
      return "CARD";
  }
}
