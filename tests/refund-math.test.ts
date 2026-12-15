import { describe, expect, it } from "vitest";

import {
  refundAwareTotals,
  refundableCents,
  invoiceDisplayStatus,
  statusAfterRefund,
  sumRefunds,
  type RefundLike,
} from "@/components/billing/refund-math";
import { invoiceTotals } from "@/lib/money";

/**
 * components/billing/refund-math.ts — the refund-aware layer that wraps
 * `calcTotals`.
 *
 * The one rule the shop's money depends on: a refund can never exceed what
 * actually came in. Not the invoice total, not what is owed — what was
 * COLLECTED, less what has already gone back out.
 */

const lines = [{ quantity: 1, unitPriceCents: 10_000, taxable: true }];
const RATE = 1000; // 10% -> a $110.00 invoice.
const TOTAL = 11_000;

const completed = (amountCents: number): RefundLike => ({
  amountCents,
  status: "completed",
});

describe("sumRefunds", () => {
  it("adds completed refunds", () => {
    expect(sumRefunds([completed(1_000), completed(500)])).toBe(1_500);
  });

  it("counts a PENDING refund — the shop has already told Stripe to send it", () => {
    expect(sumRefunds([{ amountCents: 2_500, status: "pending" }])).toBe(2_500);
  });

  it("does NOT count a FAILED refund — that money never left", () => {
    expect(
      sumRefunds([completed(1_000), { amountCents: 9_999, status: "failed" }]),
    ).toBe(1_000);
  });

  it("counts a row with no status, which is how a hand-recorded refund arrives", () => {
    expect(sumRefunds([{ amountCents: 700 }])).toBe(700);
    expect(sumRefunds([{ amountCents: 700, status: null }])).toBe(700);
  });

  it("is empty-safe", () => {
    expect(sumRefunds([])).toBe(0);
  });
});

describe("refundableCents", () => {
  it("is what came in, less what has gone back out", () => {
    expect(
      refundableCents([{ amountCents: 11_000 }], [completed(4_000)]),
    ).toBe(7_000);
  });

  it("NEVER exceeds what was actually paid, even on an unpaid invoice", () => {
    expect(refundableCents([], [])).toBe(0);
    expect(refundableCents([{ amountCents: 2_500 }], [])).toBe(2_500);
  });

  it("falls to zero once everything collected has been handed back", () => {
    expect(
      refundableCents([{ amountCents: 11_000 }], [completed(11_000)]),
    ).toBe(0);
  });

  it("clamps at zero rather than reporting a negative ceiling", () => {
    // Only reachable by a direct database edit, but a negative ceiling would
    // read on screen as a credit the shop owes.
    expect(
      refundableCents([{ amountCents: 1_000 }], [completed(5_000)]),
    ).toBe(0);
  });

  it("re-opens the ceiling when a refund is marked failed", () => {
    const payments = [{ amountCents: 11_000 }];
    expect(refundableCents(payments, [{ amountCents: 11_000, status: "pending" }]))
      .toBe(0);
    expect(refundableCents(payments, [{ amountCents: 11_000, status: "failed" }]))
      .toBe(11_000);
  });
});

describe("refundAwareTotals", () => {
  it("agrees with invoiceTotals when nothing has been refunded", () => {
    const plain = invoiceTotals(lines, RATE, [{ amountCents: 4_000 }]);
    const aware = refundAwareTotals(lines, RATE, [{ amountCents: 4_000 }], []);

    expect(aware.subtotalCents).toBe(plain.subtotalCents);
    expect(aware.taxCents).toBe(plain.taxCents);
    expect(aware.totalCents).toBe(plain.totalCents);
    expect(aware.balanceCents).toBe(plain.balanceCents);
    expect(aware.refundedCents).toBe(0);
    expect(aware.netPaidCents).toBe(aware.paidCents);
  });

  it("never puts a refund back on the customer: a paid invoice stays paid (owner decision, QA HE-21)", () => {
    const aware = refundAwareTotals(
      lines,
      RATE,
      [{ amountCents: TOTAL }],
      [completed(3_000)],
    );

    expect(aware.totalCents).toBe(TOTAL);
    expect(aware.paidCents).toBe(TOTAL);
    expect(aware.refundedCents).toBe(3_000);
    expect(aware.netPaidCents).toBe(8_000);
    expect(aware.balanceCents).toBe(0);
    expect(aware.refundableCents).toBe(8_000);
    expect(aware.refundState).toBe("part");
  });

  it("never lets a partial refund raise the ceiling above what came in", () => {
    const aware = refundAwareTotals(
      lines,
      RATE,
      [{ amountCents: 5_000 }],
      [completed(2_000)],
    );

    expect(aware.refundableCents).toBe(3_000);
    expect(aware.refundableCents).toBeLessThanOrEqual(aware.paidCents);
  });

  it("keeps the ceiling at zero when the invoice was never paid", () => {
    const aware = refundAwareTotals(lines, RATE, [], []);
    expect(aware.refundableCents).toBe(0);
    expect(aware.balanceCents).toBe(TOTAL);
  });

  it("holds the ceiling invariant across a fuzz of payment/refund histories", () => {
    for (let paid = 0; paid <= 20_000; paid += 137) {
      for (let refunded = 0; refunded <= 20_000; refunded += 911) {
        const aware = refundAwareTotals(
          lines,
          RATE,
          [{ amountCents: paid }],
          [completed(refunded)],
        );
        expect(aware.refundableCents).toBeGreaterThanOrEqual(0);
        expect(aware.refundableCents).toBeLessThanOrEqual(aware.paidCents);
        // A refund closes: the balance is never more than total - paid,
        // and nothing at all once every payment has gone back.
        if (aware.refundState === "full") expect(aware.balanceCents).toBe(0);
        else expect(aware.balanceCents).toBeLessThanOrEqual(Math.max(0, aware.totalCents - aware.paidCents));
      }
    }
  });

  it("defaults both payments and refunds to empty", () => {
    expect(refundAwareTotals(lines, RATE)).toEqual(
      refundAwareTotals(lines, RATE, [], []),
    );
  });

  it("uses the DOCUMENT's snapshotted rate, not a live one", () => {
    // Same lines, two different stored rates — the wrapper never re-resolves.
    expect(refundAwareTotals(lines, 500).totalCents).toBe(10_500);
    expect(refundAwareTotals(lines, 1200).totalCents).toBe(11_200);
  });
});

