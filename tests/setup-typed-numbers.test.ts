import { beforeEach, describe, expect, it, vi } from "vitest";

import { callsTo, dataOf, handlers, resetDb } from "./helpers/db-mock";

/**
 * Shop setup reads prices and the tax rate as typed. Before, `parseCents` and
 * `parseBps` turned a blank or "abc" into $0.00 / 0% without a word, and a bad
 * price on one starter item could still let the others in.
 */

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({
  requireUser: vi.fn(async () => ({ userId: "user_1", shopId: "shop_1", role: "OWNER", name: "Owner" })),
}));
vi.mock("@/lib/session", () => ({ setSessionCookie: vi.fn() }));
// Step 2's invite lives in settings; not exercised here.
vi.mock("@/app/(app)/settings/actions", () => ({ inviteUserAction: vi.fn() }));

const { createStarterItemsAction, saveShopBasicsAction } = await import("@/app/(app)/setup/actions");
const { setSessionCookie } = await import("@/lib/session");

beforeEach(() => resetDb());

describe("createStarterItemsAction", () => {
  const good = (name: string, price: string) => ({ name, price, taxable: true });

  it("checks every row before saving any: a bad fourth price saves nothing", async () => {
    handlers["product.createMany"] = () => ({ count: 4 });
    const result = await createStarterItemsAction([
      good("Screen repair", "129"),
      good("Battery", "79"),
      good("Diagnostic", "0"),
      good("Charging port", "abc"),
    ]);

    expect(result).toEqual({ ok: false, error: "For “Charging port”: enter the price as a number, like 189.00." });
    expect(callsTo("product.createMany")).toHaveLength(0);
  });

  it("does not silently drop a priced row that has no name", async () => {
    const result = await createStarterItemsAction([good("", "129")]);
    expect(result).toEqual({ ok: false, error: "Give the item priced 129 a name, or clear its price." });
    expect(callsTo("product.createMany")).toHaveLength(0);
  });

  it("asks for a missing price by the item's name", async () => {
    const result = await createStarterItemsAction([good("Screen repair", "")]);
    expect(result).toEqual({ ok: false, error: "Enter a price for “Screen repair”. Type 0 if it's free." });
  });

  it("saves the whole list in one go when every price is a number, ignoring empty rows", async () => {
    handlers["product.createMany"] = () => ({ count: 2 });
    handlers["shop.findUnique"] = () => ({ settings: null });
    handlers["shop.update"] = () => ({});
    const result = await createStarterItemsAction([good("Screen repair", "$1,299.99"), good("", ""), good("Free check", "0")]);

    expect(result).toMatchObject({ ok: true });
    const rows = dataOf("product.createMany") as unknown as { name: string; priceCents: number }[];
    expect(rows.map((row) => [row.name, row.priceCents])).toEqual([
      ["Screen repair", 129_999],
      ["Free check", 0],
    ]);
  });
});

describe("saveShopBasicsAction: the tax rate", () => {
  const basics = (taxRate: string) => ({ name: "Fix It", phone: "", address1: "", city: "", state: "", postalCode: "", taxRate });

  it("refuses words and trailing junk instead of saving 0% or a guess", async () => {
    expect(await saveShopBasicsAction(basics("abc"))).toEqual({ ok: false, error: "Enter the tax rate as a number, like 8.25." });
    expect(await saveShopBasicsAction(basics("8.25abc"))).toEqual({ ok: false, error: "Enter the tax rate as a number, like 8.25." });
    expect(callsTo("shop.update")).toHaveLength(0);
  });

  it("still saves a blank rate as no tax, and a typed one as basis points", async () => {
    handlers["shop.update"] = () => ({});
    expect(await saveShopBasicsAction(basics(""))).toEqual({ ok: true });
    expect(dataOf("shop.update").taxRateBps).toBe(0);

    resetDb();
    handlers["shop.update"] = () => ({});
    expect(await saveShopBasicsAction(basics("8.25%"))).toEqual({ ok: true });
    expect(dataOf("shop.update").taxRateBps).toBe(825);
  });
});

describe("saveShopBasicsAction: the owner's name", () => {
  it("re-issues the session cookie so the shell shows the new name at once", async () => {
    handlers["shop.update"] = () => ({});
    handlers["user.update"] = () => ({ id: "user_1", shopId: "shop_1", role: "OWNER", name: "Quinn Owner", email: "q@x.test", passwordChangedAt: null });
    const result = await saveShopBasicsAction({ name: "Fix It", phone: "", address1: "", city: "", state: "", postalCode: "", taxRate: "", ownerName: "Quinn Owner" });
    expect(result).toEqual({ ok: true });
    expect(setSessionCookie).toHaveBeenCalledWith(expect.objectContaining({ userId: "user_1", name: "Quinn Owner", pv: 0 }));
  });
});
