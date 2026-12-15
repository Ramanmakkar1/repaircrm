import { beforeEach, describe, expect, it, vi } from "vitest";

import { dataOf, handlers, resetDb } from "./helpers/db-mock";
import { calcTotals } from "@/lib/money";
import { discountLabel, readMaxDiscountBps, saleDiscount } from "@/components/pos/discount";

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});

const { performCheckout } = await import("@/app/(app)/pos/checkout");

/**
 * Owner decision (2026-12-14): a discount on the current sale, as a
 * percentage or an amount. Tax is worked out AFTER it. Stored as negative
 * invoice lines, so every receipt, invoice and report agrees.
 */

const taxed = (cents: number, quantity = 1) => ({ quantity, unitPriceCents: cents, taxable: true });
const untaxed = (cents: number, quantity = 1) => ({ quantity, unitPriceCents: cents, taxable: false });

describe("saleDiscount (the money maths, in cents)", () => {
  it("takes 10% off and charges tax on what is left", () => {
    const lines = [taxed(10_000)];
    const off = saleDiscount(lines, { kind: "percent", bps: 1_000 });
    expect(off).toEqual({ ok: true, cents: 1_000, lines: [{ description: "Discount 10%", quantity: 1, unitPriceCents: -1_000, taxable: true }] });
    // 8.25% on $90.00, not on $100.00.
    const totals = calcTotals([...lines, ...(off.ok ? off.lines : [])], 825);
    expect(totals.subtotalCents).toBe(9_000);
    expect(totals.taxCents).toBe(743);
    expect(totals.totalCents).toBe(9_743);
  });

  it("shares the discount between taxed and untaxed items in proportion, to the cent", () => {
    const lines = [taxed(7_500), untaxed(2_500)];
    const off = saleDiscount(lines, { kind: "amount", cents: 1_001 });
    expect(off.ok && off.lines).toEqual([
      { description: "Discount (taxed items)", quantity: 1, unitPriceCents: -751, taxable: true },
      { description: "Discount (untaxed items)", quantity: 1, unitPriceCents: -250, taxable: false },
    ]);
    const totals = calcTotals([...lines, ...(off.ok ? off.lines : [])], 1_000);
    expect(totals.subtotalCents).toBe(10_000 - 1_001);
    // 10% tax on the taxed part after its share: 75.00 - 7.51 = 67.49 -> 6.75.
    expect(totals.taxCents).toBe(675);
  });

  it("rounds a percentage once, on the whole bill", () => {
    const off = saleDiscount([taxed(333, 3)], { kind: "percent", bps: 1_250 });
    expect(off.ok && off.cents).toBe(125);
  });

  it("refuses more than the bill, nonsense amounts, and anything past the owner's limit", () => {
    expect(saleDiscount([taxed(1_000)], { kind: "amount", cents: 1_001 })).toMatchObject({ ok: false });
    expect(saleDiscount([taxed(1_000)], { kind: "percent", bps: 10_001 })).toMatchObject({ ok: false });
    expect(saleDiscount([taxed(1_000)], { kind: "amount", cents: 0 })).toMatchObject({ ok: false });
    expect(saleDiscount([], { kind: "percent", bps: 1_000 })).toMatchObject({ ok: false });
    expect(saleDiscount([taxed(1_000)], { kind: "percent", bps: 2_000 }, 1_500)).toEqual({ ok: false, error: "The most this shop allows off a sale is 15%." });
    expect(saleDiscount([taxed(1_000)], { kind: "amount", cents: 151 }, 1_500)).toMatchObject({ ok: false });
    expect(saleDiscount([taxed(1_000)], { kind: "amount", cents: 150 }, 1_500)).toMatchObject({ ok: true, cents: 150 });
    expect(saleDiscount([taxed(1_000)], { kind: "percent", bps: 100 }, 0)).toEqual({ ok: false, error: "Discounts at the till are turned off for this shop." });
  });

  it("is nothing without a discount, and labels itself plainly", () => {
    expect(saleDiscount([taxed(1_000)], null)).toEqual({ ok: true, cents: 0, lines: [] });
    expect(discountLabel({ kind: "percent", bps: 1_250 })).toBe("12.5% off");
    expect(discountLabel({ kind: "amount", cents: 500 })).toBe("$5.00 off");
  });

  it("reads the owner's limit from the shop settings", () => {
    expect(readMaxDiscountBps({ maxDiscountBps: 2_000 })).toBe(2_000);
    expect(readMaxDiscountBps({})).toBeNull();
    expect(readMaxDiscountBps(null)).toBeNull();
    expect(readMaxDiscountBps({ maxDiscountBps: "20" })).toBeNull();
  });
});

describe("performCheckout with a discount", () => {
  beforeEach(() => {
    resetDb();
    handlers["product.findMany"] = () => [
      { id: "case", name: "Phone case", priceCents: 2_000, taxable: true, warrantyDays: null, serialized: false, lowStockAt: 2, stockQty: 10 },
    ];
    handlers["ticketCharge.findMany"] = () => [];
    handlers["taxRate.findMany"] = () => [];
    handlers["invoice.aggregate"] = () => ({ _max: { number: 1041 } });
    handlers["customer.findFirst"] = () => null;
    handlers["customer.create"] = () => ({ id: "cus_walkin" });
    handlers["invoice.create"] = () => ({ id: "inv_new", number: 1042 });
    handlers["payment.create"] = () => ({ id: "pay_new" });
    handlers["product.update"] = () => ({ id: "case" });
    handlers["stockAdjustment.create"] = () => ({ id: "adj" });
    handlers["invoiceLine.findMany"] = () => [];
  });

  const sale = (discount: unknown) => ({
    lines: [{ productId: "case", description: "", unitPriceCents: 0, taxable: true, quantity: 2 }],
    customerId: null,
    method: "CASH" as const,
    reference: null,
    tenderedCents: null,
    discount: discount as never,
  });

  it("writes the discount as a line, taxes after it, and stores the right total", async () => {
    handlers["shop.findUnique"] = () => ({ taxRateBps: 1_000, settings: {} });
    const result = await performCheckout({ shopId: "shop_1", userId: "user_1" }, sale({ kind: "percent", bps: 2_500 }));
    expect(result).toMatchObject({ ok: true, totalCents: 3_300 });
    const created = dataOf("invoice.create") as { lines: { create: { description: string; unitPriceCents: number; taxable: boolean; productId: string | null }[] } };
    expect(created.lines.create.map((line) => [line.description, line.unitPriceCents, line.taxable, line.productId])).toEqual([
      ["Phone case", 2_000, true, "case"],
      ["Discount 25%", -1_000, true, null],
    ]);
    // The paid amount is the discounted total: $40 - $10 = $30, plus 10% tax.
    expect(dataOf("payment.create")).toMatchObject({ amountCents: 3_300 });
  });

  it("refuses a discount past the owner's limit, writing nothing", async () => {
    handlers["shop.findUnique"] = () => ({ taxRateBps: 0, settings: { maxDiscountBps: 1_000 } });
    const result = await performCheckout({ shopId: "shop_1", userId: "user_1" }, sale({ kind: "amount", cents: 1_000 }));
    expect(result).toEqual({ ok: false, error: "The most this shop allows off a sale is 10%." });
  });
});
