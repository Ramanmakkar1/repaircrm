import { beforeEach, describe, expect, it, vi } from "vitest";

import { callsTo, handlers, resetDb } from "./helpers/db-mock";

/** Saved cards and the reader location belong to the Stripe account they were made on. */

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});
const stripeFetch = vi.hoisted(() => vi.fn());
vi.mock("@/lib/payments/stripe", async (original) => ({ ...(await original<object>()), stripeFetch }));

const { saveConnection, clearConnection, clearConnectionByAccount } = await import("@/lib/payments/connect");
const { ensureStripeCustomer, chargeCardOnFile, removeCardOnFile } = await import("@/lib/payments/card-on-file");
const { ensureTerminalLocation, readTerminalLocationId } = await import("@/lib/payments/terminal");

let shop: { stripeAccountId: string | null; settings: Record<string, unknown> | null };
const dropped = () => (callsTo("$executeRaw")[0].args.values as unknown[])[0];

beforeEach(() => {
  resetDb();
  stripeFetch.mockReset();
  vi.stubEnv("PAYMENTS_DRIVER", "stripe");
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
  shop = { stripeAccountId: null, settings: null };
  handlers["shop.findUnique"] = () => shop;
  handlers["shop.updateMany"] = () => ({ count: 1 });
  handlers["$executeRaw"] = () => 1;
  handlers["$queryRaw"] = () => [];
  handlers["customer.updateMany"] = () => ({ count: 1 });
  handlers["customer.findFirst"] = () => ({ id: "c1", firstName: "A", lastName: "B", stripeCustomerId: "cus_old", stripePaymentMethodId: "pm_old" });
});

describe("connecting an account", () => {
  it.each([
    ["straight over the old one", { stripeAccountId: "acct_old", settings: {} }],
    ["after disconnecting the old one", { stripeAccountId: null, settings: { stripePreviousAccountId: "acct_old" } }],
    ["for the first time, after the platform's own key", { stripeAccountId: null, settings: null }],
  ])("a different one %s forgets this shop's saved cards and reader location, and no customer", async (_, before) => {
    shop = before;
    await saveConnection("shop_1", "acct_new");
    expect(dropped()).toEqual(["stripePreviousAccountId", "stripeTerminalLocationId"]);
    const { where, data } = callsTo("customer.updateMany")[0].args;
    expect(where).toMatchObject({ shopId: "shop_1" });
    expect(data).toEqual({ stripeCustomerId: null, stripePaymentMethodId: null, cardBrand: null, cardLast4: null, cardExpMonth: null, cardExpYear: null });
  });

  it("the same one again keeps them", async () => {
    shop = { stripeAccountId: null, settings: { stripePreviousAccountId: "acct_old", stripeTerminalLocationId: "tml_1" } };
    await saveConnection("shop_1", "acct_old");
    expect(dropped()).toEqual(["stripePreviousAccountId"]);
    expect(callsTo("customer.updateMany")).toEqual([]);
  });
});

