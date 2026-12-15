/**
 * Reordering from suppliers: low-stock products, the supplier offers that match
 * them, one choice per product, and draft orders grouped by supplier.
 *
 * Pure, so the Reorder screen's defaults and the server action that writes the
 * drafts can never disagree. Builds on components/inventory/restock.ts (the
 * plain "Order all low items"), adding what the supplier catalogues know:
 * today's price, whether it is in stock, and the supplier's own part number.
 */

import { suggestedReorderQty } from "@/components/inventory/purchasing";
import { onOrderByProduct, type OpenOrderLine } from "@/components/inventory/restock";

import type { SupplierOffer } from "./types";

export type ReorderProduct = {
  id: string;
  name: string;
  sku: string | null;
  upc: string | null;
  vendorSku: string | null;
  vendorId: string | null;
  vendor: { id: string; name: string; active: boolean } | null;
  stockQty: number;
  lowStockAt: number | null;
  reorderQty: number | null;
  costCents: number | null;
};

/** A catalogue line from one connected supplier. */
export type ReorderOffer = { vendorId: string; vendorName: string; offer: SupplierOffer };

export type ReorderOption = {
  vendorId: string;
  vendorName: string;
  /** Today's supplier price, or the cost on file when there is no catalogue match. */
  unitCostCents: number;
  supplierSku: string | null;
  inStock: boolean | null;
  stockQty: number | null;
  source: "catalogue" | "on-file";
};

export type ReorderItem = {
  productId: string;
  name: string;
  stockQty: number;
  quantity: number;
  options: ReorderOption[];
  /** The default choice; null when no supplier can be found. */
  chosenVendorId: string | null;
};

export type ReorderGroup = {
  vendorId: string;
  vendorName: string;
  lines: {
    productId: string;
    description: string;
    quantity: number;
    unitCostCents: number;
    supplierSku: string | null;
  }[];
};

const lower = (value: string | null | undefined) => value?.trim().toLowerCase() || null;

/** Does this catalogue line describe this product? Own supplier SKU, shop SKU, or barcode. */
export function offerMatches(product: ReorderProduct, candidate: ReorderOffer): boolean {
  const sku = lower(candidate.offer.supplierSku);
  if (product.vendorId === candidate.vendorId && sku && sku === lower(product.vendorSku)) return true;
  if (sku && sku === lower(product.sku)) return true;
  const upc = candidate.offer.upc?.trim();
  return Boolean(upc && product.upc && upc === product.upc.trim());
}

/**
 * The default supplier for one product, in this order:
 *  1. its own supplier, when that supplier has it (or did not say it is out);
 *  2. the cheapest supplier that has it in stock (then: stock unknown);
 *  3. its own supplier at the cost on file;
 *  4. whoever lists it at all.
 */
export function chooseOption(product: ReorderProduct, options: readonly ReorderOption[]): string | null {
  const own = options.find((option) => option.vendorId === product.vendorId && option.source === "catalogue");
  if (own && own.inStock !== false) return own.vendorId;
  const byPrice = [...options].filter((o) => o.source === "catalogue").sort((a, b) => a.unitCostCents - b.unitCostCents);
  const inStock = byPrice.find((option) => option.inStock === true) ?? byPrice.find((option) => option.inStock === null);
  if (inStock) return inStock.vendorId;
  const onFile = options.find((option) => option.source === "on-file");
  if (onFile) return onFile.vendorId;
  return options[0]?.vendorId ?? null;
}

/**
 * Every low product not already coming, with its supplier options.
 * Products already on an open order are counted and left out, as in restock.ts.
 */
export function planReorder(
  products: readonly ReorderProduct[],
  offers: readonly ReorderOffer[],
  openLines: readonly OpenOrderLine[],
): { items: ReorderItem[]; alreadyOrdered: number } {
  const coming = onOrderByProduct(openLines);
  const items: ReorderItem[] = [];
  let alreadyOrdered = 0;

  for (const product of products) {
    if ((coming.get(product.id) ?? 0) > 0) {
      alreadyOrdered++;
      continue;
    }
    const options: ReorderOption[] = [];
    const seen = new Set<string>();
    for (const candidate of offers) {
      if (seen.has(candidate.vendorId) || !offerMatches(product, candidate)) continue;
      seen.add(candidate.vendorId);
      options.push({
        vendorId: candidate.vendorId,
        vendorName: candidate.vendorName,
        unitCostCents: candidate.offer.priceCents ?? Math.max(0, product.costCents ?? 0),
        supplierSku: candidate.offer.supplierSku,
        inStock: candidate.offer.inStock,
        stockQty: candidate.offer.stockQty,
        source: "catalogue",
      });
    }
    if (product.vendorId && product.vendor?.active && !seen.has(product.vendorId)) {
      options.push({
        vendorId: product.vendorId,
        vendorName: product.vendor.name,
        unitCostCents: Math.max(0, product.costCents ?? 0),
        supplierSku: product.vendorSku,
        inStock: null,
        stockQty: null,
        source: "on-file",
      });
    }
    options.sort((a, b) => a.unitCostCents - b.unitCostCents || a.vendorName.localeCompare(b.vendorName));
    items.push({
      productId: product.id,
      name: product.name,
      stockQty: product.stockQty,
      quantity: suggestedReorderQty(product),
      options,
      chosenVendorId: chooseOption(product, options),
    });
  }
  return { items, alreadyOrdered };
}

/**
 * The owner's choices → one group of lines per supplier. A choice naming a
 * supplier that is not one of that product's options is ignored (the form is
 * client input), as is a quantity outside 1..10,000.
 */
export function groupReorder(
  items: readonly ReorderItem[],
  choices: ReadonlyMap<string, { vendorId: string | null; quantity: number }>,
): ReorderGroup[] {
  const groups = new Map<string, ReorderGroup>();
  for (const item of items) {
    const choice = choices.get(item.productId);
    if (!choice?.vendorId) continue;
    const option = item.options.find((o) => o.vendorId === choice.vendorId);
    if (!option) continue;
    const quantity = Math.round(choice.quantity);
    if (!Number.isFinite(quantity) || quantity < 1 || quantity > 10_000) continue;
    const group = groups.get(option.vendorId) ?? { vendorId: option.vendorId, vendorName: option.vendorName, lines: [] };
    group.lines.push({
      productId: item.productId,
      description: item.name,
      quantity,
      unitCostCents: option.unitCostCents,
      supplierSku: option.supplierSku,
    });
    groups.set(option.vendorId, group);
  }
  return [...groups.values()].sort((a, b) => a.vendorName.localeCompare(b.vendorName));
}
