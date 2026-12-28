import { db } from "@/lib/db";
import { soldOnInvoice } from "@/lib/inventory/returns";
import { quoteStockMoves, takenForRepair } from "@/lib/inventory/stock-moves";
import {
  billedElsewhere,
  billedElsewhereMessage,
  chargeIsFree,
  matchQuoteLinesToCharges,
  stockCoveredByRepair,
} from "@/lib/quote-charges";
import { newRecordLocationId } from "@/lib/location";
import { withNextNumber } from "@/lib/sequence";
import { warrantyDaysByProduct } from "@/lib/warranty";

/**
 * A quote becoming an invoice: the invoice, the quote marked CONVERTED, and
 * the stock its product lines take out, all in ONE transaction.
 *
 * Kept out of the "use server" actions file for the same reason as the POS
 * sale (app/(app)/pos/checkout.ts): an exported function there is a public
 * endpoint, and this one takes a shopId. The only way in is
 * `convertEstimateAction`, which reads the tenant from the session.
 *
 * STOCK (owner decision, 2026-12-14). Product lines leave the shelf the way a
 * POS sale or a repair part does; services and serial-tracked products do not
 * move, and parts the repair already took out at the bench are not taken out
 * again. The rules live in `quoteStockMoves` (lib/inventory/stock-moves.ts).
 *
 * TWICE. The quote is claimed with a conditional update (status still
 * convertible) inside the same transaction that writes the invoice and moves
 * the stock. A double tap or two staff converting at once: the second claim
 * matches nothing, the whole transaction rolls back, and neither a second
 * invoice nor a second stock movement is written.
 *
 * THE REPAIR'S CHARGES (QA round 3). A quote for a repair usually lists the
 * repair's own charges ("From repair"). Those lines are matched to the charges
 * (lib/quote-charges.ts): a charge not billed yet is stamped with the new
 * invoice in the same transaction, so the repair's Make invoice and the till
 * never bill it again; a charge already on a live invoice refuses the whole
 * conversion with a message naming that invoice. The stamp is conditional
 * (still unbilled), so a charge billed elsewhere a moment ago rolls it all back.
 */

export const CONVERTIBLE_QUOTE_STATUSES = ["DRAFT", "SENT", "APPROVED"] as const;

export type ConvertResult =
  | { ok: true; invoiceId: string; invoiceNumber: number; quoteNumber: number; stockMoved: number; chargesBilled: number }
  | { ok: false; reason: "missing" | "not-convertible" | "empty" | "taken" }
  /** Some of the repair's charges on the quote are already on an invoice. */
  | { ok: false; reason: "billed"; message: string };

/** Said when a charge was billed elsewhere between the check and the write. */
export const CHARGES_BILLED_MEANWHILE =
  "Some of this repair's charges were put on an invoice while you were working. Nothing was saved: look at the repair to see what is left to bill.";

class AlreadyConverted extends Error {}
class ChargesBilledMeanwhile extends Error {}

