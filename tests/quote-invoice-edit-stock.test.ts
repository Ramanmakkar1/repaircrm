import { beforeEach, describe, expect, it, vi } from "vitest";

import { callsTo, handlers, resetDb } from "./helpers/db-mock";

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});
const { adjustForEdit, restockVoided } = await import("@/lib/inventory/returns");
const { db } = await import("@/lib/db");

/** A tiny shelf and ledger, so an edit, another edit and a void can be followed through. */
const world = { stock: 10, ledger: [] as { delta: number; reason: string }[], lowStockAt: 2 as number | null, serialized: false };
const at = (quantity: number) => (quantity ? [{ productId: "case", quantity }] : []);
const edit = (before: number, after: number, fromQuote = true) =>
  adjustForEdit(db, { shopId: "shop_1", userId: "u", number: 1042, fromQuote, before: at(before), after: at(after) });

beforeEach(() => {
  resetDb();
  Object.assign(world, { stock: 7, ledger: [{ delta: -3, reason: "Sold — quote #9 → invoice #1042" }], lowStockAt: 2, serialized: false });
  handlers["stockAdjustment.groupBy"] = (args) => {
    const end = (args.where as { reason: { endsWith: string } }).reason.endsWith;
    const rows = world.ledger.filter((row) => row.reason.endsWith(end));
    return rows.length ? [{ productId: "case", _sum: { delta: rows.reduce((sum, row) => sum + row.delta, 0) } }] : [];
  };
  handlers["product.findMany"] = () => (world.serialized ? [] : [{ id: "case", lowStockAt: world.lowStockAt, stockQty: world.stock }]);
  handlers["product.updateMany"] = (args) => {
    const { decrement = 0, increment = 0 } = (args.data as { stockQty: { decrement?: number; increment?: number } }).stockQty;
    world.stock += increment - decrement;
    return { count: 1 };
  };
  handlers["stockAdjustment.create"] = (args) => void world.ledger.push(args.data as never);
});

describe("editing the invoice a quote became", () => {
  it("moves only the difference, both ways, and a void afterwards puts back exactly what is out", async () => {
    await edit(3, 5);
    expect(world.stock).toBe(5);
    await edit(5, 1);
    expect(world.stock).toBe(9);
    await edit(1, 1);
    expect(callsTo("stockAdjustment.create")).toHaveLength(2);
    await restockVoided(db, { shopId: "shop_1", userId: "u", number: 1042 });
    expect(world.stock).toBe(10);
  });

  it("a line taken off comes back, and put on again goes out", async () => {
    await edit(3, 0);
    expect(world.stock).toBe(10);
    await edit(0, 2);
    expect(world.stock).toBe(8);
  });

  it("leaves the part the bench already used alone", async () => {
    world.ledger = [{ delta: -2, reason: "Sold — quote #9 → invoice #1042" }];
    world.stock = 7; // three on the quote: one of them went at the bench
    await edit(3, 1);
    expect(world.stock).toBe(9);
    await edit(1, 0);
    expect(world.stock).toBe(9);
  });

  it("never gives back what was never taken, nor touches ordinary invoices, services or serialized units", async () => {
    world.ledger = [];
    await edit(5, 1);
    expect(world.stock).toBe(7);
    await edit(1, 4, false);
    expect(world.stock).toBe(7);
    Object.assign(world, { lowStockAt: null, stock: 0 });
    await edit(1, 4);
    expect(world.stock).toBe(0);
    Object.assign(world, { lowStockAt: 2, serialized: true });
    await edit(1, 4);
    expect(world.stock).toBe(0);
  });

  it("reads and writes this shop only", async () => {
    await edit(3, 4);
    for (const path of ["stockAdjustment.groupBy", "product.findMany", "product.updateMany"]) expect(callsTo(path)[0].args.where).toMatchObject({ shopId: "shop_1" });
  });
});
