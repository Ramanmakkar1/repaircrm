import type { Prisma } from "@prisma/client";

import { deliverEmail } from "@/lib/comms/drivers";
import { db } from "@/lib/db";

import { rankOffers, searchTerms } from "./catalogue";
import { driverFor } from "./drivers";
import { presetFor } from "./registry";
import { openCredentials } from "./secrets";
import {
  SupplierError,
  type CatalogueRead,
  type CatalogueStore,
  type DriverContext,
  type PurchaseOrderDoc,
  type SupplierOffer,
  type SupplierSettings,
} from "./types";

/**
 * Parts suppliers, server side: the only place that joins the drivers to the
 * database. Every function takes the SESSION's shopId as its first argument
 * and every query here filters by it (lib/db.ts) — SupplierPart and
 * SupplierConnection carry their own shopId so this is checkable on each
 * query, not inferred through a parent. tests/suppliers-tenancy.test.ts
 * asserts it on the recorded arguments.
 */

export function readSupplierSettings(value: unknown): SupplierSettings {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as SupplierSettings) : {};
}

const OFFER_SELECT = {
  id: true,
  supplierSku: true,
  name: true,
  brand: true,
  category: true,
  priceCents: true,
  stockQty: true,
  inStock: true,
  upc: true,
  url: true,
  imageUrl: true,
  seenAt: true,
} as const;

type PartRow = Prisma.SupplierPartGetPayload<{ select: typeof OFFER_SELECT }>;

function toOffer(row: PartRow): SupplierOffer {
  return {
    supplierSku: row.supplierSku,
    name: row.name,
    brand: row.brand,
    category: row.category,
    priceCents: row.priceCents,
    stockQty: row.stockQty,
    inStock: row.inStock,
    upc: row.upc,
    url: row.url,
    imageUrl: row.imageUrl,
  };
}

/** The imported catalogue of one connection, as a driver sees it. */
export function catalogueStore(shopId: string, connectionId: string): CatalogueStore {
  return {
    async search(query, limit) {
      const terms = searchTerms(query);
      if (terms.length === 0) return [];
      const rows = await db.supplierPart.findMany({
        where: {
          shopId,
          connectionId,
          AND: terms.map((term) => ({
            OR: [
              { name: { contains: term, mode: "insensitive" as const } },
              { supplierSku: { contains: term, mode: "insensitive" as const } },
              { brand: { contains: term, mode: "insensitive" as const } },
              { category: { contains: term, mode: "insensitive" as const } },
              { upc: term },
            ],
          })),
        },
        orderBy: { name: "asc" },
        take: limit,
        select: OFFER_SELECT,
      });
      return rows.map(toOffer);
    },
    async offers(skus) {
      if (skus.length === 0) return [];
      const rows = await db.supplierPart.findMany({
        where: { shopId, connectionId, supplierSku: { in: [...skus] } },
        select: OFFER_SELECT,
      });
      return rows.map(toOffer);
    },
  };
}

type ConnectionRow = {
  id: string;
  driver: string;
  credentials: string | null;
  settings: Prisma.JsonValue;
};

export async function driverContext(
  shopId: string,
  connection: ConnectionRow,
  fetcher: typeof fetch = fetch,
): Promise<DriverContext> {
  const credentials = await openCredentials(connection.credentials);
  if (credentials === null) {
    throw new SupplierError("The saved supplier keys can no longer be read. Enter them again.", "auth");
  }
  return {
    credentials,
    settings: readSupplierSettings(connection.settings),
    catalogue: catalogueStore(shopId, connection.id),
    fetch: fetcher,
  };
}

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

export type PartSearchResult = {
  /** SupplierPart id: what every "add" action takes. */
  partId: string;
  connectionId: string;
  vendorId: string;
  vendorName: string;
  live: boolean;
  seenAt: string;
  offer: SupplierOffer;
  /** A product in this shop that already is this part. */
  product: { id: string; name: string; stockQty: number } | null;
};

