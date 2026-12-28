import { beforeEach, describe, expect, it, vi } from "vitest";

import { calls, callsTo, handlers, resetDb } from "./helpers/db-mock";

/**
 * MULTI-TENANCY for parts suppliers (lib/db.ts rules).
 *
 * Every query the supplier code issues is recorded and checked: reads and
 * bulk writes carry the SESSION's shopId in `where`, creates carry it in
 * `data`, and an update/delete by primary key only follows a scoped read.
 * Ids from another shop come back as "not found", never as that shop's row.
 */

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn(), notFound: vi.fn() }));
const session = { shopId: "shop_1", userId: "user_1", role: "OWNER", name: "Owner" };
vi.mock("@/lib/auth", () => ({
  requireUser: vi.fn(async () => session),
  requireRole: vi.fn(async () => session),
}));
vi.mock("@/lib/audit", () => ({ audit: vi.fn(async () => {}) }));
vi.mock("@/lib/comms/drivers", () => ({ deliverEmail: vi.fn(async () => "sent") }));

process.env.AUTH_SECRET = "tenancy-test-secret-tenancy-test-secret";

const service = await import("@/lib/suppliers/service");
const { loadReorderPlan } = await import("@/lib/suppliers/reorder-data");
const findPart = await import("@/app/(app)/inventory/find-part/actions");
const settings = await import("@/app/(app)/settings/integrations/suppliers/actions");
const reorder = await import("@/app/(app)/inventory/reorder/actions");
const { sealCredentials } = await import("@/lib/suppliers/secrets");

const SHOP = "shop_1";

/** Rows reached only through a parent read with the shopId first. */
const SCOPED_BY_PARENT = new Set(["purchaseOrderLine.create", "purchaseOrderLine.createMany", "estimateLine.create"]);
/** Writes whose row carries its shopId in `data`. */
const CREATES = /\.(create)$/;

function expectEveryQueryScoped(shopId: string): void {
  expect(calls.length).toBeGreaterThan(0);
  for (const call of calls) {
    if (call.path === "$transaction" || call.path === "$queryRaw") continue;
    if (SCOPED_BY_PARENT.has(call.path)) continue;
    if (/\.(update|delete)$/.test(call.path)) {
      expect(Object.keys((call.args.where ?? {}) as object), call.path).toEqual(["id"]);
      continue;
    }
    if (call.path === "supplierPart.createMany") {
      for (const row of call.args.data as { shopId: string }[]) expect(row.shopId).toBe(shopId);
      continue;
    }
    const bag = (CREATES.test(call.path) ? call.args.data : call.args.where) as Record<string, unknown> | undefined;
    expect(bag?.shopId, `${call.path} is not scoped: ${JSON.stringify(call.args)}`).toBe(shopId);
  }
}

const PART = {
  id: "sp_1",
  supplierSku: "MS-1",
  name: "iPhone 13 OLED",
  brand: null,
  category: null,
  priceCents: 5295,
  stockQty: 3,
  inStock: true,
  upc: null,
  url: null,
  imageUrl: null,
  seenAt: new Date("2026-12-14T10:00:00Z"),
  connection: { id: "sc_1", vendorId: "v_ms", vendor: { id: "v_ms", name: "MobileSentrix", active: true } },
};

beforeEach(() => {
  resetDb();
  session.role = "OWNER";
  handlers["$queryRaw"] = () => [];
});

