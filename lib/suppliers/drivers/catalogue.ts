import { mapCatalogue, mappingProblem, readCatalogueText } from "../catalogue";
import { fetchFeedText } from "../feed";
import { purchaseOrderEmail } from "../po-document";
import {
  SupplierError,
  type CatalogueRead,
  type DriverContext,
  type PurchaseOrderDoc,
  type SupplierDriver,
  type SupplierDriverId,
} from "../types";

/**
 * The price-list driver: works for any supplier that can send a spreadsheet.
 *
 *   search / offers   the imported catalogue (SupplierPart), via ctx.catalogue
 *   sync              re-reads the feed URL with the saved column mapping
 *   order             the email fallback: PDF + CSV to the supplier's order desk
 */

export async function readFeed(ctx: DriverContext): Promise<CatalogueRead | null> {
  const url = ctx.credentials.feedUrl;
  if (!url) return null;
  const table = readCatalogueText(await fetchFeedText(ctx.fetch, url));
  const problem = mappingProblem(ctx.settings.mapping, table.headers);
  if (problem || !ctx.settings.mapping) {
    throw new SupplierError(`${problem ?? "Choose the columns first."} Open the supplier and check the columns.`, "input");
  }
  return mapCatalogue(table, ctx.settings.mapping);
}

export async function emailOrder(order: PurchaseOrderDoc) {
  return { via: "email" as const, message: purchaseOrderEmail(order) };
}

export function catalogueDriver(id: SupplierDriverId): SupplierDriver {
  return {
    id,
    liveSearch: () => false,
    searchParts: (ctx, query, limit) => ctx.catalogue.search(query, limit),
    getOffers: (ctx, skus) => ctx.catalogue.offers(skus),
    syncCatalogue: readFeed,
    placeOrder: (_ctx, order) => emailOrder(order),
    async testConnection(ctx) {
      if (ctx.credentials.feedUrl) await readFeed(ctx);
    },
  };
}
