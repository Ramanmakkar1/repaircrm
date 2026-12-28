import type { Prisma } from "@prisma/client";

import type { ReturnableItem, ReturnChoice } from "@/components/billing/refund-returns";
import { isStockTracked } from "@/lib/inventory/stock-moves";
import { IN_STOCK, syncSerializedStock } from "@/lib/serials";

/**
 * Goods coming back on a refunded invoice.
 *
 * HOW IT KNOWS WHAT CAN COME BACK. The stock ledger is the only witness, so
 * nothing is stored twice:
 *
 *   · counted stock: what this invoice took out (rows ending "→ invoice #N",
 *     from the till or a quote, and the bench's rows for the repair charges it
 *     bills), never more than its lines sold, less the rows this file wrote
 *     ("Customer return — invoice #N");
 *   · serialized units: the units still SOLD and attached to its lines. A
 *     returned unit is detached, so it cannot come back twice.
 *
 * Services have no rows, so they never appear. An ordinary typed invoice takes
 * nothing off the shelf, so there is nothing of it to put back either: those
 * names are returned as `neverTaken` so the dialog can say why.
 *
 * CONCURRENCY. `restockReturned` must run inside a transaction that has called
 * `lockInvoice`: two refunds of one invoice then queue, and the second reads
 * the first one's rows.
 */

type Tx = Prisma.TransactionClient;

/** A return staff can fix; callers show the message as it is. */
export class ReturnError extends Error {}

/** The end of every ledger row that took stock out for an invoice. */
export const soldOnInvoice = (number: number) => `→ invoice #${number}`;
export const returnedOnInvoice = (number: number) => `Customer return — invoice #${number}`;

/** Till sales before the reason named the invoice; matched by the moment of sale. */
export const OLD_POS_REASON = "Sold — POS";
const OLD_POS_WINDOW_MS = 30_000;