describe("search", () => {
  it("searches only this shop's connections and catalogue, and marks this shop's matching products", async () => {
    handlers["supplierConnection.findMany"] = () => [
      { id: "sc_1", driver: "generic", credentials: null, settings: {}, vendorId: "v_ig", vendor: { name: "Injured Gadgets" } },
    ];
    handlers["supplierPart.findMany"] = (args) =>
      (args.select as Record<string, unknown>).name
        ? [{ ...PART, connection: undefined }]
        : [{ id: "sp_1", supplierSku: "MS-1", seenAt: PART.seenAt }];
    handlers["product.findMany"] = () => [{ id: "p_1", name: "OLED", stockQty: 2, vendorId: "v_ig", vendorSku: "MS-1", sku: null }];

    const result = await service.searchSupplierParts(SHOP, "iphone oled");
    expect(result.results).toHaveLength(1);
    expect(result.results[0]).toMatchObject({ partId: "sp_1", vendorName: "Injured Gadgets", product: { id: "p_1", stockQty: 2 } });
    expectEveryQueryScoped(SHOP);
    expect(whereConnection("supplierPart.findMany")).toBe("sc_1");
  });

  it("remembers live answers under this shop (update scoped, create carrying shopId)", async () => {
    const sealed = await sealCredentials({ consumerKey: "a", consumerSecret: "b", accessToken: "c", accessTokenSecret: "d" });
    handlers["supplierConnection.findMany"] = () => [
      { id: "sc_ms", driver: "mobilesentrix", credentials: sealed, settings: {}, vendorId: "v_ms", vendor: { name: "MobileSentrix" } },
    ];
    handlers["supplierPart.updateMany"] = () => ({ count: 0 });
    handlers["supplierPart.create"] = () => ({ id: "sp_new" });
    handlers["supplierPart.findMany"] = () => [{ id: "sp_new", supplierSku: "107082012345", seenAt: new Date() }];
    handlers["product.findMany"] = () => [];
    const fetcher = (async () =>
      new Response(JSON.stringify({ 1: { sku: "107082012345", name: "OLED iPhone 13", price: "52.95", is_in_stock: "1" } }))) as unknown as typeof fetch;

    const result = await service.searchSupplierParts(SHOP, "oled", { fetcher });
    expect(result.results[0]).toMatchObject({ partId: "sp_new", live: true });
    expect(callsTo("supplierPart.create")[0].args.data).toMatchObject({ shopId: SHOP, connectionId: "sc_ms" });
    expectEveryQueryScoped(SHOP);
  });

  it("hides supplier prices from anyone but the owner", async () => {
    session.role = "FRONT_DESK";
    handlers["supplierConnection.findMany"] = () => [
      { id: "sc_1", driver: "generic", credentials: null, settings: {}, vendorId: "v_ig", vendor: { name: "IG" } },
    ];
    handlers["supplierPart.findMany"] = (args) =>
      (args.select as Record<string, unknown>).name ? [{ ...PART }] : [{ id: "sp_1", supplierSku: "MS-1", seenAt: PART.seenAt }];
    handlers["product.findMany"] = () => [];
    const result = await findPart.searchPartsAction("oled");
    expect(result.showCost).toBe(false);
    expect(result.results[0].offer.priceCents).toBeNull();
  });
});

function whereConnection(path: string): unknown {
  return (callsTo(path)[0].args.where as Record<string, unknown>).connectionId;
}

