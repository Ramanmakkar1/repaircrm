import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

import { catalogueDriver } from "@/lib/suppliers/drivers/catalogue";
import { mobileSentrixDriver, nameFilterParams } from "@/lib/suppliers/drivers/mobilesentrix";
import { driverFor } from "@/lib/suppliers/drivers";
import { feedUrlProblem } from "@/lib/suppliers/feed";
import { oauth1Header } from "@/lib/suppliers/oauth1";
import { cleanCredentials, credentialFlags, openCredentials, sealCredentials } from "@/lib/suppliers/secrets";
import { SupplierError, type DriverContext, type SupplierOffer } from "@/lib/suppliers/types";

/**
 * Drivers, with recorded fixtures and a fake fetch: nothing here reaches the
 * network. The MobileSentrix fixture is shaped like a Magento 1 REST product
 * collection (an object keyed by entity id), which is what that API returns.
 */

const products = readFileSync(path.join(__dirname, "fixtures/suppliers/mobilesentrix-products.json"), "utf8");
const priceList = readFileSync(path.join(__dirname, "fixtures/suppliers/generic-price-list.csv"), "utf8");

type Call = { url: string; init: RequestInit | undefined };

function fakeFetch(respond: (url: string) => Response): { fetch: typeof fetch; calls: Call[] } {
  const calls: Call[] = [];
  const fn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    return respond(url);
  }) as typeof fetch;
  return { fetch: fn, calls };
}

const fromCatalogue: SupplierOffer = {
  supplierSku: "CAT-1",
  name: "From the price list",
  brand: null,
  category: null,
  priceCents: 100,
  stockQty: null,
  inStock: true,
  upc: null,
  url: null,
  imageUrl: null,
};

function ctx(partial: Partial<DriverContext> = {}): DriverContext {
  return {
    credentials: {},
    settings: {},
    catalogue: { search: vi.fn(async () => [fromCatalogue]), offers: vi.fn(async () => [fromCatalogue]) },
    fetch: (() => {
      throw new Error("network must not be reached");
    }) as unknown as typeof fetch,
    ...partial,
  };
}

const KEYS = {
  consumerKey: "ck_test",
  consumerSecret: "cs_test",
  accessToken: "at_test",
  accessTokenSecret: "ats_test",
  msToken: "ms_test",
};

describe("OAuth 1.0a signing", () => {
  it("reproduces the RFC 5849 worked example published by Twitter", async () => {
    const header = await oauth1Header(
      "POST",
      "https://api.twitter.com/1.1/statuses/update.json?include_entities=true",
      {
        consumerKey: "xvz1evFS4wEEPTGEFPHBog",
        consumerSecret: "kAcSOqF21Fu85e7zjz7ZN2U4ZRhfV3WpwPAoE3Z7kBw",
        token: "370773112-GmHxMAgYyLbNEtIKZeRNFsMKPR9EyMZeS9weJAEb",
        tokenSecret: "LswwdoUaIvS8ltyTt5jkRh4J50vUPVVHtR2YPi5kE",
      },
      {
        nonce: "kYjzVBB8Y0ZFabxSWbWovY3uYSQ2pTgmZeNu2VS4cg",
        timestamp: 1318622958,
        bodyParams: [["status", "Hello Ladies + Gentlemen, a signed OAuth request!"]],
      },
    );
    expect(header).toContain('oauth_signature="hCtSmYh%2BiHYCEqBWrE7C7hYmtUk%3D"');
  });
});