/** Holds the invoice until the transaction ends. False when it is not this shop's. */
export async function lockInvoice(tx: Tx, shopId: string, invoiceId: string): Promise<boolean> {
  const rows = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "Invoice" WHERE "id" = ${invoiceId} AND "shopId" = ${shopId} FOR UPDATE`;
  return rows.length > 0;
}

export async function loadReturnable(
  tx: Tx,
  input: { shopId: string; invoiceId: string },
): Promise<{ number: number; items: ReturnableItem[]; neverTaken: string[] }> {
  const { shopId, invoiceId } = input;
  const invoice = await tx.invoice.findFirst({
    where: { id: invoiceId, shopId },
    select: {
      number: true,
      status: true,
      createdAt: true,
      ticket: { select: { number: true } },
      ticketCharges: { where: { productId: { not: null } }, select: { productId: true, quantity: true } },
      lines: {
        where: { productId: { not: null } },
        orderBy: { sortOrder: "asc" },
        select: {
          productId: true,
          description: true,
          quantity: true,
          unitPriceCents: true,
          taxable: true,
          product: { select: { serialized: true, lowStockAt: true, stockQty: true } },
          productSerials: { where: { shopId, status: "SOLD" }, select: { id: true, serial: true } },
        },
      },
    },
  });
  // Voiding already put everything back; a draft has sold nothing yet.
  if (!invoice || invoice.status === "VOID" || invoice.status === "DRAFT") {
    return { number: invoice?.number ?? 0, items: [], neverTaken: [] };
  }

  const items: ReturnableItem[] = [];
  const counted = new Map<string, { item: ReturnableItem; tracked: boolean }>();
  for (const line of invoice.lines) {
    if (!line.productId || !line.product) continue;
    const base = { name: line.description, unitPriceCents: line.unitPriceCents, taxable: line.taxable };
    if (line.product.serialized) {
      for (const unit of line.productSerials) items.push({ ...base, key: `s:${unit.id}`, serial: unit.serial, quantity: 1 });
      continue;
    }
    const seen = counted.get(line.productId);
    if (seen) seen.item.quantity += line.quantity;
    else {
      counted.set(line.productId, {
        item: { ...base, key: `p:${line.productId}`, serial: null, quantity: line.quantity },
        tracked: isStockTracked(line.product),
      });
    }
  }
  if (counted.size === 0) return { number: invoice.number, items, neverTaken: [] };

  const back = returnedOnInvoice(invoice.number);
  const bench = invoice.ticket ? `repair #${invoice.ticket.number}` : null;
  const moves = await tx.stockAdjustment.findMany({
    where: {
      shopId,
      productId: { in: [...counted.keys()] },
      OR: [
        { reason: { endsWith: soldOnInvoice(invoice.number) } },
        { reason: back },
        {
          reason: OLD_POS_REASON,
          createdAt: {
            gte: new Date(invoice.createdAt.getTime() - 1_000),
            lte: new Date(invoice.createdAt.getTime() + OLD_POS_WINDOW_MS),
          },
        },
        ...(bench ? [{ reason: { endsWith: bench } }] : []),
      ],
    },
    select: { productId: true, delta: true, reason: true },
  });

  const neverTaken: string[] = [];
  for (const [productId, { item, tracked }] of counted) {
    const mine = moves.filter((move) => move.productId === productId);
    const out = (rows: typeof mine) => Math.max(0, -rows.reduce((sum, row) => sum + row.delta, 0));
    const onInvoice = out(mine.filter((move) => move.reason === OLD_POS_REASON || move.reason.endsWith(soldOnInvoice(invoice.number))));
    // The bench's rows count only for the charges THIS invoice bills.
    const charged = invoice.ticketCharges.filter((charge) => charge.productId === productId).reduce((sum, charge) => sum + charge.quantity, 0);
    const onBench = bench && charged > 0 ? Math.min(charged, out(mine.filter((move) => move.reason.endsWith(bench)))) : 0;
    const returned = mine.filter((move) => move.reason === back && move.delta > 0).reduce((sum, move) => sum + move.delta, 0);

    const left = Math.min(item.quantity, onInvoice + onBench);
    if (left <= 0 && tracked) neverTaken.push(item.name);
    if (left - returned > 0) items.push({ ...item, quantity: left - returned });
  }
  return { number: invoice.number, items, neverTaken };
}

/** The chosen items, checked against what can still come back. Throws ReturnError. */
export async function planReturn(
  tx: Tx,
  input: { shopId: string; invoiceId: string; choices: readonly ReturnChoice[] },
): Promise<{ number: number; items: ReturnableItem[] }> {
  if (input.choices.length === 0) return { number: 0, items: [] };
  const { number, items } = await loadReturnable(tx, input);
  const chosen = input.choices.map(({ key, quantity }) => {
    const item = items.find((candidate) => candidate.key === key);
    if (!item) throw new ReturnError("One of those items is already back in stock or was not sold on this invoice. Refresh and check the list.");
    if (quantity > item.quantity) throw new ReturnError(`Only ${item.quantity} of ${item.name.slice(0, 80)} can go back in stock from this invoice.`);
    return { ...item, quantity };
  });
  return { number, items: chosen };
}

/** Puts the chosen items back on the shelf, with their ledger rows. Call `lockInvoice` first. */
export async function restockReturned(
  tx: Tx,
  input: { shopId: string; userId: string; invoiceId: string; choices: readonly ReturnChoice[] },
): Promise<ReturnableItem[]> {
  const { shopId, userId, invoiceId } = input;
  const { number, items } = await planReturn(tx, input);
  const reason = returnedOnInvoice(number);
  const serialIds: string[] = [];

  for (const item of items) {
    const id = item.key.slice(2);
    if (item.key.startsWith("s:")) {
      serialIds.push(id);
      continue;
    }
    await tx.product.updateMany({ where: { id, shopId }, data: { stockQty: { increment: item.quantity } } });
    await tx.stockAdjustment.create({ data: { shopId, productId: id, delta: item.quantity, reason, userId } });
  }

  if (serialIds.length > 0) {
    const where = { id: { in: serialIds }, shopId, status: "SOLD" as const, invoiceLine: { invoiceId } };
    const units = await tx.productSerial.findMany({ where, select: { productId: true } });
    const moved = await tx.productSerial.updateMany({ where, data: { status: IN_STOCK, invoiceLineId: null, soldAt: null } });
    if (moved.count !== serialIds.length) throw new ReturnError("One of those units is already back in stock. Refresh and check the list.");
    await syncSerializedStock(tx, { shopId, userId, productIds: units.map((unit) => unit.productId), reason });
  }
  return items;
}

