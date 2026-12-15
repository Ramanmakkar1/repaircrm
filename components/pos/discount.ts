/**
 * A discount on the sale at the till: a percentage or a fixed amount off the
 * whole bill (owner decision, 2026-12-14).
 *
 * STORED AS LINES. The discount is written onto the invoice as one or two
 * negative lines ("Discount 10%"), the same way the bill builder already
 * takes a minus for a discount. Every total in the app (invoice, receipt,
 * print, portal, API, reports) is worked out from lines, so they all agree
 * with no new column and no new rule.
 *
 * TAX AFTER THE DISCOUNT. The discount is shared between the taxed and the
 * untaxed part of the bill in proportion, so the taxed line comes off the
 * taxable subtotal and tax (rounded once, lib/money.ts `calcTotals`) is
 * charged on what the customer actually pays.
 *
 * PURE: the register (a Client Component) shows the same lines the server
 * writes. The server works it out again from its own prices.
 */

import { formatCents } from "@/lib/money";

export type SaleDiscount = { kind: "percent"; bps: number } | { kind: "amount"; cents: number };

export type DiscountLine = {
  description: string;
  quantity: 1;
  /** Negative: it comes off. */
  unitPriceCents: number;
  taxable: boolean;
};

export type DiscountResult = { ok: true; cents: number; lines: DiscountLine[] } | { ok: false; error: string };

/** 100% is 10,000 basis points. */
export const FULL_BPS = 10_000;

/** "10% off", "$5.00 off". */
export function discountLabel(discount: SaleDiscount): string {
  if (discount.kind === "percent") return `${trimPercent(discount.bps)}% off`;
  return `${formatCents(discount.cents)} off`;
}

/** "10", "12.5": a percentage from basis points, without trailing zeros. */
export function trimPercent(bps: number): string {
  return String(Math.round(bps) / 100);
}

/**
 * The discount lines for these lines. `maxBps` is the owner's ceiling
 * (Settings, Payments: "Biggest discount at the till"), null for none.
 */
export function saleDiscount(
  lines: readonly { quantity: number; unitPriceCents: number; taxable: boolean }[],
  discount: SaleDiscount | null,
  maxBps: number | null = null,
): DiscountResult {
  if (!discount) return { ok: true, cents: 0, lines: [] };

  let taxed = 0;
  let untaxed = 0;
  for (const line of lines) {
    const cents = Math.round(line.quantity) * Math.round(line.unitPriceCents);
    if (cents <= 0) continue;
    if (line.taxable) taxed += cents;
    else untaxed += cents;
  }
  const subtotal = taxed + untaxed;
  if (subtotal <= 0) return { ok: false, error: "Add something to the bill before taking money off." };

  let cents: number;
  let word: string;
  if (discount.kind === "percent") {
    const bps = Math.round(discount.bps);
    if (!(bps > 0) || bps > FULL_BPS) return { ok: false, error: "A discount is between 0% and 100%." };
    cents = Math.round((subtotal * bps) / FULL_BPS);
    word = `Discount ${trimPercent(bps)}%`;
  } else {
    cents = Math.round(discount.cents);
    if (!(cents > 0)) return { ok: false, error: "Enter how much to take off." };
    if (cents > subtotal) return { ok: false, error: `That is more than the ${formatCents(subtotal)} on the bill.` };
    word = "Discount";
  }
  if (cents <= 0) return { ok: true, cents: 0, lines: [] };

  // Floor so a tiny cart cannot round its way past the owner's ceiling.
  if (maxBps === 0) return { ok: false, error: "Discounts at the till are turned off for this shop." };
  if (maxBps !== null && cents > Math.floor((subtotal * maxBps) / FULL_BPS)) {
    return { ok: false, error: `The most this shop allows off a sale is ${trimPercent(maxBps)}%.` };
  }

  // Shared in proportion; the taxed share is rounded and the rest is untaxed,
  // so the two always add up to the discount exactly.
  const taxedShare = untaxed === 0 ? cents : taxed === 0 ? 0 : Math.round((cents * taxed) / subtotal);
  const untaxedShare = cents - taxedShare;
  const both = taxedShare > 0 && untaxedShare > 0;
  const out: DiscountLine[] = [];
  if (taxedShare > 0) out.push({ description: both ? `${word} (taxed items)` : word, quantity: 1, unitPriceCents: -taxedShare, taxable: true });
  if (untaxedShare > 0) out.push({ description: both ? `${word} (untaxed items)` : word, quantity: 1, unitPriceCents: -untaxedShare, taxable: false });
  return { ok: true, cents, lines: out };
}

/** The owner's ceiling, stored in `Shop.settings.maxDiscountBps`; null when there is none. */
export function readMaxDiscountBps(settings: unknown): number | null {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) return null;
  const raw = (settings as Record<string, unknown>).maxDiscountBps;
  return typeof raw === "number" && Number.isFinite(raw) && raw >= 0 && raw < FULL_BPS ? Math.round(raw) : null;
}