export type PartSearch = {
  results: PartSearchResult[];
  /** Suppliers that could not answer, in words. */
  problems: { vendorName: string; message: string }[];
  connected: number;
};

/**
 * One line for a connected supplier that Find a part cannot search live, so a
 * supplier is never left out of the results without a word (QA hand-off 10).
 */
export type SupplierCoverage = { vendorName: string; message: string };

/**
 * The words for one connection. Pure, so the rules are tested on their own:
 *
 *   live API                 nothing to say
 *   API driver, no keys      "add API keys to search live" (and the price list, if there is one, is searched instead)
 *   price list               nothing to say once imported; "import a price list to search it" until then
 */
export function coverageLine(input: { vendorName: string; hasApi: boolean; live: boolean; priceListRows: number }): SupplierCoverage | null {
  const { vendorName, hasApi, live, priceListRows } = input;
  if (live) return null;
  if (hasApi) {
    return {
      vendorName,
      message:
        priceListRows > 0
          ? "searched from your price list. Add API keys to search live."
          : "add API keys to search live, or import a price list.",
    };
  }
  if (priceListRows > 0) return null;
  return { vendorName, message: "import a price list to search it." };
}

/** Every connected supplier that cannot be searched live right now, in words. */
export async function supplierCoverage(shopId: string): Promise<SupplierCoverage[]> {
  const connections = await db.supplierConnection.findMany({
    where: { shopId, status: { not: "disconnected" } },
    select: { id: true, driver: true, credentials: true, settings: true, vendor: { select: { name: true } } },
    orderBy: { createdAt: "asc" },
  });
  const lines = await Promise.all(
    connections.map(async (connection) => {
      const [priceListRows, live] = await Promise.all([
        db.supplierPart.count({ where: { shopId, connectionId: connection.id } }),
        driverContext(shopId, connection)
          .then((ctx) => driverFor(connection.driver).liveSearch(ctx))
          .catch(() => false),
      ]);
      return coverageLine({ vendorName: connection.vendor.name, hasApi: presetFor(connection.driver).hasApi, live, priceListRows });
    }),
  );
  return lines.filter((line): line is SupplierCoverage => line !== null);
}

/** Live answers are remembered, so they can be added and reordered by id like catalogue rows. */
async function rememberOffers(shopId: string, connectionId: string, offers: readonly SupplierOffer[]): Promise<void> {
  const now = new Date();
  for (const offer of offers) {
    const data = {
      name: offer.name,
      brand: offer.brand,
      category: offer.category,
      priceCents: offer.priceCents,
      stockQty: offer.stockQty,
      inStock: offer.inStock,
      upc: offer.upc,
      url: offer.url,
      imageUrl: offer.imageUrl,
      seenAt: now,
    };
    const updated = await db.supplierPart.updateMany({
      where: { shopId, connectionId, supplierSku: offer.supplierSku },
      data,
    });
    if (updated.count === 0) {
      await db.supplierPart.create({ data: { shopId, connectionId, supplierSku: offer.supplierSku, ...data } });
    }
  }
}