/**
 * Voiding un-sells the invoice: the counted stock it took out goes back too
 * (serialized units have releaseInvoiceSerials). Bench parts stay out, they
 * are in the device. Works from the ledger's net, so it can only undo.
 */
export async function restockVoided(tx: Tx, input: { shopId: string; userId: string; number: number }): Promise<void> {
  const { shopId, userId, number } = input;
  const taken = await tx.stockAdjustment.groupBy({
    by: ["productId"],
    where: { shopId, reason: { endsWith: soldOnInvoice(number) }, product: { serialized: false } },
    _sum: { delta: true },
  });
  for (const row of taken) {
    const quantity = -(row._sum.delta ?? 0);
    if (quantity <= 0) continue;
    await tx.product.updateMany({ where: { id: row.productId, shopId }, data: { stockQty: { increment: quantity } } });
    await tx.stockAdjustment.create({
      data: { shopId, productId: row.productId, delta: quantity, reason: `Returned to stock — invoice #${number} voided`, userId },
    });
  }
}

type EditLine = { productId: string | null; quantity: number };

/**
 * Editing an invoice that took counted stock out (it began as a quote): the
 * shelf follows the difference. Call `lockInvoice` first.
 *
 * What the old lines had but this invoice never took out (a part the bench had
 * already used, or a quote from before stock moved) stays covered, so it is
 * neither taken now nor given back. Both directions are written against the
 * invoice, so voiding or refunding it later still balances.
 */
export async function adjustForEdit(
  tx: Tx,
  input: { shopId: string; userId: string; number: number; fromQuote: boolean; before: readonly EditLine[]; after: readonly EditLine[] },
): Promise<void> {
  const { shopId, userId, number } = input;
  const ids = [...new Set([...input.before, ...input.after].flatMap((line) => (line.productId ? [line.productId] : [])))].sort();
  if (ids.length === 0) return;

  const taken = await tx.stockAdjustment.groupBy({
    by: ["productId"],
    where: { shopId, productId: { in: ids }, reason: { endsWith: soldOnInvoice(number) } },
    _sum: { delta: true },
  });
  // An ordinary typed invoice never moves counted stock, edited or not.
  if (!input.fromQuote && taken.length === 0) return;

  const products = await tx.product.findMany({
    where: { id: { in: ids }, shopId, serialized: false },
    select: { id: true, lowStockAt: true, stockQty: true },
  });
  const total = (lines: readonly EditLine[], id: string) =>
    lines.reduce((sum, line) => (line.productId === id ? sum + line.quantity : sum), 0);

  for (const id of ids) {
    const product = products.find((row) => row.id === id);
    const ledger = taken.find((row) => row.productId === id);
    // A service has no shelf, unless this invoice has already moved it.
    if (!product || (!ledger && !isStockTracked(product))) continue;
    const out = Math.max(0, -(ledger?._sum.delta ?? 0));
    const covered = Math.max(0, total(input.before, id) - out);
    const move = Math.max(0, total(input.after, id) - covered) - out;
    if (move === 0) continue;
    await tx.product.updateMany({ where: { id, shopId }, data: { stockQty: { decrement: move } } });
    await tx.stockAdjustment.create({
      data: { shopId, productId: id, delta: -move, reason: `Lines changed ${soldOnInvoice(number)}`, userId },
    });
  }
}