describe("adding a supplier part", () => {
  it("to a purchase order: scoped part read, this shop's draft, line under it", async () => {
    handlers["supplierPart.findFirst"] = () => PART;
    handlers["product.findFirst"] = () => null;
    handlers["purchaseOrder.findFirst"] = () => ({ id: "po_1", number: 9, _count: { lines: 2 } });
    handlers["purchaseOrderLine.create"] = () => ({ id: "pol_1" });

    const result = await findPart.addPartToPoAction({ partId: "sp_1", quantity: 3 });
    expect(result).toMatchObject({ ok: true, href: "/inventory/purchase-orders/po_1" });
    expect(callsTo("purchaseOrderLine.create")[0].args.data).toEqual({
      purchaseOrderId: "po_1",
      productId: null,
      description: "iPhone 13 OLED",
      quantity: 3,
      unitCostCents: 5295,
      supplierSku: "MS-1",
      sortOrder: 2,
    });
    expectEveryQueryScoped(SHOP);
  });

  it("another shop's part id is simply not found", async () => {
    handlers["supplierPart.findFirst"] = () => null;
    expect(await findPart.addPartToPoAction({ partId: "sp_other", quantity: 1 })).toEqual({
      ok: false,
      error: "That part is no longer in the supplier list.",
    });
    expect(callsTo("supplierPart.findFirst")[0].args.where).toEqual({ id: "sp_other", shopId: SHOP });
  });

  it("to a repair: ticket read with the shopId, part order and charge written for this shop", async () => {
    session.role = "FRONT_DESK";
    handlers["supplierPart.findFirst"] = () => PART;
    handlers["ticket.findFirst"] = () => ({ id: "t_1", number: 1201 });
    handlers["product.findFirst"] = () => null;
    handlers["partOrder.create"] = () => ({ id: "po_part" });
    handlers["ticketCharge.create"] = () => ({ id: "ch_1" });

    const result = await findPart.addPartToTicketAction({ partId: "sp_1", ticketId: "t_1", quantity: 1, chargeCents: 12900 });
    expect(result).toMatchObject({ ok: true });
    expect(callsTo("partOrder.create")[0].args.data).toMatchObject({ shopId: SHOP, ticketId: "t_1", vendorId: "v_ms", status: "NEEDED", costCents: 5295 });
    expect(callsTo("ticketCharge.create")[0].args.data).toMatchObject({ shopId: SHOP, productId: null, unitPriceCents: 12900 });
    expectEveryQueryScoped(SHOP);
  });

  it("a technician cannot add a customer charge", async () => {
    session.role = "TECHNICIAN";
    const result = await findPart.addPartToTicketAction({ partId: "sp_1", ticketId: "t_1", quantity: 1, chargeCents: 100 });
    expect(result.ok).toBe(false);
    expect(calls).toHaveLength(0);
  });

  it("to stock: creates the product for this shop with supplier, SKU and cost", async () => {
    handlers["supplierPart.findFirst"] = () => PART;
    handlers["product.findFirst"] = () => null;
    handlers["product.create"] = () => ({ id: "p_new" });
    const result = await findPart.addPartToStockAction({ partId: "sp_1", sellPriceCents: 12900 });
    expect(result).toMatchObject({ ok: true, href: "/inventory/p_new" });
    expect(callsTo("product.create")[0].args.data).toMatchObject({
      shopId: SHOP,
      vendorId: "v_ms",
      vendorSku: "MS-1",
      costCents: 5295,
      priceCents: 12900,
      stockQty: 0,
    });
    expectEveryQueryScoped(SHOP);
  });

  it("only owners touch stock and orders", async () => {
    session.role = "FRONT_DESK";
    expect((await findPart.addPartToStockAction({ partId: "sp_1" })).ok).toBe(false);
    expect((await findPart.addPartToPoAction({ partId: "sp_1", quantity: 1 })).ok).toBe(false);
    expect(calls).toHaveLength(0);
  });

  it("to an estimate: refuses a converted one", async () => {
    handlers["supplierPart.findFirst"] = () => PART;
    handlers["estimate.findFirst"] = () => ({ id: "e_1", number: 5, status: "CONVERTED", _count: { lines: 0 } });
    const result = await findPart.addPartToEstimateAction({ partId: "sp_1", estimateId: "e_1", quantity: 1, unitPriceCents: 100 });
    expect(result.ok).toBe(false);
    expect(callsTo("estimateLine.create")).toHaveLength(0);
    expectEveryQueryScoped(SHOP);
  });
});

