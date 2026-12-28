import { beforeEach, describe, expect, it, vi } from "vitest";

import { callsTo, handlers, resetDb } from "./helpers/db-mock";

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});
const deliverEmail = vi.fn(async (message: unknown) => {
  void message;
  return "sent";
});
vi.mock("@/lib/comms/drivers", () => ({ deliverEmail: (message: unknown) => deliverEmail(message) }));

const { purchaseOrderCsv, purchaseOrderEmail, purchaseOrderPdf, poTotalsOf } = await import("@/lib/suppliers/po-document");
const { sendPurchaseOrder } = await import("@/lib/suppliers/service");

import type { PurchaseOrderDoc } from "@/lib/suppliers/types";

const DOC: PurchaseOrderDoc = {
  number: 42,
  createdAt: new Date("2026-12-14T15:00:00Z"),
  expectedAt: new Date("2026-12-18T00:00:00Z"),
  notes: "Ship UPS ground — leave at the back door (rear entrance).",
  shippingCents: 1500,
  shop: { name: "Fix It Phones", phone: "555-0100", email: "owner@fixit.test", lines: ["1 Main St", "Austin, TX 78701"] },
  vendor: { name: "MobileSentrix", accountNumber: "MS-778" },
  lines: [
    { sku: "107082012345", description: "OLED Assembly iPhone 13", quantity: 2, unitCostCents: 5295 },
    { sku: "", description: "=HYPERLINK(\"http://evil\")", quantity: 1, unitCostCents: 100 },
  ],
};

describe("purchase order documents", () => {
  it("totals lines and shipping", () => {
    expect(poTotalsOf(DOC)).toEqual({ subtotalCents: 10690, shippingCents: 1500, totalCents: 12190 });
  });

  it("writes a CSV with SKU first and formula cells made inert", () => {
    const csv = purchaseOrderCsv(DOC);
    const rows = csv.trim().split("\r\n");
    expect(rows[0]).toBe("SKU,Description,Quantity,Unit cost,Line total");
    expect(rows[1]).toBe("107082012345,OLED Assembly iPhone 13,2,52.95,105.90");
    expect(rows[2].startsWith(`,"'=HYPERLINK`)).toBe(true);
  });

  it("writes a valid PDF whose cross-reference table points at each object", () => {
    const bytes = purchaseOrderPdf(DOC);
    const text = new TextDecoder("latin1").decode(bytes);
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text.trimEnd().endsWith("%%EOF")).toBe(true);
    expect(text).toContain("(PO #42) Tj");
    expect(text).toContain("(MobileSentrix) Tj");
    // The em dash is replaced and the parentheses escaped, so the stream stays valid.
    expect(text).toContain("Ship UPS ground - leave at the back door \\(rear entrance\\).");

    const startxref = Number(text.match(/startxref\n(\d+)/)?.[1]);
    expect(text.slice(startxref, startxref + 4)).toBe("xref");
    const offsets = [...text.slice(startxref).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
    expect(offsets.length).toBeGreaterThan(5);
    offsets.forEach((offset, index) => {
      expect(text.slice(offset, offset + 12)).toMatch(new RegExp(`^${index + 1} 0 obj`));
    });
  });

  it("starts a new page for a long order, and numbers the pages", () => {
    const long = { ...DOC, lines: Array.from({ length: 80 }, (_, i) => ({ sku: `S-${i}`, description: `Part ${i}`, quantity: 1, unitCostCents: 100 })) };
    const text = new TextDecoder("latin1").decode(purchaseOrderPdf(long));
    expect(text).toMatch(/\/Count [2-9]/);
    expect(text).toContain("(Page 1 of ");
  });

  it("attaches the PDF and CSV to the order email", () => {
    const email = purchaseOrderEmail(DOC);
    expect(email.subject).toBe("Purchase Order #42 - Fix It Phones");
    expect(email.attachments.map((a) => [a.filename, a.contentType])).toEqual([
      ["PO-42.pdf", "application/pdf"],
      ["PO-42.csv", "text/csv"],
    ]);
    expect(email.html).not.toContain("<script");
    expect(email.html).toContain("&quot;http://evil&quot;");
  });
});

