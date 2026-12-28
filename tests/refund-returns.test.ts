import { beforeEach, describe, expect, it, vi } from "vitest";

import { callsTo, handlers, resetDb } from "./helpers/db-mock";

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
const auth = vi.hoisted(() => ({ role: "FRONT_DESK" }));
vi.mock("@/lib/auth", () => ({ requireUser: vi.fn(async () => ({ userId: "user_1", shopId: "shop_1", role: auth.role, name: "Fay" })) }));
const audit = vi.hoisted(() => vi.fn(async (entry: unknown) => void entry));
vi.mock("@/lib/audit", () => ({ audit }));
const stripe = vi.hoisted(() => ({ createStripeRefund: vi.fn(), markRefundStatus: vi.fn() }));
vi.mock("@/lib/payments", () => ({ ...stripe, chargeCardOnFile: vi.fn(), recordTerminalPayment: vi.fn() }));

const { defaultReturns, parseReturns } = await import("@/components/billing/refund-returns");
const { refundInvoiceAction } = await import("@/app/(app)/invoices/actions");
const { loadReturnable } = await import("@/lib/inventory/returns");

const SOLD_AT = new Date("2026-12-28T10:00:00Z");
const KEY = "0b0c5b0a-0000-4000-8000-000000000001";
const counted = { serialized: false, lowStockAt: 2, stockQty: 5 };

/** Three cases sold at the till for $10 each, a phone sold by serial, and a service. */
function invoice(over: Record<string, unknown> = {}) {
  return {
    id: "inv_1",
    customerId: "c1",
    number: 1042,
    status: "PAID",
    createdAt: SOLD_AT,
    ticket: null,
    ticketCharges: [],
    lines: [
      { productId: "case", description: "Case", quantity: 3, unitPriceCents: 1000, taxable: false, product: counted, productSerials: [] },
      { productId: "phone", description: "Phone", quantity: 1, unitPriceCents: 7000, taxable: false, product: { ...counted, serialized: true }, productSerials: [{ id: "ser_1", serial: "IMEI1" }] },
      { productId: "labour", description: "Labour", quantity: 1, unitPriceCents: 500, taxable: false, product: { serialized: false, lowStockAt: null, stockQty: 0 }, productSerials: [] },
    ],
    ...over,
  };
}
const sold = { productId: "case", delta: -3, reason: "Sold — POS → invoice #1042" };
const cameBack = (delta: number) => ({ productId: "case", delta, reason: "Customer return — invoice #1042" });
const items = async () => (await loadReturnable((await import("@/lib/db")).db as never, { shopId: "shop_1", invoiceId: "inv_1" })).items.map((i) => [i.key, i.quantity]);

function form(fields: Record<string, unknown>) {
  const data = new FormData();
  for (const [key, value] of Object.entries({ invoiceId: "inv_1", method: "CASH", amount: "20.00", reason: "Item returned", ...fields })) {
    data.set(key, typeof value === "string" ? value : JSON.stringify(value));
  }
  return data;
}
const refund = (fields: Record<string, unknown>) => refundInvoiceAction({ error: null }, form(fields));

beforeEach(() => {
  resetDb();
  auth.role = "FRONT_DESK";
  audit.mockClear();
  stripe.createStripeRefund.mockReset();
  stripe.markRefundStatus.mockReset();
  handlers["$queryRaw"] = () => [{ id: "inv_1" }];
  handlers["invoice.findFirst"] = () => invoice();
  handlers["invoice.findUniqueOrThrow"] = () => ({ taxRateBps: 0, status: "PAID" });
  handlers["invoice.update"] = () => ({});
  handlers["invoiceLine.findMany"] = () => [{ quantity: 1, unitPriceCents: 10_500, taxable: false }];
  handlers["payment.findMany"] = () => [{ id: "pay_1", amountCents: 10_500, method: "CARD", stripePaymentIntentId: "pi_1" }];
  handlers["refund.findMany"] = () => [];
  handlers["refund.findFirst"] = () => null;
  handlers["refund.create"] = (args) => ({ id: (args.data as { id?: string }).id ?? "r1" });
  handlers["stockAdjustment.findMany"] = () => [sold];
  handlers["stockAdjustment.create"] = () => ({});
  handlers["product.updateMany"] = () => ({ count: 1 });
  handlers["productSerial.findMany"] = () => [{ productId: "phone" }];
  handlers["productSerial.updateMany"] = () => ({ count: 1 });
  handlers["productSerial.count"] = () => 4;
  handlers["product.findMany"] = () => [{ id: "phone", stockQty: 3 }];
  handlers["product.update"] = () => ({});
});

