import { beforeEach, describe, expect, it, vi } from "vitest";

import { callsTo, handlers, resetDb } from "./helpers/db-mock";

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});
vi.mock("@/lib/location", () => ({ newRecordLocationId: vi.fn(async () => "loc_1") }));
vi.mock("@/lib/warranty", () => ({ warrantyDaysByProduct: vi.fn(async () => new Map()) }));

const { billedElsewhere, billedElsewhereMessage, matchQuoteLinesToCharges, stockCoveredByRepair } = await import("@/lib/quote-charges");
const { convertQuoteToInvoice, CHARGES_BILLED_MEANWHILE } = await import("@/app/(app)/estimates/convert");

/**
 * QA round 3: a quote built "From repair" billed the repair's charges twice.
 *
 * Reproduced on the demo shop: repair #1003 had three unbilled charges (a
 * Samsung S22 charge port flex, micro-solder labour, an iPhone 14 screen).
 * More > New quote > "Repair #1003" put all three on quote #1007; Convert to
 * invoice made invoice #1019 with the three lines, but the charges stayed
 * unbilled, so the repair still offered Make invoice, which made invoice #1020
 * with the same three lines. Converting a quote AFTER the repair is invoiced
 * double-billed the same way from the other side.
 *
 * These tests fail on the code before the fix: the conversion never touched
 * the repair's charges at all.
 */

const CTX = { shopId: "shop_1", userId: "user_1" };

type Charge = {
  id: string;
  productId: string | null;
  description: string;
  quantity: number;
  unitPriceCents: number;
  invoice: { id: string; number: number; status: string } | null;
};

const FLEX: Charge = { id: "chg_flex", productId: "flex", description: "Samsung S22 Charge Port Flex", quantity: 1, unitPriceCents: 6_900, invoice: null };
const LABOUR: Charge = { id: "chg_lab", productId: "labour", description: "Micro-solder labour", quantity: 1, unitPriceCents: 9_500, invoice: null };
const SCREEN: Charge = { id: "chg_scr", productId: null, description: "iPhone 14 Screen OLED (QA)", quantity: 1, unitPriceCents: 22_900, invoice: null };
const line = (charge: Charge, over: Partial<Charge> = {}) => ({
  productId: charge.productId,
  description: charge.description,
  quantity: charge.quantity,
  unitPriceCents: charge.unitPriceCents,
  taxable: true,
  ...over,
});
const onInvoice = (charge: Charge, number = 1020, status = "DRAFT"): Charge => ({ ...charge, invoice: { id: `inv_${number}`, number, status } });

// ---------------------------------------------------------------------------
// Matching a quote's lines to the repair's charges
// ---------------------------------------------------------------------------

describe("matchQuoteLinesToCharges", () => {
  it("pairs each From repair line with its charge, one to one", () => {
    const matches = matchQuoteLinesToCharges([line(FLEX), line(LABOUR), line(SCREEN)], [FLEX, LABOUR, SCREEN]);
    expect(matches.map((m) => [m.lineIndex, m.charge.id])).toEqual([[0, "chg_flex"], [1, "chg_lab"], [2, "chg_scr"]]);
  });

  it("still knows the charge when the quote changed its price or quantity", () => {
    const matches = matchQuoteLinesToCharges([line(FLEX, { unitPriceCents: 5_900, quantity: 2 })], [FLEX]);
    expect(matches.map((m) => m.charge.id)).toEqual(["chg_flex"]);
  });

  it("matches a one-off line by its words, ignoring case and spacing", () => {
    expect(matchQuoteLinesToCharges([line(SCREEN, { description: "  iphone 14  screen OLED (qa) " })], [SCREEN])).toHaveLength(1);
  });

  it("leaves lines that are not the repair's charges alone", () => {
    expect(matchQuoteLinesToCharges([{ productId: "case", description: "Clear case", quantity: 1, unitPriceCents: 1_500 }], [FLEX, LABOUR])).toEqual([]);
  });

  it("never pairs two lines with one charge", () => {
    const matches = matchQuoteLinesToCharges([line(LABOUR), line(LABOUR)], [LABOUR]);
    expect(matches).toHaveLength(1);
  });

  it("prefers a charge that is still free over the same charge already billed", () => {
    const billedLabour = onInvoice({ ...LABOUR, id: "chg_lab_old" });
    const matches = matchQuoteLinesToCharges([line(LABOUR)], [billedLabour, LABOUR]);
    expect(matches.map((m) => m.charge.id)).toEqual(["chg_lab"]);
  });
});