describe("sendPurchaseOrder: the email fallback", () => {
  function order(overrides: Record<string, unknown> = {}) {
    return {
      id: "po_1",
      status: "DRAFT",
      number: 42,
      notes: null,
      shippingCents: 0,
      createdAt: new Date("2026-12-14T15:00:00Z"),
      expectedAt: null,
      vendorId: "v_ms",
      vendor: {
        name: "MobileSentrix",
        email: "sales@vendor.test",
        accountNumber: null,
        supplierConnection: {
          id: "sc_1",
          driver: "mobilesentrix",
          credentials: null,
          settings: { orderEmail: "orders@vendor.test" },
          status: "connected",
        },
      },
      lines: [
        { description: "OLED", quantity: 2, unitCostCents: 5295, supplierSku: "107082012345", product: { vendorSku: "OLD-SKU", sku: "X" } },
        { description: "Glue", quantity: 1, unitCostCents: 300, supplierSku: null, product: { vendorSku: null, sku: "GLUE" } },
      ],
      ...overrides,
    };
  }

  beforeEach(() => {
    resetDb();
    deliverEmail.mockClear();
    handlers["shop.findFirst"] = () => ({ name: "Fix It", phone: null, email: null, address1: null, address2: null, city: null, state: null, postalCode: null });
    handlers["purchaseOrder.updateMany"] = () => ({ count: 1 });
  });

  it("sends to the supplier's order desk with both files, and stamps it for this shop only", async () => {
    handlers["purchaseOrder.findFirst"] = () => order();
    const outcome = await sendPurchaseOrder("shop_1", "po_1");
    expect(outcome).toEqual({ ok: true, via: "email", to: "orders@vendor.test" });

    const sent = deliverEmail.mock.calls[0][0] as { to: string; text: string; attachments: { filename: string }[] };
    expect(sent.to).toBe("orders@vendor.test");
    expect(sent.attachments.map((a) => a.filename)).toEqual(["PO-42.pdf", "PO-42.csv"]);
    // The line's supplier SKU wins over the product's old one; a plain line falls back to the shop SKU.
    expect(sent.text).toContain("[107082012345]");
    expect(sent.text).not.toContain("OLD-SKU");
    expect(sent.text).toContain("[GLUE]");

    expect(callsTo("purchaseOrder.findFirst")[0].args.where).toEqual({ id: "po_1", shopId: "shop_1" });
    expect(callsTo("purchaseOrder.updateMany")[0].args).toMatchObject({
      where: { id: "po_1", shopId: "shop_1" },
      data: { sentVia: "email" },
    });
  });

  it("falls back to the vendor's own email when no order desk is set", async () => {
    handlers["purchaseOrder.findFirst"] = () =>
      order({ vendor: { name: "Parts Co", email: "hello@parts.test", accountNumber: null, supplierConnection: null } });
    expect(await sendPurchaseOrder("shop_1", "po_1")).toMatchObject({ ok: true, to: "hello@parts.test" });
  });

  it("refuses without an address, and does not stamp a failed send", async () => {
    handlers["purchaseOrder.findFirst"] = () =>
      order({ vendor: { name: "Parts Co", email: null, accountNumber: null, supplierConnection: null } });
    expect(await sendPurchaseOrder("shop_1", "po_1")).toEqual({ ok: false, error: "Parts Co has no email address for orders." });

    handlers["purchaseOrder.findFirst"] = () => order();
    deliverEmail.mockResolvedValueOnce("failed: SMTP down");
    expect(await sendPurchaseOrder("shop_1", "po_1")).toEqual({ ok: false, error: "Could not send: SMTP down" });
    expect(callsTo("purchaseOrder.updateMany")).toHaveLength(0);
  });

  it("makes a sent draft Ordered, as Place order does, and only a draft of this shop", async () => {
    handlers["purchaseOrder.findFirst"] = () => order();
    await sendPurchaseOrder("shop_1", "po_1");
    const placed = callsTo("purchaseOrder.updateMany")[1].args;
    expect(placed).toEqual({
      where: { id: "po_1", shopId: "shop_1", status: "DRAFT" },
      data: { status: "ORDERED", orderedAt: expect.any(Date) },
    });
  });

  it("claims nothing when email is switched off", async () => {
    handlers["purchaseOrder.findFirst"] = () => order();
    deliverEmail.mockResolvedValueOnce("logged");
    const outcome = await sendPurchaseOrder("shop_1", "po_1");
    expect(outcome).toMatchObject({ ok: false, error: expect.stringContaining("was not sent") });
    expect(callsTo("purchaseOrder.updateMany")).toHaveLength(0);
  });

  it("never sends a canceled order", async () => {
    handlers["purchaseOrder.findFirst"] = () => order({ status: "CANCELED" });
    expect(await sendPurchaseOrder("shop_1", "po_1")).toMatchObject({ ok: false });
    expect(deliverEmail).not.toHaveBeenCalled();
  });

  it("answers 'not found' for another shop's order", async () => {
    handlers["purchaseOrder.findFirst"] = () => null;
    expect(await sendPurchaseOrder("shop_2", "po_1")).toEqual({ ok: false, error: "Purchase order not found." });
    expect(deliverEmail).not.toHaveBeenCalled();
  });
});
