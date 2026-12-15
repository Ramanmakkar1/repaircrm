import type { Prisma } from "@prisma/client";

/**
 * The one rule for "does selling this move stock", shared by the POS, repair
 * parts and a quote turned into an invoice.
 *
 * A product is COUNTED when it has a reorder point, or something on the shelf.
 * One with neither (lowStockAt null and nothing in stock) is a service: labour,
 * a bench fee, data recovery. Stock (components/inventory/format.ts) already
 * shows it as "not tracked", so selling it must not drive it to -1, -2, ...
 * (QA HE-30). The POS register uses the same test for its stock hints
 * (components/pos/types.ts `tracksStock`).
 */
export function isStockTracked(product: { lowStockAt: number | null; stockQty: number }): boolean {
  return product.lowStockAt !== null || product.stockQty > 0;
}

type Tx = Prisma.TransactionClient;

/**
 * How many of `productId` a repair has taken off the shelf and not put back,
 * from the stock ledger: every bench movement (moveChargeStock in
 * app/(app)/tickets/actions.ts) is written with a reason ending in
 * "repair #N" ("Used on", "Quantity changed on", "Taken off").
 */
export async function takenForRepair(tx: Tx, input: { shopId: string; productId: string; ticketNumber: number }): Promise<number> {
  const moved = await tx.stockAdjustment.aggregate({
    where: { shopId: input.shopId, productId: input.productId, reason: { endsWith: `repair #${input.ticketNumber}` } },
    _sum: { delta: true },
  });
  return Math.max(0, -(moved._sum.delta ?? 0));
}

export type QuoteStockLine = { productId: string | null; quantity: number };

/**
 * The stock a quote's lines take out when it becomes an invoice, per product.
 *
 * Product lines leave the shelf exactly as a POS sale or a repair part does,
 * with three exceptions so nothing is ever counted out twice or wrongly:
 *
 *   · services (isStockTracked false) have no stock to move;
 *   · serial-tracked products are sold unit by unit (lib/serials.ts), and a
 *     quote names no unit, so they are left to that flow, as repair parts are;
 *   · a quote for a repair often lists the repair's own parts ("From repair"),
 *     and those left the shelf at the bench when they were charged. What the
 *     repair already took for a product is subtracted, so the same part is not
 *     taken out a second time.
 *
 * Pure: `products` and `takenOnRepair` are read by the caller.
 */
export function quoteStockMoves(
  lines: readonly QuoteStockLine[],
  products: ReadonlyMap<string, { serialized: boolean; lowStockAt: number | null; stockQty: number }>,
  takenOnRepair: ReadonlyMap<string, number> = new Map(),
): Map<string, number> {
  const wanted = new Map<string, number>();
  for (const line of lines) {
    if (!line.productId) continue;
    const product = products.get(line.productId);
    if (!product || product.serialized || !isStockTracked(product)) continue;
    const qty = Math.max(0, Math.round(Number(line.quantity) || 0));
    wanted.set(line.productId, (wanted.get(line.productId) ?? 0) + qty);
  }
  const moves = new Map<string, number>();
  for (const [productId, qty] of wanted) {
    const out = qty - (takenOnRepair.get(productId) ?? 0);
    if (out > 0) moves.set(productId, out);
  }
  return moves;
}
