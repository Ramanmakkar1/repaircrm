import { MOBILESENTRIX_BASE } from "../registry";
import { oauth1Header, type OAuth1Keys } from "../oauth1";
import { searchTerms } from "../catalogue";
import { emailOrder, readFeed } from "./catalogue";
import {
  SupplierError,
  type DriverContext,
  type SupplierDriver,
  type SupplierOffer,
} from "../types";

/**
 * MobileSentrix.
 *
 * ---------------------------------------------------------------------------
 * WHAT THIS IS BUILT ON, AND WHAT IS NOT KNOWN
 * ---------------------------------------------------------------------------
 * MobileSentrix confirms it has an API (its FAQ) but publishes no reference
 * and issues keys only on approval. Third-party code that uses it shows:
 *   - a Magento 1 REST API under https://www.mobilesentrix.com/api/rest/*
 *     (products, searchproduct, categories, orders), the .ca store separately;
 *   - OAuth 1.0a: consumer key/secret + access token/secret;
 *   - a private `ms-token` header MobileSentrix supplies, needed to get past
 *     their Cloudflare front (a block looks like 403 / "Just a moment").
 * The parameters of /searchproduct have never been published, so this driver
 * uses Magento 1's own documented product filter on /api/rest/products
 * (filter[n][attribute], [like], [eq], limit, page) and reads the fields
 * Magento returns (sku, name, price, and stock fields when present). It is
 * unverified against a live account until a shop's credentials are approved:
 * the Test button on the Settings screen is how that is checked.
 *
 * No order-creation endpoint has been shown publicly, so orders are emailed
 * (PDF + CSV), exactly as for any supplier. Without API keys the driver falls
 * back to the imported price list for searching.
 * ---------------------------------------------------------------------------
 */

const PAGE_SIZE = 25;
const TIMEOUT_MS = 15_000;

function apiKeys(ctx: DriverContext): (OAuth1Keys & { msToken: string | null }) | null {
  const c = ctx.credentials;
  if (!c.consumerKey || !c.consumerSecret || !c.accessToken || !c.accessTokenSecret) return null;
  return {
    consumerKey: c.consumerKey,
    consumerSecret: c.consumerSecret,
    token: c.accessToken,
    tokenSecret: c.accessTokenSecret,
    msToken: c.msToken ?? null,
  };
}

export function mobileSentrixBase(ctx: DriverContext): string {
  return MOBILESENTRIX_BASE[ctx.settings.region === "ca" ? "ca" : "us"];
}

