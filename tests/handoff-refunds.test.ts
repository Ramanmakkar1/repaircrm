import { beforeEach, describe, expect, it, vi } from "vitest";

import { handlers, resetDb, whereOf } from "./helpers/db-mock";

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});

const { closedByRefundIds } = await import("@/lib/dashboard/money");
const { invoiceMoneyLine, invoiceTabCounts } = await import("@/components/billing/record-format");
const { resolveReportPeriod } = await import("@/components/reports/period");
const { loadReport } = await import("@/components/reports/query");

/**
 * Owner decision (2026-12-14), QA HE-21: a refund closes, it never re-opens.
 *   · fully refunded: shown as "Refunded", not in "Owed to you" or Unpaid;
 *   · part refunded on a paid invoice: stays paid, the refund shown;
 *   · Reports take refunds off takings, bucket by bucket too.
 * The money maths itself is pinned in tests/refund-math.test.ts.
 */

const line = (cents: number) => [{ quantity: 1, unitPriceCents: cents, taxable: false }];

beforeEach(() => resetDb());

describe("the Unpaid list leaves out older invoices a refund has closed", () => {
  it("finds Sent/Partial rows whose refund closed them, and only those", async () => {
    handlers["invoice.findMany"] = () => [
      // #1012 in the demo: paid $37.88, all of it refunded, still stored SENT.
      { id: "full", taxRateBps: 0, lines: line(3_788), payments: [{ amountCents: 3_788 }], refunds: [{ amountCents: 3_788, status: "completed" }] },
      // #1011: paid $54.10, half refunded, stored PARTIAL by the old rule.
      { id: "half", taxRateBps: 0, lines: line(5_410), payments: [{ amountCents: 5_410 }], refunds: [{ amountCents: 2_705, status: "completed" }] },
      // Part paid with a small refund: still genuinely owes.
      { id: "owes", taxRateBps: 0, lines: line(10_000), payments: [{ amountCents: 4_000 }], refunds: [{ amountCents: 1_000, status: "completed" }] },
    ];
    expect(await closedByRefundIds("shop_1", "loc_1")).toEqual(["full", "half"]);
    expect(whereOf("invoice.findMany")).toMatchObject({
      shopId: "shop_1",
      locationId: "loc_1",
      status: { in: ["SENT", "PARTIAL"] },
      refunds: { some: { status: { not: "failed" } } },
    });
  });

  it("takes them off the Unpaid tab's count", () => {
    const rows = [
      { status: "SENT", _count: { _all: 4 } },
      { status: "PARTIAL", _count: { _all: 2 } },
      { status: "PAID", _count: { _all: 9 } },
    ];
    expect(invoiceTabCounts(rows).unpaid).toBe(6);
    expect(invoiceTabCounts(rows, 2).unpaid).toBe(4);
    expect(invoiceTabCounts(rows, 2)[""]).toBe(15);
  });
});

describe("the words under an invoice's total", () => {
  it("names the refund on a paid invoice and says Refunded on a fully refunded one", () => {
    expect(invoiceMoneyLine({ status: "PAID", balanceCents: 0, overdue: false, refundedCents: 2_500 })).toEqual({ text: "Paid · $25.00 refunded", tone: "paid" });
    expect(invoiceMoneyLine({ status: "REFUNDED", balanceCents: 0, overdue: false, refundedCents: 3_788 })).toEqual({ text: "Refunded $37.88", tone: "muted" });
    expect(invoiceMoneyLine({ status: "PAID", balanceCents: 0, overdue: false })).toEqual({ text: "Paid", tone: "paid" });
  });
});

describe("Reports take refunds off takings", () => {
  it("nets each bucket of the takings chart, and the headline", async () => {
    const at = new Date("2026-10-03T18:00:00Z");
    const now = new Date("2026-10-04T03:10:00Z");
    handlers["shop.findUnique"] = () => ({ timezone: "America/Edmonton" });
    for (const path of ["ticket.findMany", "timeEntry.groupBy", "user.findMany", "payment.groupBy", "invoice.findMany", "invoiceLine.findMany", "deposit.findMany"]) handlers[path] = () => [];
    handlers["payment.findMany"] = () => [{ amountCents: 10_000, method: "CASH", createdAt: at }];
    handlers["refund.findMany"] = () => [
      { id: "r1", amountCents: 2_500, method: "CASH", reason: null, createdAt: at, invoice: { id: "i1", number: 1016, customer: { firstName: "Elena", lastName: "Marquez", businessName: null } } },
    ];
    const clock = vi.spyOn(Date, "now").mockReturnValue(now.getTime());
    try {
      const report = await loadReport("shop_1", resolveReportPeriod("this-month", now, "America/Edmonton"), { includeMoney: true });
      expect(report.money?.revenueCents).toBe(10_000);
      expect(report.money?.netRevenueCents).toBe(7_500);
      const gross = report.money?.revenueByBucket.reduce((sum, point) => sum + point.value, 0);
      const net = report.money?.netByBucket.reduce((sum, point) => sum + point.value, 0);
      expect(gross).toBe(10_000);
      expect(net).toBe(7_500);
    } finally {
      clock.mockRestore();
    }
  });
});