export async function searchSupplierParts(
  shopId: string,
  query: string,
  options: { limit?: number; fetcher?: typeof fetch } = {},
): Promise<PartSearch> {
  const limit = Math.min(options.limit ?? 25, 50);
  const connections = await db.supplierConnection.findMany({
    where: { shopId, status: { not: "disconnected" } },
    select: {
      id: true,
      driver: true,
      credentials: true,
      settings: true,
      vendorId: true,
      vendor: { select: { name: true } },
    },
  });
  if (searchTerms(query).length === 0) return { results: [], problems: [], connected: connections.length };

  const problems: PartSearch["problems"] = [];
  const perSupplier = await Promise.all(
    connections.map(async (connection) => {
      try {
        const ctx = await driverContext(shopId, connection, options.fetcher);
        const driver = driverFor(connection.driver);
        const live = driver.liveSearch(ctx);
        const offers = await driver.searchParts(ctx, query, limit);
        if (live) await rememberOffers(shopId, connection.id, offers);
        const rows = offers.length
          ? await db.supplierPart.findMany({
              where: { shopId, connectionId: connection.id, supplierSku: { in: offers.map((o) => o.supplierSku) } },
              select: { id: true, supplierSku: true, seenAt: true },
            })
          : [];
        const ids = new Map(rows.map((row) => [row.supplierSku, row]));
        return offers.flatMap((offer) => {
          const row = ids.get(offer.supplierSku);
          if (!row) return [];
          return [{
            partId: row.id,
            connectionId: connection.id,
            vendorId: connection.vendorId,
            vendorName: connection.vendor.name,
            live,
            seenAt: row.seenAt.toISOString(),
            offer,
            product: null,
          } satisfies PartSearchResult];
        });
      } catch (error) {
        problems.push({
          vendorName: connection.vendor.name,
          message: error instanceof SupplierError ? error.message : "Could not search this supplier just now.",
        });
        return [];
      }
    }),
  );

  const results = rankOffers(perSupplier.flat(), query).slice(0, limit * 2);
  await attachShopProducts(shopId, results);
  return { results, problems, connected: connections.length };
}

/** Marks results that are already products in this shop (same supplier SKU, or same shop SKU). */
async function attachShopProducts(shopId: string, results: PartSearchResult[]): Promise<void> {
  if (results.length === 0) return;
  const skus = [...new Set(results.map((result) => result.offer.supplierSku))];
  const products = await db.product.findMany({
    where: { shopId, active: true, OR: [{ vendorSku: { in: skus } }, { sku: { in: skus } }] },
    select: { id: true, name: true, stockQty: true, vendorId: true, vendorSku: true, sku: true },
  });
  for (const result of results) {
    const match =
      products.find((p) => p.vendorId === result.vendorId && p.vendorSku === result.offer.supplierSku) ??
      products.find((p) => p.sku === result.offer.supplierSku);
    result.product = match ? { id: match.id, name: match.name, stockQty: match.stockQty } : null;
  }
}

/** One remembered part, scoped to the shop, with its supplier. */
export async function findSupplierPart(shopId: string, partId: string) {
  if (!partId) return null;
  return db.supplierPart.findFirst({
    where: { id: partId, shopId },
    select: {
      ...OFFER_SELECT,
      connection: { select: { id: true, vendorId: true, vendor: { select: { id: true, name: true, active: true } } } },
    },
  });
}

// ---------------------------------------------------------------------------
// Catalogue import
// ---------------------------------------------------------------------------

const CHUNK = 1_000;

/**
 * Replaces a connection's catalogue with a fresh read, in one transaction:
 * a price list is a snapshot, and a part the supplier dropped must stop
 * showing up in search rather than linger at last month's price.
 */
export async function replaceCatalogue(
  shopId: string,
  connectionId: string,
  read: CatalogueRead,
  source: "upload" | "url",
): Promise<{ imported: number; skipped: number }> {
  const connection = await db.supplierConnection.findFirst({
    where: { id: connectionId, shopId },
    select: { id: true, settings: true },
  });
  if (!connection) throw new SupplierError("That supplier is not connected.", "input");

  const now = new Date();
  await db.$transaction(
    async (tx) => {
      await tx.supplierPart.deleteMany({ where: { shopId, connectionId: connection.id } });
      for (let i = 0; i < read.offers.length; i += CHUNK) {
        await tx.supplierPart.createMany({
          data: read.offers.slice(i, i + CHUNK).map((offer) => ({
            shopId,
            connectionId: connection.id,
            supplierSku: offer.supplierSku,
            name: offer.name,
            brand: offer.brand,
            category: offer.category,
            priceCents: offer.priceCents,
            stockQty: offer.stockQty,
            inStock: offer.inStock,
            upc: offer.upc,
            url: offer.url,
            imageUrl: offer.imageUrl,
            seenAt: now,
          })),
          skipDuplicates: true,
        });
      }
      await tx.supplierConnection.update({
        where: { id: connection.id },
        data: {
          partCount: read.offers.length,
          lastSyncAt: now,
          lastError: null,
          status: "connected",
          settings: {
            ...readSupplierSettings(connection.settings),
            lastImport: {
              at: now.toISOString(),
              source,
              rows: read.rows,
              imported: read.offers.length,
              skipped: read.skipped.length,
            },
          } as Prisma.InputJsonValue,
        },
      });
    },
    { timeout: 120_000, maxWait: 10_000 },
  );
  return { imported: read.offers.length, skipped: read.skipped.length };
}