/** Signed GET against the REST API; turns their failure modes into words. */
async function restGet(ctx: DriverContext, path: string, params: [string, string][]): Promise<unknown> {
  const keys = apiKeys(ctx);
  if (!keys) throw new SupplierError("Add your MobileSentrix API keys first.", "auth");
  const url = new URL(`${mobileSentrixBase(ctx)}${path}`);
  for (const [key, value] of params) url.searchParams.append(key, value);

  const headers: Record<string, string> = {
    Accept: "application/json",
    Authorization: await oauth1Header("GET", url.toString(), keys),
  };
  if (keys.msToken) headers["ms-token"] = keys.msToken;

  let response: Response;
  try {
    response = await ctx.fetch(url.toString(), { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new SupplierError("MobileSentrix did not answer.", "unavailable");
  }
  const body = await response.text();
  if (response.status === 401) {
    const problem = body.match(/oauth_problem=([a-z_]+)/)?.[1];
    throw new SupplierError(
      problem === "consumer_key_rejected"
        ? "MobileSentrix rejected the consumer key. Check you picked the store (US or Canada) the keys were issued for."
        : `MobileSentrix rejected the API keys${problem ? ` (${problem})` : ""}.`,
      "auth",
    );
  }
  if (response.status === 403 || /just a moment|cf-chl|cloudflare/i.test(body.slice(0, 2000))) {
    throw new SupplierError(
      "MobileSentrix's firewall blocked the request. Ask MobileSentrix for the ms-token value and add it.",
      "blocked",
    );
  }
  if (response.status === 429) throw new SupplierError("MobileSentrix is limiting requests. Try again in a minute.", "unavailable");
  if (!response.ok) throw new SupplierError(`MobileSentrix answered ${response.status}.`, "unavailable");
  try {
    return JSON.parse(body) as unknown;
  } catch {
    throw new SupplierError("MobileSentrix sent something that is not JSON.", "unavailable");
  }
}

function str(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}

function num(value: unknown): number | null {
  const text = str(value);
  if (text === null) return null;
  const parsed = Number(text.replace(/[^0-9.-]/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

function bool(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  const text = str(value)?.toLowerCase();
  if (text === undefined || text === null) return null;
  if (["1", "true", "in_stock", "instock", "in stock", "yes"].includes(text)) return true;
  if (["0", "false", "out_of_stock", "outofstock", "out of stock", "no"].includes(text)) return false;
  return null;
}

/** One Magento product record → an offer. Null when it has no SKU or name. */
export function offerFromRecord(record: Record<string, unknown>, base: string): SupplierOffer | null {
  const sku = str(record.sku);
  const name = str(record.name);
  if (!sku || !name) return null;
  const stockData = (record.stock_data ?? record.stock_item ?? {}) as Record<string, unknown>;
  const price =
    num(record.final_price_without_tax) ?? num(record.final_price) ?? num(record.special_price) ?? num(record.price);
  const qty = num(record.qty) ?? num(record.stock_qty) ?? num(stockData.qty);
  const inStock = bool(record.is_in_stock) ?? bool(record.stock_status) ?? bool(stockData.is_in_stock) ??
    (qty === null ? null : qty > 0);
  const urlKey = str(record.url_key);
  const link = str(record.url) ?? str(record.product_url) ?? (urlKey ? `${base}/${urlKey}` : null);
  const image = str(record.image_url) ?? str(record.image);
  return {
    supplierSku: sku.slice(0, 120),
    name: name.slice(0, 300),
    brand: str(record.manufacturer) ?? str(record.brand),
    category: null,
    priceCents: price === null ? null : Math.round(price * 100),
    stockQty: qty === null ? null : Math.max(0, Math.floor(qty)),
    inStock,
    upc: str(record.upc) ?? str(record.ean),
    url: link && /^https:\/\//.test(link) ? link : null,
    imageUrl: image && /^https:\/\//.test(image) ? image : null,
  };
}

/** Magento 1 returns a list as an object keyed by entity id; accept an array too. */
export function offersFromResponse(json: unknown, base: string): SupplierOffer[] {
  const records = Array.isArray(json)
    ? json
    : json && typeof json === "object"
      ? Object.values(json as Record<string, unknown>)
      : [];
  return records
    .filter((record): record is Record<string, unknown> => Boolean(record) && typeof record === "object")
    .map((record) => offerFromRecord(record, base))
    .filter((offer): offer is SupplierOffer => offer !== null);
}

/** Magento 1's documented collection filter: every term must appear in the name. */
export function nameFilterParams(query: string, limit: number): [string, string][] {
  const params: [string, string][] = searchTerms(query).flatMap((term, index) => [
    [`filter[${index}][attribute]`, "name"],
    [`filter[${index}][like]`, `%${term}%`],
  ] as [string, string][]);
  params.push(["limit", String(Math.min(limit, PAGE_SIZE))], ["page", "1"]);
  return params;
}

function looksLikeSku(query: string): boolean {
  const text = query.trim();
  return text.length >= 3 && !/\s/.test(text) && /\d/.test(text);
}

async function bySku(ctx: DriverContext, sku: string): Promise<SupplierOffer[]> {
  const json = await restGet(ctx, "/api/rest/products", [
    ["filter[0][attribute]", "sku"],
    ["filter[0][eq]", sku],
    ["limit", "1"],
  ]);
  return offersFromResponse(json, mobileSentrixBase(ctx));
}

export const mobileSentrixDriver: SupplierDriver = {
  id: "mobilesentrix",
  liveSearch: (ctx) => apiKeys(ctx) !== null,

  async searchParts(ctx, query, limit) {
    if (!apiKeys(ctx)) return ctx.catalogue.search(query, limit);
    if (searchTerms(query).length === 0) return [];
    const [byName, exact] = await Promise.all([
      restGet(ctx, "/api/rest/products", nameFilterParams(query, limit)).then((json) =>
        offersFromResponse(json, mobileSentrixBase(ctx)),
      ),
      looksLikeSku(query) ? bySku(ctx, query.trim()) : Promise.resolve([]),
    ]);
    const seen = new Set<string>();
    return [...exact, ...byName].filter((offer) => !seen.has(offer.supplierSku) && seen.add(offer.supplierSku)).slice(0, limit);
  },

  async getOffers(ctx, skus) {
    if (!apiKeys(ctx)) return ctx.catalogue.offers(skus);
    const results = await Promise.all(skus.slice(0, 20).map((sku) => bySku(ctx, sku)));
    return results.flat();
  },

  syncCatalogue: readFeed,
  placeOrder: (_ctx, order) => emailOrder(order),

  async testConnection(ctx) {
    if (apiKeys(ctx)) await restGet(ctx, "/api/rest/products", [["limit", "1"]]);
    else if (ctx.credentials.feedUrl) await readFeed(ctx);
  },
};