describe("what can still come back", () => {
  it("is what left the shelf less what is back, never a service", async () => {
    expect(await items()).toEqual([["s:ser_1", 1], ["p:case", 3]]);
    handlers["stockAdjustment.findMany"] = () => [sold, cameBack(2)];
    expect(await items()).toEqual([["s:ser_1", 1], ["p:case", 1]]);
    handlers["stockAdjustment.findMany"] = () => [sold, cameBack(2), cameBack(1)];
    expect(await items()).toEqual([["s:ser_1", 1]]);
  });

  it("is never more than the invoice sold, even beside another sale at the same moment", async () => {
    handlers["stockAdjustment.findMany"] = () => [{ ...sold, reason: "Sold — POS" }, { ...sold, reason: "Sold — POS" }];
    expect((await items()).find(([key]) => key === "p:case")).toEqual(["p:case", 3]);
  });

  it("counts a repair's part once the bench took it, for this invoice's charges only", async () => {
    const bench = { productId: "case", delta: -2, reason: "Used on repair #7" };
    handlers["stockAdjustment.findMany"] = () => [bench];
    handlers["invoice.findFirst"] = () => invoice({ ticket: { number: 7 }, ticketCharges: [{ productId: "case", quantity: 1 }] });
    expect(await items()).toContainEqual(["p:case", 1]);
    handlers["invoice.findFirst"] = () => invoice({ ticket: { number: 7 } });
    expect(await items()).not.toContainEqual(["p:case", 1]);
  });

  it("is nothing for a voided invoice, or for goods never counted out", async () => {
    handlers["invoice.findFirst"] = () => invoice({ status: "VOID" });
    expect(await items()).toEqual([]);
    handlers["invoice.findFirst"] = () => invoice();
    handlers["stockAdjustment.findMany"] = () => [];
    const { db } = await import("@/lib/db");
    expect(await loadReturnable(db, { shopId: "shop_1", invoiceId: "inv_1" })).toMatchObject({ items: [{ key: "s:ser_1" }], neverTaken: ["Case"] });
  });

  it("reads only this shop's ledger", async () => {
    await items();
    expect(callsTo("invoice.findFirst")[0].args.where).toEqual({ id: "inv_1", shopId: "shop_1" });
    expect(callsTo("stockAdjustment.findMany")[0].args.where).toMatchObject({ shopId: "shop_1" });
  });
});

describe("what Item returned starts on", () => {
  const list = [
    { key: "a", name: "A", serial: null, quantity: 3, unitPriceCents: 1000, taxable: true },
    { key: "b", name: "B", serial: null, quantity: 1, unitPriceCents: 700, taxable: true },
  ];
  it("everything on a full refund, the matching item on a part one, else nothing", () => {
    expect(defaultReturns(list, 4070, 4070, 1000)).toEqual({ a: 3, b: 1 });
    expect(defaultReturns(list, 2200, 4070, 1000)).toEqual({ a: 2 });
    expect(defaultReturns(list, 700, 4070, 1000)).toEqual({ b: 1 });
    expect(defaultReturns(list, 1234, 4070, 1000)).toEqual({});
    expect(defaultReturns([list[1]], 500, 770, 1000)).toEqual({ b: 1 });
  });
  it("only whole, positive amounts are read; a repeat adds up", () => {
    expect(parseReturns(null)).toEqual([]);
    expect(parseReturns('[{"key":"a","quantity":1},{"key":"a","quantity":2}]')).toEqual([{ key: "a", quantity: 3 }]);
    for (const bad of ["{", "{}", '[{"key":"a","quantity":-1}]', '[{"key":"a","quantity":1.5}]', '[{"quantity":1}]']) expect(parseReturns(bad)).toBeNull();
  });
});

