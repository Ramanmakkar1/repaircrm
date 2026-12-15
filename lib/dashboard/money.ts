/**
 * The money queries behind the dashboard and the Home strip.
 *
 * Server-only (it pulls in Prisma). Every query is filtered by the session's
 * `shopId`; the branch follows the document it belongs to, the same way
 * components/reports/query.ts does it, and the money is counted the way Reports
 * counts it (payments minus refunds), so for a shop on UTC a number here is the
 * number on /reports for the same day and branch.
 *
 * Callers must check `canSeeMoney(role)` BEFORE calling anything in this file:
 * a technician's page never runs these queries at all, rather than running them
 * and hiding the answer.
 */

import { db } from "@/lib/db";
import { customerLabel } from "@/components/customers/format";
import { primaryPhone, telHref } from "@/components/customers/customer-facts";
import { refundAwareTotals } from "@/components/billing/refund-math";
import { reportDays, type OwedInvoice, type PaymentRow, type ProductLine, type RefundRow } from "./logic";

// The rule itself lives in lib/money-access.ts (pure, so client code can ask too).
export { canSeeMoney } from "@/lib/money-access";

/**
 * Today on the shop's own wall calendar: from its local midnight to the next
 * one. A sale rung at 10pm on Saturday belongs to Saturday, which is the day the
 * owner is looking at, not to the UTC Sunday it has already become.
 *
 * Reports cuts its days at UTC midnight (components/reports/period.ts), so for a
 * shop in another zone the same date key opens a window shifted by the zone's
 * offset there. For a shop on UTC the two windows are identical.
 */
export function todayWindow(nowMs: number, zone: string): { key: string; from: number; toExclusive: number } {
  const { key, from, toExclusive } = reportDays(nowMs, zone, 1)[0];
  return { key, from, toExclusive };
}

/** Payments and refunds in [from, toExclusive): everything the takings figures are made of. */
export async function loadTakingsRows(
  shopId: string,
  locationId: string | undefined,
  from: number,
  toExclusive: number,
): Promise<{ payments: PaymentRow[]; refunds: RefundRow[] }> {
  const inRange = { gte: new Date(from), lt: new Date(toExclusive) };
  // A payment and a refund belong to a branch through their invoice.
  const viaInvoice = locationId ? { invoice: { locationId } } : {};

  const [payments, refunds] = await Promise.all([
    db.payment.findMany({
      where: { shopId, createdAt: inRange, ...viaInvoice },
      select: { amountCents: true, method: true, createdAt: true },
    }),
    db.refund.findMany({
      where: { shopId, createdAt: inRange, status: { not: "failed" }, ...viaInvoice },
      select: { amountCents: true, createdAt: true },
    }),
  ]);

  return {
    payments: payments.map((row) => ({ amountCents: row.amountCents, method: row.method, createdAt: row.createdAt.getTime() })),
    refunds: refunds.map((row) => ({ amountCents: row.amountCents, createdAt: row.createdAt.getTime() })),
  };
}

/** More unpaid invoices than this and the total is reported as "at least". */
export const OWED_INVOICE_CAP = 2000;

/**
 * Every sent or part-paid invoice, with what is needed to total its balance.
 * Voided and draft invoices are not debts, and the two statuses are the ones the
 * invoices list calls "Unpaid".
 */
export async function loadOwedInvoices(
  shopId: string,
  locationId: string | undefined,
): Promise<{ invoices: OwedInvoice[]; truncated: boolean }> {
  const rows = await db.invoice.findMany({
    where: { shopId, status: { in: ["SENT", "PARTIAL"] }, ...(locationId ? { locationId } : {}) },
    orderBy: { createdAt: "desc" },
    take: OWED_INVOICE_CAP,
    select: {
      id: true,
      number: true,
      dueDate: true,
      taxRateBps: true,
      customer: { select: { id: true, firstName: true, lastName: true, businessName: true, phone: true, mobile: true } },
      lines: { select: { quantity: true, unitPriceCents: true, taxable: true } },
      payments: { select: { amountCents: true } },
      refunds: { select: { amountCents: true, status: true } },
    },
  });

  const invoices: OwedInvoice[] = rows.map((row) => {
    const phone = primaryPhone(row.customer).value;
    return {
      id: row.id,
      number: row.number,
      customerId: row.customer.id,
      customerName: customerLabel(row.customer),
      callHref: phone ? telHref(phone) : null,
      dueAt: row.dueDate ? row.dueDate.getTime() : null,
      taxRateBps: row.taxRateBps,
      lines: row.lines,
      payments: row.payments,
      refunds: row.refunds,
    };
  });
  return { invoices, truncated: rows.length >= OWED_INVOICE_CAP };
}

/**
 * Sent or part-paid invoices that a refund has CLOSED: every payment handed
 * back, or nothing left to pay. Before 2026-12-14 a refund walked the stored
 * status back to Sent/Partial ("owing again"); a refund now closes instead
 * (components/billing/refund-math.ts), and those older rows are read the new
 * way without being rewritten. The Unpaid list leaves these ids out.
 */
export async function closedByRefundIds(shopId: string, locationId: string | undefined): Promise<string[]> {
  const rows = await db.invoice.findMany({
    where: {
      shopId,
      status: { in: ["SENT", "PARTIAL"] },
      refunds: { some: { status: { not: "failed" } } },
      ...(locationId ? { locationId } : {}),
    },
    take: OWED_INVOICE_CAP,
    select: {
      id: true,
      taxRateBps: true,
      lines: { select: { quantity: true, unitPriceCents: true, taxable: true } },
      payments: { select: { amountCents: true } },
      refunds: { select: { amountCents: true, status: true } },
    },
  });
  return rows
    .filter((row) => refundAwareTotals(row.lines, row.taxRateBps, row.payments, row.refunds).balanceCents <= 0)
    .map((row) => row.id);
}

/** Product lines on invoices raised in [from, toExclusive), void invoices excluded: Reports' "Top products" input. */
export async function loadProductLines(
  shopId: string,
  locationId: string | undefined,
  from: number,
  toExclusive: number,
): Promise<ProductLine[]> {
  const lines = await db.invoiceLine.findMany({
    where: {
      productId: { not: null },
      invoice: { shopId, createdAt: { gte: new Date(from), lt: new Date(toExclusive) }, status: { not: "VOID" }, locationId },
    },
    take: 5000,
    select: { productId: true, quantity: true, unitPriceCents: true, product: { select: { name: true } } },
  });
  return lines.map((line) => ({
    productId: line.productId,
    name: line.product?.name ?? "Unnamed product",
    quantity: line.quantity,
    unitPriceCents: line.unitPriceCents,
  }));
}