describe("statusAfterRefund / invoiceDisplayStatus", () => {
  const paidThenRefunded = (refunded: number, paid = TOTAL) =>
    refundAwareTotals(lines, RATE, paid ? [{ amountCents: paid }] : [], refunded ? [completed(refunded)] : []);

  it("keeps a paid invoice PAID when part of it is handed back, and shows it as Paid", () => {
    const totals = paidThenRefunded(1_000);
    expect(statusAfterRefund(totals)).toBe("PAID");
    expect(invoiceDisplayStatus("PAID", totals)).toBe("PAID");
    // An older row stored as Partial by the old rule reads the new way.
    expect(invoiceDisplayStatus("PARTIAL", totals)).toBe("PAID");
  });

  it("closes a fully refunded invoice: nothing owed, shown as Refunded", () => {
    const totals = paidThenRefunded(TOTAL);
    expect(totals.balanceCents).toBe(0);
    expect(totals.refundState).toBe("full");
    expect(statusAfterRefund(totals)).toBe("PAID");
    expect(invoiceDisplayStatus("PAID", totals)).toBe("REFUNDED");
    expect(invoiceDisplayStatus("SENT", totals)).toBe("REFUNDED");
  });

  it("treats a deposit handed back in full as the job called off: Refunded, nothing owed", () => {
    const totals = paidThenRefunded(4_000, 4_000);
    expect(totals.balanceCents).toBe(0);
    expect(invoiceDisplayStatus("PARTIAL", totals)).toBe("REFUNDED");
  });

  it("keeps the rest owing on a part-paid invoice with part of the payment handed back", () => {
    const totals = paidThenRefunded(1_000, 4_000);
    expect(totals.balanceCents).toBe(TOTAL - 4_000);
    expect(statusAfterRefund(totals)).toBe("PARTIAL");
    expect(invoiceDisplayStatus("PARTIAL", totals)).toBe("PARTIAL");
  });

  it("treats a refund of an overpayment as change, not a sale reduction", () => {
    const totals = paidThenRefunded(2_000, TOTAL + 2_000);
    expect(totals.balanceCents).toBe(0);
    expect(totals.refundState).toBe("part");
    expect(statusAfterRefund(totals)).toBe("PAID");
  });

  it("leaves VOID, DRAFT and never-refunded invoices as stored", () => {
    expect(invoiceDisplayStatus("VOID", paidThenRefunded(TOTAL))).toBe("VOID");
    expect(invoiceDisplayStatus("SENT", paidThenRefunded(0, 0))).toBe("SENT");
  });
});

/**
 * The refund-aware balance and `recordPayment` (lib/payments/record.ts, which
 * uses `invoiceTotals`: total - paid) now agree: a refund never re-opens the
 * debt, so the screen never invites a payment the counter would refuse.
 */
describe("refunded invoices and the payment ceiling", () => {
  it("says a fully refunded invoice owes nothing, as recordPayment does", () => {
    const aware = refundAwareTotals(lines, RATE, [{ amountCents: TOTAL }], [completed(TOTAL)]);
    const blind = invoiceTotals(lines, RATE, [{ amountCents: TOTAL }]);
    expect(aware.balanceCents).toBe(0);
    expect(blind.balanceCents).toBe(0);
  });
});

describe("refundDefaultMethod", () => {
  it("opens on the way the money came in", async () => {
    const { refundDefaultMethod } = await import("@/components/billing/refund-math");
    expect(refundDefaultMethod([{ method: "CASH", amountCents: 5000 }, { method: "CASH", amountCents: 9070 }])).toBe("CASH");
    expect(refundDefaultMethod([{ method: "CARD", amountCents: 5000 }, { method: "CHECK", amountCents: 100 }])).toBe("CHECK");
    expect(refundDefaultMethod([{ method: "CASH", amountCents: 5000 }, { method: "CARD", amountCents: 100 }])).toBe("CARD");
    expect(refundDefaultMethod([{ method: "CASH", amountCents: 5000 }, { method: "CREDIT", amountCents: 100 }])).toBe("CREDIT");
    expect(refundDefaultMethod([])).toBe("CARD");
  });
});