describe("billedElsewhere and its message", () => {
  it("names the charge and the invoice it is already on", () => {
    const conflicts = billedElsewhere(matchQuoteLinesToCharges([line(FLEX), line(LABOUR)], [onInvoice(FLEX), LABOUR]));
    expect(conflicts).toEqual([{ description: "Samsung S22 Charge Port Flex", invoiceId: "inv_1020", invoiceNumber: 1020 }]);
    expect(billedElsewhereMessage(conflicts, 1003)).toBe(
      "“Samsung S22 Charge Port Flex” is already on invoice #1020 for repair #1003. Take it off this quote, then make the invoice, so nothing is billed twice.",
    );
  });

  it("lists several, and says which invoice each is on when they differ", () => {
    const two = billedElsewhere(matchQuoteLinesToCharges([line(FLEX), line(LABOUR)], [onInvoice(FLEX), onInvoice(LABOUR)]));
    expect(billedElsewhereMessage(two, 1003)).toContain("“Samsung S22 Charge Port Flex” and “Micro-solder labour” are already on invoice #1020 for repair #1003. Take them off");
    const apart = billedElsewhere(matchQuoteLinesToCharges([line(FLEX), line(LABOUR)], [onInvoice(FLEX, 1020), onInvoice(LABOUR, 1021)]));
    expect(billedElsewhereMessage(apart, 1003)).toContain("“Samsung S22 Charge Port Flex” on invoice #1020 and “Micro-solder labour” on invoice #1021");
  });

  it("treats a charge on a void invoice as not billed", () => {
    expect(billedElsewhere(matchQuoteLinesToCharges([line(FLEX)], [onInvoice(FLEX, 1019, "VOID")]))).toEqual([]);
  });
});

describe("stockCoveredByRepair", () => {
  it("counts the matched charges' parts as already off the shelf, even with no bench ledger row", () => {
    const matches = matchQuoteLinesToCharges([line(FLEX)], [FLEX]);
    expect([...stockCoveredByRepair(matches, new Map())]).toEqual([["flex", 1]]);
    // What the bench recorded wins when it is more.
    expect([...stockCoveredByRepair(matches, new Map([["flex", 2]]))]).toEqual([["flex", 2]]);
  });
});

// ---------------------------------------------------------------------------
// Converting the quote, end to end against the recording fake
// ---------------------------------------------------------------------------

function stubConversion(charges: Charge[], lines = [line(FLEX), line(LABOUR), line(SCREEN)]) {
  handlers["estimate.findFirst"] = () => ({
    id: "est_1",
    number: 1007,
    status: "DRAFT",
    customerId: "cus_1",
    ticketId: "tkt_1",
    ticket: { id: "tkt_1", number: 1003 },
    taxRateBps: 825,
    notes: null,
    lines,
  });
  handlers["ticketCharge.findMany"] = () => charges;
  handlers["invoice.aggregate"] = () => ({ _max: { number: 1018 } });
  handlers["estimate.updateMany"] = () => ({ count: 1 });
  handlers["invoice.create"] = () => ({ id: "inv_new", number: 1019 });
  handlers["ticketCharge.updateMany"] = (args) => ({ count: ((args.where as { id: { in: string[] } }).id.in).length });
  handlers["product.findMany"] = () => [
    { id: "flex", serialized: false, lowStockAt: 4, stockQty: 2 },
    { id: "labour", serialized: false, lowStockAt: null, stockQty: 0 },
  ];
  handlers["product.updateMany"] = () => ({ count: 1 });
  handlers["stockAdjustment.create"] = () => ({ id: "adj" });
  handlers["stockAdjustment.aggregate"] = () => ({ _sum: { delta: null } });
}

beforeEach(() => resetDb());