/** "Sync now": re-reads a connection's feed URL. */
export async function syncSupplier(
  shopId: string,
  connectionId: string,
  fetcher: typeof fetch = fetch,
): Promise<{ imported: number; skipped: number }> {
  const connection = await db.supplierConnection.findFirst({
    where: { id: connectionId, shopId },
    select: { id: true, driver: true, credentials: true, settings: true },
  });
  if (!connection) throw new SupplierError("That supplier is not connected.", "input");
  try {
    const ctx = await driverContext(shopId, connection, fetcher);
    const read = await driverFor(connection.driver).syncCatalogue(ctx);
    if (!read) throw new SupplierError("Add a price list link first, or upload a price list.", "input");
    return await replaceCatalogue(shopId, connection.id, read, "url");
  } catch (error) {
    const message = error instanceof SupplierError ? error.message : "The price list could not be read.";
    await db.supplierConnection.updateMany({
      where: { id: connection.id, shopId },
      data: { lastError: message.slice(0, 300), status: "error" },
    });
    throw error instanceof SupplierError ? error : new SupplierError(message);
  }
}

// ---------------------------------------------------------------------------
// Purchase orders → supplier
// ---------------------------------------------------------------------------

/** A purchase order flattened for the supplier, or null when it is not this shop's. */
export async function loadPurchaseOrderDoc(shopId: string, poId: string): Promise<
  | (PurchaseOrderDoc & {
      id: string;
      status: string;
      vendorId: string;
      vendorEmail: string | null;
      connection: ConnectionRow | null;
    })
  | null
> {
  const [order, shop] = await Promise.all([
    db.purchaseOrder.findFirst({
      where: { id: poId, shopId },
      select: {
        id: true,
        status: true,
        number: true,
        notes: true,
        shippingCents: true,
        createdAt: true,
        expectedAt: true,
        vendorId: true,
        vendor: {
          select: {
            name: true,
            email: true,
            accountNumber: true,
            supplierConnection: { select: { id: true, driver: true, credentials: true, settings: true, status: true } },
          },
        },
        lines: {
          orderBy: { sortOrder: "asc" },
          select: {
            description: true,
            quantity: true,
            unitCostCents: true,
            supplierSku: true,
            product: { select: { vendorSku: true, sku: true } },
          },
        },
      },
    }),
    db.shop.findFirst({
      where: { id: shopId },
      select: { name: true, phone: true, email: true, address1: true, address2: true, city: true, state: true, postalCode: true },
    }),
  ]);
  if (!order || !shop) return null;
  const locality = [[shop.city, shop.state].filter(Boolean).join(", "), shop.postalCode].filter(Boolean).join(" ");
  const connection = order.vendor.supplierConnection;
  return {
    id: order.id,
    status: order.status,
    vendorId: order.vendorId,
    vendorEmail: order.vendor.email,
    connection: connection && connection.status !== "disconnected" ? connection : null,
    number: order.number,
    createdAt: order.createdAt,
    expectedAt: order.expectedAt,
    notes: order.notes,
    shippingCents: order.shippingCents,
    shop: {
      name: shop.name,
      phone: shop.phone,
      email: shop.email,
      lines: [shop.address1, shop.address2, locality].filter((line): line is string => Boolean(line?.trim())),
    },
    vendor: { name: order.vendor.name, accountNumber: order.vendor.accountNumber },
    lines: order.lines.map((line) => ({
      sku: line.supplierSku ?? line.product?.vendorSku ?? line.product?.sku ?? "",
      description: line.description,
      quantity: line.quantity,
      unitCostCents: line.unitCostCents,
    })),
  };
}