describe("catalogue import and settings", () => {
  it("replaces only this shop's connection catalogue, every row stamped with the shopId", async () => {
    handlers["supplierConnection.findFirst"] = () => ({ id: "sc_1", settings: {} });
    handlers["supplierPart.deleteMany"] = () => ({ count: 4 });
    handlers["supplierPart.createMany"] = () => ({ count: 1 });
    handlers["supplierConnection.update"] = () => ({});
    const result = await service.replaceCatalogue(
      SHOP,
      "sc_1",
      { offers: [{ ...PART, id: undefined } as never], rows: 1, skipped: [] },
      "upload",
    );
    expect(result).toEqual({ imported: 1, skipped: 0 });
    expect(callsTo("supplierPart.deleteMany")[0].args.where).toEqual({ shopId: SHOP, connectionId: "sc_1" });
    expectEveryQueryScoped(SHOP);
  });

  it("refuses to import into another shop's connection", async () => {
    handlers["supplierConnection.findFirst"] = () => null;
    await expect(service.replaceCatalogue(SHOP, "sc_other", { offers: [], rows: 0, skipped: [] }, "upload")).rejects.toThrow(/not connected/);
    expect(callsTo("supplierPart.deleteMany")).toHaveLength(0);
  });

  it("connects a preset under the session's shop, ignoring a shopId in the input", async () => {
    handlers["vendor.findFirst"] = () => null;
    handlers["vendor.create"] = () => ({ id: "v_new", name: "MobileSentrix", email: null });
    handlers["supplierConnection.findFirst"] = () => null;
    handlers["supplierConnection.create"] = () => ({ id: "sc_new" });
    handlers["vendor.updateMany"] = () => ({ count: 1 });

    const result = await settings.connectSupplierAction({
      driver: "mobilesentrix",
      shopId: "shop_2",
      orderEmail: "orders@ms.test",
      credentials: { consumerKey: "ck", consumerSecret: "plain-consumer-secret" },
    });
    expect(result).toEqual({ ok: true, id: "sc_new" });
    const created = callsTo("supplierConnection.create")[0].args.data as Record<string, unknown>;
    expect(created).toMatchObject({ shopId: SHOP, vendorId: "v_new", driver: "mobilesentrix" });
    expect(String(created.credentials)).toMatch(/^v1\./);
    expect(String(created.credentials)).not.toContain("plain-consumer-secret");
    expectEveryQueryScoped(SHOP);
  });

  it("will not disconnect another shop's supplier", async () => {
    handlers["supplierConnection.findFirst"] = () => null;
    expect(await settings.disconnectSupplierAction("sc_other")).toEqual({ ok: false, error: "That supplier is not connected." });
    expect(callsTo("supplierConnection.findFirst")[0].args.where).toEqual({ id: "sc_other", shopId: SHOP });
    expect(callsTo("supplierPart.deleteMany")).toHaveLength(0);
  });

  it("settings are owner only", async () => {
    session.role = "FRONT_DESK";
    expect(await settings.connectSupplierAction({ driver: "generic", vendorName: "X" })).toEqual({ ok: false, error: "Only an owner can manage suppliers." });
    expect(calls).toHaveLength(0);
  });
});

describe("reorder → draft purchase orders", () => {
  function stubPlan() {
    handlers["product.findMany"] = () => [
      {
        id: "p_1",
        name: "iPhone 13 OLED",
        sku: null,
        upc: null,
        vendorSku: "MS-1",
        vendorId: "v_ms",
        vendor: { id: "v_ms", name: "MobileSentrix", active: true },
        stockQty: 0,
        lowStockAt: 2,
        reorderQty: 4,
        costCents: 5000,
      },
    ];
    handlers["purchaseOrderLine.findMany"] = () => [];
    handlers["supplierPart.findMany"] = () => [
      { ...PART, connection: { vendorId: "v_ms", vendor: { name: "MobileSentrix" } } },
    ];
  }

  it("reads low stock, open lines and offers for this shop only", async () => {
    stubPlan();
    const plan = await loadReorderPlan(SHOP);
    expect(plan.items[0]).toMatchObject({ productId: "p_1", chosenVendorId: "v_ms", quantity: 4 });
    // PurchaseOrderLine has no shopId: it is filtered through its order.
    expect(callsTo("purchaseOrderLine.findMany")[0].args.where).toMatchObject({ purchaseOrder: { shopId: SHOP } });
    expect(callsTo("supplierPart.findMany")[0].args.where).toMatchObject({ shopId: SHOP, connection: { shopId: SHOP } });
  });

  it("writes one draft per supplier with today's price and the supplier SKU", async () => {
    stubPlan();
    handlers["purchaseOrder.findMany"] = () => [];
    handlers["purchaseOrder.aggregate"] = () => ({ _max: { number: 10 } });
    handlers["purchaseOrder.create"] = () => ({ id: "po_new", number: 11, vendorId: "v_ms", _count: { lines: 0 } });
    handlers["purchaseOrderLine.createMany"] = () => ({ count: 1 });

    const result = await reorder.createReorderDraftsAction([
      { productId: "p_1", vendorId: "v_ms", quantity: 6 },
      { productId: "p_someone_elses", vendorId: "v_ms", quantity: 1 },
    ]);
    expect(result).toEqual({ ok: true, orders: [{ id: "po_new", number: 11, vendorName: "MobileSentrix", lines: 1 }] });
    expect(callsTo("purchaseOrderLine.createMany")[0].args.data).toEqual([
      { purchaseOrderId: "po_new", productId: "p_1", description: "iPhone 13 OLED", quantity: 6, unitCostCents: 5295, supplierSku: "MS-1", sortOrder: 0 },
    ]);
    expect(callsTo("purchaseOrder.create")[0].args.data).toMatchObject({ shopId: SHOP, vendorId: "v_ms", status: "DRAFT" });
  });
});