describe("while disconnected", () => {
  beforeEach(() => {
    shop = { stripeAccountId: null, settings: { stripePreviousAccountId: "acct_old", stripeTerminalLocationId: "tml_1" } };
  });

  it("nothing of the old account is sent to Stripe", async () => {
    expect(readTerminalLocationId(shop.settings as never)).toBeNull();
    expect(await ensureTerminalLocation("shop_1")).toMatchObject({ ok: false });
    expect(await ensureStripeCustomer("shop_1", "c1")).toMatchObject({ ok: false, reason: expect.stringContaining("Stripe was disconnected") });
    handlers["invoice.findFirst"] = () => ({
      id: "inv_1", status: "SENT", taxRateBps: 0, payments: [], refunds: [],
      lines: [{ quantity: 1, unitPriceCents: 5000, taxable: false }],
      customer: { id: "c1", stripeCustomerId: "cus_old", stripePaymentMethodId: "pm_old", cardLast4: "4242" },
    });
    expect(await chargeCardOnFile({ shopId: "shop_1", invoiceId: "inv_1" })).toMatchObject({ ok: false, reason: expect.stringContaining("Stripe was disconnected") });
    expect(await removeCardOnFile("shop_1", "c1")).toEqual({ ok: true });
    expect(stripeFetch).not.toHaveBeenCalled();
  });

  it("both ways of disconnecting remember the account, for the right shop only", async () => {
    await clearConnection("shop_1");
    await clearConnectionByAccount("acct_old");
    const [byShop, byAccount] = callsTo("$executeRaw").map((call) => call.args as { sql: string; values: unknown[] });
    expect(byShop.sql).toMatch(/"stripeAccountId" IS NOT NULL AND "id" = \?/);
    expect(byShop.values).toEqual(["stripePreviousAccountId", "shop_1"]);
    expect(byAccount.sql).toMatch(/AND "stripeAccountId" = \?/);
    expect(byAccount.values).toEqual(["stripePreviousAccountId", "acct_old"]);
    // Only set aside: the same account may come back.
    expect(callsTo("customer.updateMany")).toEqual([]);
  });
});

describe("while disconnected", () => {
  beforeEach(() => {
    shop = { stripeAccountId: null, settings: { stripePreviousAccountId: "acct_old", stripeTerminalLocationId: "tml_1" } };
  });

  it("nothing of the old account is sent to Stripe", async () => {
    expect(readTerminalLocationId(shop.settings as never)).toBeNull();
    expect(await ensureTerminalLocation("shop_1")).toMatchObject({ ok: false });
    expect(await ensureStripeCustomer("shop_1", "c1")).toMatchObject({ ok: false, reason: expect.stringContaining("Stripe was disconnected") });
    handlers["invoice.findFirst"] = () => ({
      id: "inv_1", status: "SENT", taxRateBps: 0, payments: [], refunds: [],
      lines: [{ quantity: 1, unitPriceCents: 5000, taxable: false }],
      customer: { id: "c1", stripeCustomerId: "cus_old", stripePaymentMethodId: "pm_old", cardLast4: "4242" },
    });
    expect(await chargeCardOnFile({ shopId: "shop_1", invoiceId: "inv_1" })).toMatchObject({ ok: false, reason: expect.stringContaining("Stripe was disconnected") });
    expect(await removeCardOnFile("shop_1", "c1")).toEqual({ ok: true });
    expect(stripeFetch).not.toHaveBeenCalled();
  });

  it("both ways of disconnecting remember the account, for the right shop only", async () => {
    const queries: { sql: string; values: unknown[] }[] = [];
    handlers["$executeRaw"] = () => 1;
    await clearConnection("shop_1");
    await clearConnectionByAccount("acct_old");
    for (const call of callsTo("$executeRaw")) queries.push(call.args as never);
    expect(queries).toHaveLength(2);
    expect(callsTo("customer.updateMany")).toEqual([]);
  });
});

it("a connected shop's reader location is used as before", () => {
  expect(readTerminalLocationId({ stripeTerminalLocationId: "tml_1" })).toBe("tml_1");
});

describe("the till's card-reader token", () => {
  it("opens this shop's own readers only", async () => {
    const { createConnectionToken } = await import("@/lib/payments/terminal");
    shop = { stripeAccountId: null, settings: { stripeTerminalLocationId: "tml_1" } };
    stripeFetch.mockResolvedValue({ ok: true, data: { secret: "s" } });
    expect(await createConnectionToken("shop_1")).toEqual({ ok: true, secret: "s" });
    expect(stripeFetch).toHaveBeenCalledWith("/v1/terminal/connection_tokens", expect.objectContaining({ body: { location: "tml_1" } }));
    stripeFetch.mockClear();
    shop = { stripeAccountId: null, settings: null };
    expect(await createConnectionToken("shop_1")).toMatchObject({ ok: false });
    expect(stripeFetch).not.toHaveBeenCalled();
  });
});