export async function convertQuoteToInvoice(ctx: { shopId: string; userId: string }, estimateId: string): Promise<ConvertResult> {
  const { shopId, userId } = ctx;
  const estimate = await db.estimate.findFirst({
    where: { id: estimateId, shopId },
    include: {
      lines: { orderBy: { sortOrder: "asc" } },
      ticket: { select: { id: true, number: true } },
    },
  });
  if (!estimate) return { ok: false, reason: "missing" };
  if (!(CONVERTIBLE_QUOTE_STATUSES as readonly string[]).includes(estimate.status)) return { ok: false, reason: "not-convertible" };
  if (estimate.lines.length === 0) return { ok: false, reason: "empty" };

  // The repair's charges the quote's lines are (From repair): never billed twice.
  const matches = estimate.ticket
    ? matchQuoteLinesToCharges(estimate.lines, await loadRepairCharges(shopId, estimate.ticket.id))
    : [];
  const conflicts = billedElsewhere(matches);
  if (conflicts.length > 0) {
    return { ok: false, reason: "billed", message: billedElsewhereMessage(conflicts, estimate.ticket?.number ?? null) };
  }
  const chargeIds = matches.filter((match) => chargeIsFree(match.charge)).map((match) => match.charge.id);

  const locationId = await newRecordLocationId(shopId, userId);
  // Warranty is snapshotted at INVOICE time, not quote time: a quote is not a
  // sale, and cover starts when the customer actually buys.
  const warranty = await warrantyDaysByProduct(
    shopId,
    estimate.lines.map((line) => line.productId),
  );
  const productIds = [...new Set(estimate.lines.map((line) => line.productId).filter((id): id is string => Boolean(id)))];

  try {
    const result = await withNextNumber(shopId, "invoice", (number) =>
      db.$transaction(async (tx) => {
        const claimed = await tx.estimate.updateMany({
          where: { id: estimate.id, shopId, status: { in: [...CONVERTIBLE_QUOTE_STATUSES] } },
          data: { status: "CONVERTED" },
        });
        if (claimed.count !== 1) throw new AlreadyConverted();

        const invoice = await tx.invoice.create({
          data: {
            shopId,
            customerId: estimate.customerId,
            ticketId: estimate.ticketId,
            estimateId: estimate.id,
            locationId,
            number,
            status: "DRAFT",
            // Carry the quote's snapshotted rate, not today's shop setting —
            // the customer approved a total computed at that rate.
            taxRateBps: estimate.taxRateBps,
            notes: estimate.notes,
            lines: {
              create: estimate.lines.map((line, index) => ({
                productId: line.productId,
                description: line.description,
                quantity: line.quantity,
                unitPriceCents: line.unitPriceCents,
                taxable: line.taxable,
                warrantyDays: line.productId ? (warranty.get(line.productId) ?? null) : null,
                sortOrder: index,
              })),
            },
          },
          select: { id: true, number: true },
        });

        // ------------------------------------------------ repair charges
        // Stamped with this invoice, so the repair shows them billed and its
        // Make invoice and the till leave them alone. Conditional: a charge
        // that went on another invoice since the check above rolls back all.
        if (chargeIds.length > 0 && estimate.ticket) {
          const stamped = await tx.ticketCharge.updateMany({
            where: {
              id: { in: chargeIds },
              shopId,
              ticketId: estimate.ticket.id,
              OR: [{ invoiceId: null }, { invoice: { status: "VOID" } }],
            },
            data: { invoiceId: invoice.id },
          });
          if (stamped.count !== chargeIds.length) throw new ChargesBilledMeanwhile();
        }

        // ------------------------------------------------------ stock
        const products = productIds.length
          ? await tx.product.findMany({
              where: { id: { in: productIds }, shopId },
              select: { id: true, serialized: true, lowStockAt: true, stockQty: true },
            })
          : [];
        const taken = new Map<string, number>();
        if (estimate.ticket) {
          for (const product of products) {
            taken.set(product.id, await takenForRepair(tx, { shopId, productId: product.id, ticketNumber: estimate.ticket.number }));
          }
        }
        // A repair charge's part leaves the shelf at the bench: what the repair
        // took, and at least what its matched charges hold, is not taken again.
        const moves = quoteStockMoves(estimate.lines, new Map(products.map((p) => [p.id, p])), stockCoveredByRepair(matches, taken));
        let stockMoved = 0;
        for (const [productId, quantity] of moves) {
          await tx.product.updateMany({ where: { id: productId, shopId }, data: { stockQty: { decrement: quantity } } });
          await tx.stockAdjustment.create({
            data: { shopId, productId, delta: -quantity, reason: `Sold — quote #${estimate.number} ${soldOnInvoice(invoice.number)}`, userId },
          });
          stockMoved += quantity;
        }

        return { invoiceId: invoice.id, invoiceNumber: invoice.number, stockMoved, chargesBilled: chargeIds.length };
      }),
    );
    return { ok: true, quoteNumber: estimate.number, ...result };
  } catch (error) {
    if (error instanceof AlreadyConverted) return { ok: false, reason: "taken" };
    if (error instanceof ChargesBilledMeanwhile) return { ok: false, reason: "billed", message: CHARGES_BILLED_MEANWHILE };
    throw error;
  }
}

/** Every charge on the repair, with the invoice it is on, for the matching. */
export async function loadRepairCharges(shopId: string, ticketId: string) {
  return db.ticketCharge.findMany({
    where: { shopId, ticketId },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      productId: true,
      description: true,
      quantity: true,
      unitPriceCents: true,
      invoice: { select: { id: true, number: true, status: true } },
    },
  });
}