describe("MobileSentrix driver", () => {
  it("without API keys, searches the imported price list and never the network", async () => {
    const context = ctx();
    expect(mobileSentrixDriver.liveSearch(context)).toBe(false);
    expect(await mobileSentrixDriver.searchParts(context, "iphone 13", 10)).toEqual([fromCatalogue]);
  });

  it("searches live with a signed request, the ms-token header and Magento's documented name filter", async () => {
    const net = fakeFetch(() => new Response(products, { status: 200 }));
    const context = ctx({ credentials: KEYS, fetch: net.fetch });
    expect(mobileSentrixDriver.liveSearch(context)).toBe(true);

    const offers = await mobileSentrixDriver.searchParts(context, "iphone 13 oled", 10);
    expect(net.calls).toHaveLength(1);
    const url = new URL(net.calls[0].url);
    expect(url.origin + url.pathname).toBe("https://www.mobilesentrix.com/api/rest/products");
    expect(url.searchParams.get("filter[0][attribute]")).toBe("name");
    expect(url.searchParams.get("filter[0][like]")).toBe("%iphone%");
    expect(url.searchParams.get("filter[2][like]")).toBe("%oled%");
    const headers = net.calls[0].init?.headers as Record<string, string>;
    expect(headers["ms-token"]).toBe("ms_test");
    expect(headers.Authorization).toMatch(/^OAuth oauth_consumer_key="ck_test".*oauth_signature="/);

    expect(offers).toEqual([
      expect.objectContaining({
        supplierSku: "107082012345",
        priceCents: 5295,
        stockQty: 38,
        inStock: true,
        brand: "Apple",
        url: "https://www.mobilesentrix.com/oled-assembly-compatible-for-iphone-13-soft",
      }),
      expect.objectContaining({ supplierSku: "107082012346", priceCents: 2450, stockQty: 0, inStock: false }),
    ]);
  });

  it("also asks for an exact SKU when the query looks like one, and the Canadian store when chosen", async () => {
    const net = fakeFetch(() => new Response(products, { status: 200 }));
    const context = ctx({ credentials: KEYS, settings: { region: "ca" }, fetch: net.fetch });
    const offers = await mobileSentrixDriver.searchParts(context, "107082012345", 10);
    expect(net.calls).toHaveLength(2);
    expect(net.calls.every((call) => call.url.startsWith("https://www.mobilesentrix.ca/api/rest/products"))).toBe(true);
    expect(net.calls.some((call) => new URL(call.url).searchParams.get("filter[0][eq]") === "107082012345")).toBe(true);
    expect(new Set(offers.map((offer) => offer.supplierSku)).size).toBe(offers.length);
  });

  it("explains a rejected consumer key in words", async () => {
    const net = fakeFetch(
      () => new Response('{"messages":{"error":[{"code":401,"message":"oauth_problem=consumer_key_rejected"}]}}', { status: 401 }),
    );
    const error = await mobileSentrixDriver.searchParts(ctx({ credentials: KEYS, fetch: net.fetch }), "screen", 5).catch((e) => e);
    expect(error).toBeInstanceOf(SupplierError);
    expect(error.kind).toBe("auth");
    expect(error.message).toMatch(/consumer key/);
  });

  it("recognises the Cloudflare block and says the ms-token is what is missing", async () => {
    const net = fakeFetch(() => new Response("<html><title>Just a moment...</title></html>", { status: 403 }));
    const error = await mobileSentrixDriver.testConnection(ctx({ credentials: KEYS, fetch: net.fetch })).catch((e) => e);
    expect(error).toBeInstanceOf(SupplierError);
    expect(error.kind).toBe("blocked");
    expect(error.message).toMatch(/ms-token/);
  });

  it("emails orders: no order-creation endpoint has been published", async () => {
    const outcome = await mobileSentrixDriver.placeOrder(ctx({ credentials: KEYS }), {
      number: 7,
      createdAt: new Date("2026-12-14T12:00:00Z"),
      expectedAt: null,
      notes: null,
      shippingCents: 0,
      shop: { name: "Fix It", phone: null, email: null, lines: [] },
      vendor: { name: "MobileSentrix", accountNumber: null },
      lines: [{ sku: "107082012345", description: "OLED", quantity: 2, unitCostCents: 5295 }],
    });
    expect(outcome.via).toBe("email");
  });

  it("builds one name filter per word, capped at the page size", () => {
    expect(nameFilterParams("a iphone", 200)).toEqual([
      ["filter[0][attribute]", "name"],
      ["filter[0][like]", "%iphone%"],
      ["limit", "25"],
      ["page", "1"],
    ]);
  });
});

describe("price list driver (Injured Gadgets and any supplier)", () => {
  const mapping = { sku: "Item #", name: "Product Name", price: "Your Price", stock: "Qty Available", upc: "UPC" };

  it("Injured Gadgets uses the price list driver: no API exists to call", () => {
    expect(driverFor("injuredgadgets").liveSearch(ctx({ credentials: KEYS }))).toBe(false);
    expect(driverFor("unknown").id).toBe("generic");
  });

  it("syncs from the feed link with the saved columns", async () => {
    const net = fakeFetch(() => new Response(priceList, { status: 200, headers: { "content-type": "text/csv" } }));
    const read = await catalogueDriver("generic").syncCatalogue(
      ctx({ credentials: { feedUrl: "https://feeds.example-supplier.com/list.csv?token=abc" }, settings: { mapping }, fetch: net.fetch }),
    );
    expect(read?.offers.map((offer) => offer.supplierSku)).toEqual(["IG-1001", "IG-1002", "IG-1003", "IG-1004"]);
    expect(net.calls[0].init?.redirect).toBe("manual");
  });

  it("has nothing to sync without a feed link", async () => {
    expect(await catalogueDriver("generic").syncCatalogue(ctx())).toBeNull();
  });

  it("refuses a redirect into a private network", async () => {
    const net = fakeFetch(() => new Response(null, { status: 302, headers: { location: "https://127.0.0.1/admin" } }));
    const error = await catalogueDriver("generic")
      .syncCatalogue(ctx({ credentials: { feedUrl: "https://feeds.example-supplier.com/list.csv" }, settings: { mapping }, fetch: net.fetch }))
      .catch((e) => e);
    expect(error).toBeInstanceOf(SupplierError);
    expect(net.calls).toHaveLength(1);
  });

  it("says so when the link opens a web page instead of a list", async () => {
    const net = fakeFetch(() => new Response("<!doctype html><html></html>", { status: 200 }));
    const error = await catalogueDriver("generic")
      .syncCatalogue(ctx({ credentials: { feedUrl: "https://example-supplier.com/login" }, settings: { mapping }, fetch: net.fetch }))
      .catch((e) => e);
    expect(error.message).toMatch(/web page/);
  });

  it.each([
    ["http://example.com/list.csv", /https/],
    ["https://localhost/list.csv", /private/],
    ["https://10.0.0.5/list.csv", /private/],
    ["https://192.168.1.10/list.csv", /private/],
    ["https://user:pw@example.com/list.csv", /password/],
    ["https://[::1]/list.csv", /IP address/],
    ["https://example-supplier.com/list.csv", null],
  ])("feed link %s", (url, problem) => {
    const result = feedUrlProblem(url);
    if (problem === null) expect(result).toBeNull();
    else expect(result).toMatch(problem);
  });
});

describe("credentials at rest", () => {
  it("seals and opens, and the sealed form does not contain the secret", async () => {
    process.env.AUTH_SECRET = "test-secret-for-supplier-credentials-0123456789";
    const sealed = await sealCredentials({ consumerSecret: "very-secret-value", feedUrl: "https://x.example.com/a.csv" });
    expect(sealed).toMatch(/^v1\./);
    expect(sealed).not.toContain("very-secret-value");
    expect(await openCredentials(sealed)).toEqual({ consumerSecret: "very-secret-value", feedUrl: "https://x.example.com/a.csv" });
  });

  it("reads a sealed value under a rotated secret as 'ask again', not a crash", async () => {
    process.env.AUTH_SECRET = "first-secret-first-secret-first-secret";
    const sealed = await sealCredentials({ msToken: "abc" });
    process.env.AUTH_SECRET = "second-secret-second-secret-second-secret";
    expect(await openCredentials(sealed)).toBeNull();
  });

  it("keeps only known keys and reports presence, never values", () => {
    expect(cleanCredentials({ msToken: " t ", evil: "x", consumerKey: "" })).toEqual({ msToken: "t" });
    expect(credentialFlags({ msToken: "t" })).toMatchObject({ msToken: true, consumerKey: false, feedUrl: false });
  });
});
