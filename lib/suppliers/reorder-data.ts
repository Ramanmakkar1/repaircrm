import { db } from "@/lib/db";

import { planReorder, type ReorderOffer } from "./reorder";

/**
 * Everything the Reorder screen and its action need, read once, all scoped by
 * the session's shopId: the low products, what is already coming, and the
 * catalogue lines from connected suppliers that match those products by
 * supplier SKU, shop SKU or barcode.
 */
export async function loadReorderPlan(shopId: string) {
  const [low, openLines] = await Promise.all([
    db.product.findMany({
      where: { shopId, active: true, lowStockAt: { gte: db.product.fields.stockQty } },
      orderBy: { name: "asc" },
      take: 300,
      select: {
        id: true,
        name: true,
        sku: true,
        upc: true,
        vendorSku: true,
        vendorId: true,
        vendor: { select: { id: true, name: true, active: true } },
        stockQty: true,
        lowStockAt: true,
        reorderQty: true,
        costCents: true,
      },
    }),
    // PurchaseOrderLine has no shopId of its own: it is reached through its order, which does.
    db.purchaseOrderLine.findMany({
      where: { productId: { not: null }, purchaseOrder: { shopId, status: { in: ["DRAFT", "ORDERED", "PARTIAL"] } } },
      select: { productId: true, quantity: true, receivedQty: true },
    }),
  ]);

  const skus = [...new Set(low.flatMap((p) => [p.vendorSku, p.sku]).filter((v): v is string => Boolean(v)))];
  const upcs = [...new Set(low.map((p) => p.upc).filter((v): v is string => Boolean(v)))];
  const parts =
    skus.length + upcs.length === 0
      ? []
      : await db.supplierPart.findMany({
          where: {
            shopId,
            connection: { shopId, status: { not: "disconnected" }, vendor: { active: true } },
            OR: [
              ...(skus.length ? [{ supplierSku: { in: skus } }] : []),
              ...(upcs.length ? [{ upc: { in: upcs } }] : []),
            ],
          },
          take: 2_000,
          select: {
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
            connection: { select: { vendorId: true, vendor: { select: { name: true } } } },
          },
        });

  const offers: ReorderOffer[] = parts.map(({ connection, ...offer }) => ({
    vendorId: connection.vendorId,
    vendorName: connection.vendor.name,
    offer,
  }));
  return planReorder(low, offers, openLines);
}
