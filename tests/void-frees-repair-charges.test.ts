import { beforeEach, describe, expect, it, vi } from "vitest";

import { callsTo, handlers, resetDb } from "./helpers/db-mock";

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));
const auth = vi.hoisted(() => ({ role: "OWNER" }));
vi.mock("@/lib/auth", () => ({
  requireUser: vi.fn(async () => ({ userId: "user_1", shopId: "shop_1", role: auth.role, name: "Olive" })),
}));
vi.mock("@/lib/audit", () => ({ audit: vi.fn(async () => {}) }));
vi.mock("@/lib/events", () => ({ emitInvoiceEvent: vi.fn(async () => {}), emitPaymentEvent: vi.fn(async () => {}) }));
vi.mock("@/lib/serials", () => ({
  SerialError: class SerialError extends Error {},
  markInvoiceSerialsSold: vi.fn(async () => []),
  releaseInvoiceSerials: vi.fn(async () => []),
  syncSerializedStock: vi.fn(async () => {}),
}));

const { voidInvoiceAction } = await import("@/app/(app)/invoices/actions");

/**
 * Owner decision (Dec 2026): voiding a repair's invoice puts the repair's parts
 * and labour charges back to "not billed", so a fresh invoice can bill them.
 */

function form(id: string): FormData {
  const data = new FormData();
  data.set("id", id);
  return data;
}

function invoiceRow(overrides: Record<string, unknown> = {}) {
  return { id: "inv_1", number: 1020, status: "SENT", ticketId: "t1", _count: { payments: 0 }, ...overrides };
}

beforeEach(() => {
  resetDb();
  auth.role = "OWNER";
  handlers["invoice.update"] = () => ({});
  handlers["$queryRaw"] = () => [{ id: "inv_1" }];
  handlers["stockAdjustment.groupBy"] = () => [];
  handlers["timeEntry.updateMany"] = () => ({ count: 0 });
  handlers["ticketCharge.updateMany"] = () => ({ count: 2 });
});

describe("voiding an invoice frees the repair's charges", () => {
  it("un-bills exactly this invoice's charges, scoped to the shop", async () => {
    handlers["invoice.findFirst"] = () => invoiceRow();
    await voidInvoiceAction(form("inv_1"));

    const [release] = callsTo("ticketCharge.updateMany");
    expect(release?.args).toEqual({
      where: { invoiceId: "inv_1", shopId: "shop_1" },
      data: { invoiceId: null },
    });
    expect(callsTo("invoice.update")[0]?.args.data).toMatchObject({ status: "VOID" });
  });

  it("leaves charges alone when the void is refused", async () => {
    handlers["invoice.findFirst"] = () => invoiceRow({ _count: { payments: 1 } });
    await voidInvoiceAction(form("inv_1"));
    expect(callsTo("ticketCharge.updateMany")).toEqual([]);

    resetDb();
    handlers["invoice.findFirst"] = () => invoiceRow({ status: "VOID" });
    await voidInvoiceAction(form("inv_1"));
    expect(callsTo("ticketCharge.updateMany")).toEqual([]);
  });

  it("puts back the counted stock a quote took out, once, in this shop", async () => {
    handlers["invoice.findFirst"] = () => invoiceRow();
    handlers["stockAdjustment.groupBy"] = () => [{ productId: "p1", _sum: { delta: -3 } }, { productId: "p2", _sum: { delta: 0 } }];
    handlers["product.updateMany"] = () => ({ count: 1 });
    handlers["stockAdjustment.create"] = () => ({});
    await voidInvoiceAction(form("inv_1"));
    expect(callsTo("stockAdjustment.groupBy")[0].args.where).toMatchObject({ shopId: "shop_1", reason: { endsWith: "→ invoice #1020" } });
    expect(callsTo("product.updateMany").map((call) => call.args)).toEqual([{ where: { id: "p1", shopId: "shop_1" }, data: { stockQty: { increment: 3 } } }]);

    // A second press finds it already void under the lock.
    let reads = 0;
    handlers["invoice.findFirst"] = () => invoiceRow({ status: reads++ === 0 ? "SENT" : "VOID" });
    await voidInvoiceAction(form("inv_1"));
    expect(callsTo("product.updateMany")).toHaveLength(1);
  });

  it("only the owner can void", async () => {
    auth.role = "FRONT_DESK";
    handlers["invoice.findFirst"] = () => invoiceRow();
    await voidInvoiceAction(form("inv_1"));
    expect(callsTo("ticketCharge.updateMany")).toEqual([]);
    expect(callsTo("invoice.update")).toEqual([]);
  });
});
