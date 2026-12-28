import { beforeEach, describe, expect, it, vi } from "vitest";

/** Whose account a customer's online payment goes to (lib/payments/invoice-link.ts). */

const world = vi.hoisted(() => ({ stripeKey: true, stripeAccount: null as string | null, square: false }));
vi.mock("@/lib/payments/config", () => ({ paymentsLive: () => world.stripeKey }));
vi.mock("@/lib/payments/account", () => ({ accountFor: async () => world.stripeAccount }));
const checkout = vi.hoisted(() => ({ createInvoiceCheckout: vi.fn(async () => ({ ok: true, url: "https://stripe" })) }));
vi.mock("@/lib/payments/checkout", () => checkout);
const square = vi.hoisted(() => ({ createSquareInvoicePaymentLink: vi.fn(async () => ({ ok: true, url: "https://square" })) }));
vi.mock("@/lib/payments/square", () => ({ ...square, squareConnectionStatus: async () => ({ connected: world.square }) }));

const { createInvoicePaymentLink, takesOnlinePayments } = await import("@/lib/payments/invoice-link");
const link = () => createInvoicePaymentLink({ shopId: "shop_1", invoiceId: "inv_1", customerId: "cust_1" });

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(world, { stripeKey: true, stripeAccount: null, square: false });
});

describe("createInvoicePaymentLink", () => {
  it("sends a Square-only shop's customers to Square even when the server has a Stripe key", async () => {
    world.square = true;
    expect(await link()).toEqual({ ok: true, url: "https://square" });
    expect(checkout.createInvoiceCheckout).not.toHaveBeenCalled();
    expect(square.createSquareInvoicePaymentLink).toHaveBeenCalledWith({ shopId: "shop_1", invoiceId: "inv_1", customerId: "cust_1" });
  });

  it("prefers the shop's own Stripe account, and keeps the server key for a shop with neither", async () => {
    Object.assign(world, { square: true, stripeAccount: "acct_1" });
    expect(await link()).toEqual({ ok: true, url: "https://stripe" });
    Object.assign(world, { square: false, stripeAccount: null });
    expect(await link()).toEqual({ ok: true, url: "https://stripe" });
  });

  it("refuses when nothing is set up", async () => {
    world.stripeKey = false;
    expect(await link()).toMatchObject({ ok: false });
    expect(await takesOnlinePayments("shop_1")).toBe(false);
    world.square = true;
    expect(await takesOnlinePayments("shop_1")).toBe(true);
  });
});