describe("convertQuoteToInvoice with the repair's charges on the quote", () => {
  it("bills the repair's charges on the new invoice, so the repair cannot bill them again", async () => {
    stubConversion([FLEX, LABOUR, SCREEN]);
    const result = await convertQuoteToInvoice(CTX, "est_1");
    expect(result).toMatchObject({ ok: true, invoiceId: "inv_new", invoiceNumber: 1019, chargesBilled: 3 });

    const stamp = callsTo("ticketCharge.updateMany");
    expect(stamp).toHaveLength(1);
    expect(stamp[0].args.where).toEqual({
      id: { in: ["chg_flex", "chg_lab", "chg_scr"] },
      shopId: "shop_1",
      ticketId: "tkt_1",
      OR: [{ invoiceId: null }, { invoice: { status: "VOID" } }],
    });
    expect(stamp[0].args.data).toEqual({ invoiceId: "inv_new" });
    // The repair's charges are read inside this shop only.
    expect(callsTo("ticketCharge.findMany")[0].args.where).toEqual({ shopId: "shop_1", ticketId: "tkt_1" });
  });

  it("refuses when a charge on the quote is already on the repair's invoice, and writes nothing", async () => {
    stubConversion([onInvoice(FLEX), onInvoice(LABOUR), onInvoice(SCREEN)]);
    const result = await convertQuoteToInvoice(CTX, "est_1");
    expect(result).toEqual({
      ok: false,
      reason: "billed",
      message:
        "“Samsung S22 Charge Port Flex”, “Micro-solder labour” and “iPhone 14 Screen OLED (QA)” are already on invoice #1020 for repair #1003. Take them off this quote, then make the invoice, so nothing is billed twice.",
    });
    expect(callsTo("estimate.updateMany")).toHaveLength(0);
    expect(callsTo("invoice.create")).toHaveLength(0);
    expect(callsTo("ticketCharge.updateMany")).toHaveLength(0);
    expect(callsTo("product.updateMany")).toHaveLength(0);
    expect(callsTo("stockAdjustment.create")).toHaveLength(0);
  });

  it("refuses when even one charge is billed, so the bill is never split by accident", async () => {
    stubConversion([onInvoice(FLEX), LABOUR, SCREEN]);
    const result = await convertQuoteToInvoice(CTX, "est_1");
    expect(result).toMatchObject({ ok: false, reason: "billed" });
    expect(callsTo("invoice.create")).toHaveLength(0);
  });

  it("rolls back when a charge went on another invoice between the check and the write", async () => {
    stubConversion([FLEX, LABOUR, SCREEN]);
    handlers["ticketCharge.updateMany"] = () => ({ count: 2 });
    const result = await convertQuoteToInvoice(CTX, "est_1");
    expect(result).toEqual({ ok: false, reason: "billed", message: CHARGES_BILLED_MEANWHILE });
    // Thrown inside the transaction, before any stock moved.
    expect(callsTo("product.updateMany")).toHaveLength(0);
    expect(callsTo("stockAdjustment.create")).toHaveLength(0);
  });

  it("takes the repair's part off the shelf once: at the bench, not again on the bill", async () => {
    stubConversion([FLEX, LABOUR, SCREEN]);
    const result = await convertQuoteToInvoice(CTX, "est_1");
    expect(result).toMatchObject({ ok: true, stockMoved: 0 });
    expect(callsTo("product.updateMany")).toHaveLength(0);
  });

  it("still takes out the extra units a quote adds on top of the repair's charge", async () => {
    stubConversion([FLEX], [line(FLEX, { quantity: 3 })]);
    const result = await convertQuoteToInvoice(CTX, "est_1");
    expect(result).toMatchObject({ ok: true, stockMoved: 2, chargesBilled: 1 });
    expect(callsTo("product.updateMany")[0].args.data).toEqual({ stockQty: { decrement: 2 } });
  });

  it("bills a charge left on a void invoice, since it is not billed anywhere", async () => {
    stubConversion([onInvoice(FLEX, 1019, "VOID")], [line(FLEX)]);
    const result = await convertQuoteToInvoice(CTX, "est_1");
    expect(result).toMatchObject({ ok: true, chargesBilled: 1 });
  });

  it("does not look for charges on a quote with no repair", async () => {
    stubConversion([FLEX]);
    const quote = handlers["estimate.findFirst"]({}) as Record<string, unknown>;
    handlers["estimate.findFirst"] = () => ({ ...quote, ticketId: null, ticket: null });
    const result = await convertQuoteToInvoice(CTX, "est_1");
    expect(result).toMatchObject({ ok: true, chargesBilled: 0 });
    expect(callsTo("ticketCharge.findMany")).toHaveLength(0);
    expect(callsTo("ticketCharge.updateMany")).toHaveLength(0);
  });
});
