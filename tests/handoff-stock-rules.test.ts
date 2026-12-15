import { beforeEach, describe, expect, it, vi } from "vitest";

import { callsTo, dataOf, handlers, resetDb } from "./helpers/db-mock";

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});
vi.mock("@/lib/location", () => ({ newRecordLocationId: vi.fn(async () => "loc_1") }));
vi.mock("@/lib/warranty", () => ({ warrantyDaysByProduct: vi.fn(async () => new Map()) }));

const { isStockTracked, quoteStockMoves } = await import("@/lib/inventory/stock-moves");
const { convertQuoteToInvoice } = await import("@/app/(app)/estimates/convert");
const { performCheckout } = await import("@/app/(app)/pos/checkout");

const CTX = { shopId: "shop_1", userId: "user_1" };

beforeEach(() => resetDb());

// ---------------------------------------------------------------------------
// The one rule
// ---------------------------------------------------------------------------

describe("which products move stock (QA HE-30)", () => {
  it("counts anything with a reorder point or something on the shelf; a service is neither", () => {
    expect(isStockTracked({ lowStockAt: 3, stockQty: 0 })).toBe(true);
    expect(isStockTracked({ lowStockAt: null, stockQty: 5 })).toBe(true);
    expect(isStockTracked({ lowStockAt: null, stockQty: 0 })).toBe(false);
    expect(isStockTracked({ lowStockAt: null, stockQty: -1 })).toBe(false);
  });
});