describe("refunding with items", () => {
  it("restocks exactly the chosen items in the refund's transaction, with ledger rows and an audit line", async () => {
    const result = await refund({ returns: [{ key: "p:case", quantity: 2 }, { key: "s:ser_1", quantity: 1 }], attempt: KEY });
    expect(result.error).toBeNull();
    expect(callsTo("$transaction")).toHaveLength(1);
    expect(callsTo("product.updateMany")[0].args).toEqual({ where: { id: "case", shopId: "shop_1" }, data: { stockQty: { increment: 2 } } });
    expect(callsTo("productSerial.updateMany")[0].args).toMatchObject({
      where: { id: { in: ["ser_1"] }, shopId: "shop_1", status: "SOLD", invoiceLine: { invoiceId: "inv_1" } },
      data: { status: "IN_STOCK", invoiceLineId: null },
    });
    expect(callsTo("stockAdjustment.create").map((call) => call.args.data)).toEqual([
      { shopId: "shop_1", productId: "case", delta: 2, reason: "Customer return — invoice #1042", userId: "user_1" },
      { shopId: "shop_1", productId: "phone", delta: 1, reason: "Customer return — invoice #1042", userId: "user_1" },
    ]);
    expect(callsTo("refund.create")[0].args.data).toMatchObject({ id: KEY, amountCents: 2000 });
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ action: "invoice.items_returned", summary: "Back in stock from a refund: 2 × Case, Phone (IMEI1)" }));
  });

  it("moves no stock when nothing was chosen", async () => {
    expect((await refund({ reason: "Goodwill" })).error).toBeNull();
    expect(callsTo("stockAdjustment.create")).toEqual([]);
  });

  it("refuses more than can come back, or an item of another invoice, and records no refund", async () => {
    handlers["stockAdjustment.findMany"] = () => [sold, cameBack(2)];
    expect((await refund({ returns: [{ key: "p:case", quantity: 2 }] })).error).toBe("Only 1 of Case can go back in stock from this invoice.");
    expect((await refund({ returns: [{ key: "p:other", quantity: 1 }] })).error).toMatch(/not sold on this invoice/);
    expect(callsTo("refund.create")).toEqual([]);
    expect(callsTo("product.updateMany")).toEqual([]);
  });

  it("the same press arriving twice is one refund and one restock", async () => {
    handlers["refund.findFirst"] = () => ({ status: "completed", stripeRefundId: null });
    expect((await refund({ returns: [{ key: "p:case", quantity: 1 }], attempt: KEY })).error).toBeNull();
    expect(callsTo("refund.findFirst")[0].args.where).toEqual({ id: KEY, shopId: "shop_1", invoiceId: "inv_1" });
    expect(callsTo("refund.create")).toEqual([]);
    expect(callsTo("stockAdjustment.create")).toEqual([]);
  });

  it("another shop's invoice is not found", async () => {
    handlers["invoice.findFirst"] = () => null;
    expect((await refund({})).error).toBe("That invoice no longer exists.");
    expect(callsTo("$transaction")).toEqual([]);
  });

  it("a technician cannot refund", async () => {
    auth.role = "TECH";
    await expect(refund({ returns: [{ key: "p:case", quantity: 1 }] })).rejects.toThrow("NEXT_NOT_FOUND");
    expect(callsTo("$transaction")).toEqual([]);
  });
});

describe("a refund Stripe sends", () => {
  const card = { method: "CARD", paymentId: "pay_1", viaStripe: "true", returns: [{ key: "p:case", quantity: 1 }], attempt: KEY };

  it("restocks once Stripe accepts it", async () => {
    stripe.createStripeRefund.mockImplementation(async () => {
      expect(callsTo("stockAdjustment.create")).toEqual([]);
      return { ok: true, status: "pending", stripeRefundId: "re_1" };
    });
    expect((await refund(card)).error).toBeNull();
    expect(callsTo("stockAdjustment.create")).toHaveLength(1);
  });

  it("moves no stock when Stripe refuses, and checks the items before asking for money", async () => {
    stripe.createStripeRefund.mockResolvedValue({ ok: false, reason: "Nope." });
    expect((await refund(card)).error).toMatch(/Stripe refused/);
    expect(callsTo("stockAdjustment.create")).toEqual([]);

    stripe.createStripeRefund.mockClear();
    expect((await refund({ ...card, returns: [{ key: "p:case", quantity: 9 }] })).error).toMatch(/Only 3/);
    expect(stripe.createStripeRefund).not.toHaveBeenCalled();
  });

  it("says so when the money went but the stock could not", async () => {
    stripe.createStripeRefund.mockResolvedValue({ ok: true, status: "completed", stripeRefundId: "re_1" });
    handlers["product.updateMany"] = () => {
      throw new Error("db down");
    };
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await refund(card)).toMatchObject({ error: null, warning: expect.stringContaining("could not be put back in stock") });
  });
});

it("a refund never offers Cash + card, which the server would refuse", async () => {
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { MethodTiles } = await import("@/components/billing/payment-dialog");
  const tiles = (labels?: Record<string, string>) => renderToStaticMarkup(createElement(MethodTiles, { value: "CASH", onChange: () => {}, labels }));
  expect(tiles({ CARD: "Their card", CASH: "Cash" })).not.toContain("Cash + card");
  expect(tiles()).toContain("Cash + card");
});