/** Where the order email goes: the supplier connection's order desk, else the vendor's email. */
export function orderAddress(doc: { vendorEmail: string | null; connection: ConnectionRow | null }): string | null {
  const desk = doc.connection ? readSupplierSettings(doc.connection.settings).orderEmail : undefined;
  return desk?.trim() || doc.vendorEmail?.trim() || null;
}

export type SendOutcome =
  | { ok: true; via: "email"; to: string }
  | { ok: true; via: "api"; reference: string }
  | { ok: false; error: string };

/**
 * DRAFT → ORDERED: the one place an order becomes placed, for "Place order"
 * and for an order the supplier has just been sent. Conditional on DRAFT, so
 * sending again never restamps an order already placed or received. False when
 * it was not a draft.
 */
export async function markOrderPlaced(shopId: string, poId: string, expectedAt?: Date | null): Promise<boolean> {
  const placed = await db.purchaseOrder.updateMany({
    where: { id: poId, shopId, status: "DRAFT" },
    data: { status: "ORDERED", orderedAt: new Date(), ...(expectedAt === undefined ? {} : { expectedAt }) },
  });
  return placed.count === 1;
}

/**
 * Sends a purchase order to its supplier through the supplier's driver: an API
 * order where one exists, otherwise the email with the PDF and CSV attached.
 *
 * Only when it was really accepted (the supplier's API took it, or the mail
 * provider answered "sent") is it stamped `sentAt`/`sentVia` and, if it was a
 * draft, placed. With email switched off the driver answers "logged": nothing
 * left the building, so it says so and changes nothing.
 */
export async function sendPurchaseOrder(
  shopId: string,
  poId: string,
  fetcher: typeof fetch = fetch,
): Promise<SendOutcome> {
  const doc = await loadPurchaseOrderDoc(shopId, poId);
  if (!doc) return { ok: false, error: "Purchase order not found." };
  if (doc.status === "CANCELED") return { ok: false, error: "This order was canceled. Make a new one to send it." };
  if (doc.lines.length === 0) return { ok: false, error: "Add at least one line before sending." };

  const driver = driverFor(doc.connection?.driver ?? "generic");
  let outcome;
  try {
    const ctx = doc.connection
      ? await driverContext(shopId, doc.connection, fetcher)
      : { credentials: {}, settings: {}, catalogue: catalogueStore(shopId, ""), fetch: fetcher };
    outcome = await driver.placeOrder(ctx, doc);
  } catch (error) {
    return { ok: false, error: error instanceof SupplierError ? error.message : "The order could not be prepared." };
  }

  if (outcome.via === "api") {
    await db.purchaseOrder.updateMany({
      where: { id: doc.id, shopId },
      data: { sentAt: new Date(), sentVia: "api", supplierOrderRef: outcome.reference.slice(0, 120) },
    });
    await markOrderPlaced(shopId, doc.id);
    return { ok: true, via: "api", reference: outcome.reference };
  }

  const to = orderAddress(doc);
  if (!to) return { ok: false, error: `${doc.vendor.name} has no email address for orders.` };
  const status = await deliverEmail({ to, ...outcome.message });
  if (status.startsWith("failed")) {
    return { ok: false, error: `Could not send: ${status.slice("failed: ".length)}` };
  }
  if (status !== "sent") {
    return { ok: false, error: "Email is not switched on here, so the order was not sent. Send it yourself, then mark it as ordered." };
  }
  await db.purchaseOrder.updateMany({
    where: { id: doc.id, shopId },
    data: { sentAt: new Date(), sentVia: "email" },
  });
  await markOrderPlaced(shopId, doc.id);
  return { ok: true, via: "email", to };
}