describe("quoteStockMoves: what a quote takes out when it becomes an invoice", () => {
  const products = new Map([
    ["screen", { serialized: false, lowStockAt: 2, stockQty: 10 }],
    ["labour", { serialized: false, lowStockAt: null, stockQty: 0 }],
    ["phone", { serialized: true, lowStockAt: null, stockQty: 3 }],
  ]);

  it("takes product lines out, adds up the same product, and leaves custom lines, services and serial units alone", () => {
    const moves = quoteStockMoves(
      [
        { productId: "screen", quantity: 1 },
        { productId: "screen", quantity: 2 },
        { productId: "labour", quantity: 1 },
        { productId: "phone", quantity: 1 },
        { productId: null, quantity: 4 },
      ],
      products,
    );
    expect([...moves]).toEqual([["screen", 3]]);
  });

  it("does not take a part out twice when the repair already took it at the bench", () => {
    expect([...quoteStockMoves([{ productId: "screen", quantity: 2 }], products, new Map([["screen", 1]]))]).toEqual([["screen", 1]]);
    expect([...quoteStockMoves([{ productId: "screen", quantity: 1 }], products, new Map([["screen", 1]]))]).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Quote -> invoice, end to end against the recording fake
// ---------------------------------------------------------------------------

function stubQuote(over: { status?: string; ticket?: { id?: string; number: number } | null } = {}) {
  handlers["estimate.findFirst"] = () => ({
    id: "est_1",
    number: 1003,
    status: over.status ?? "APPROVED",
    customerId: "cus_1",
    ticketId: over.ticket ? "tkt_1" : null,
    ticket: over.ticket ? { id: "tkt_1", ...over.ticket } : null,
    taxRateBps: 825,
    notes: null,
    lines: [
      { productId: "screen", description: "Screen", quantity: 2, unitPriceCents: 12_000, taxable: true },
      { productId: "labour", description: "Labour", quantity: 1, unitPriceCents: 5_000, taxable: false },
      { productId: null, description: "Bench fee", quantity: 1, unitPriceCents: 2_000, taxable: false },
    ],
  });
  handlers["invoice.aggregate"] = () => ({ _max: { number: 1016 } });
  handlers["estimate.updateMany"] = () => ({ count: 1 });
  handlers["invoice.create"] = () => ({ id: "inv_new", number: 1017 });
  handlers["product.findMany"] = () => [
    { id: "screen", serialized: false, lowStockAt: 2, stockQty: 10 },
    { id: "labour", serialized: false, lowStockAt: null, stockQty: 0 },
  ];
  handlers["product.updateMany"] = () => ({ count: 1 });
  handlers["stockAdjustment.create"] = () => ({ id: "adj" });
  handlers["stockAdjustment.aggregate"] = () => ({ _sum: { delta: null } });
  // The repair has no charges of its own here; tests/round3-quote-charges.test.ts covers those.
  handlers["ticketCharge.findMany"] = () => [];
}

describe("convertQuoteToInvoice (owner decision: quotes move stock)", () => {
  it("writes the invoice and takes the product lines out of stock, as a POS sale would", async () => {
    stubQuote();
    const result = await convertQuoteToInvoice(CTX, "est_1");
    expect(result).toMatchObject({ ok: true, invoiceId: "inv_new", invoiceNumber: 1017, quoteNumber: 1003, stockMoved: 2 });
    expect(callsTo("product.updateMany")).toHaveLength(1);
    expect(dataOf("product.updateMany")).toEqual({ stockQty: { decrement: 2 } });
    expect(dataOf("stockAdjustment.create")).toMatchObject({ shopId: "shop_1", productId: "screen", delta: -2, userId: "user_1" });
    expect(String(dataOf("stockAdjustment.create").reason)).toContain("quote #1003");
  });

  it("claims the quote inside the transaction, so a second convert writes nothing", async () => {
    stubQuote();
    handlers["estimate.updateMany"] = () => ({ count: 0 });
    const result = await convertQuoteToInvoice(CTX, "est_1");
    expect(result).toEqual({ ok: false, reason: "taken" });
    expect(callsTo("product.updateMany")).toHaveLength(0);
    expect(callsTo("stockAdjustment.create")).toHaveLength(0);
    const where = callsTo("estimate.updateMany")[0].args.where as Record<string, unknown>;
    expect(where).toMatchObject({ id: "est_1", shopId: "shop_1", status: { in: ["DRAFT", "SENT", "APPROVED"] } });
  });

  it("refuses a quote that is already converted, before writing anything", async () => {
    stubQuote({ status: "CONVERTED" });
    expect(await convertQuoteToInvoice(CTX, "est_1")).toEqual({ ok: false, reason: "not-convertible" });
    expect(callsTo("invoice.create")).toHaveLength(0);
  });

  it("subtracts what the repair already took for the same part", async () => {
    stubQuote({ ticket: { number: 1009 } });
    handlers["stockAdjustment.aggregate"] = (args) => {
      const where = args.where as { productId: string; reason: { endsWith: string } };
      expect(where.reason.endsWith).toBe("repair #1009");
      return { _sum: { delta: where.productId === "screen" ? -2 : null } };
    };
    const result = await convertQuoteToInvoice(CTX, "est_1");
    expect(result).toMatchObject({ ok: true, stockMoved: 0 });
    expect(callsTo("product.updateMany")).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// POS: a service never goes negative
// ---------------------------------------------------------------------------

describe("POS sale of a service (QA HE-30)", () => {
  it("moves no stock for a product with no reorder point and nothing on the shelf", async () => {
    handlers["product.findMany"] = () => [
      { id: "labour", name: "Bench Diagnostic", priceCents: 6_000, taxable: false, warrantyDays: null, serialized: false, lowStockAt: null, stockQty: 0 },
    ];
    handlers["ticketCharge.findMany"] = () => [];
    handlers["shop.findUnique"] = () => ({ taxRateBps: 0 });
    handlers["taxRate.findMany"] = () => [];
    handlers["invoice.aggregate"] = () => ({ _max: { number: 1041 } });
    handlers["customer.findFirst"] = () => null;
    handlers["customer.create"] = () => ({ id: "cus_walkin" });
    handlers["invoice.create"] = () => ({ id: "inv_new", number: 1042 });
    handlers["payment.create"] = () => ({ id: "pay_new" });
    handlers["invoiceLine.findMany"] = () => [];
    const result = await performCheckout(
      { ...CTX, locationId: null },
      { lines: [{ productId: "labour", description: "", unitPriceCents: 0, taxable: false, quantity: 1 }], customerId: null, method: "CASH", reference: null, tenderedCents: null },
    );
    expect(result.ok).toBe(true);
    expect(callsTo("product.update")).toHaveLength(0);
    expect(callsTo("stockAdjustment.create")).toHaveLength(0);
  });
});

describe("the toast after Convert to invoice (QA HE-28)", () => {
  it("names the quote and the invoice it became", async () => {
    const { invoiceFlashMessage } = await import("@/components/billing/flash-messages");
    expect(invoiceFlashMessage("from-quote", { invoiceNumber: 1017, quoteNumber: 1003 })).toBe("Quote #1003 is now invoice #1017.");
    expect(invoiceFlashMessage(undefined, { invoiceNumber: 1017, quoteNumber: 1003 })).toBeNull();
  });
});
