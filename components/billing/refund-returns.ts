import { calcTotals } from "@/lib/money";

/**
 * Which items came back with a refund. Pure, shared by the refund dialog and
 * the server action; the stock itself moves in lib/inventory/returns.ts.
 */

/** One thing on the invoice that left the shelf and can still go back on it. */
export type ReturnableItem = {
  /** "p:<productId>" for counted stock, "s:<serialId>" for one serialized unit. */
  key: string;
  name: string;
  serial: string | null;
  /** The most that can still come back: sold on this invoice, less already returned. */
  quantity: number;
  unitPriceCents: number;
  taxable: boolean;
};

export type ReturnChoice = { key: string; quantity: number };

/** The reason that means goods came back over the counter. */
export const ITEM_RETURNED = "Item returned";

/**
 * What "Item returned" starts on. A refund is an amount, not a list of lines,
 * so this only fills in what the amount makes plain: everything when all the
 * money goes back, the item whose price it is, or the only item there is.
 * Anything else starts empty and the person says what came back.
 */
export function defaultReturns(
  items: readonly ReturnableItem[],
  amountCents: number,
  refundableCents: number,
  taxRateBps: number,
): Record<string, number> {
  if (items.length === 0 || amountCents <= 0) return {};
  if (amountCents >= refundableCents) {
    return Object.fromEntries(items.map((item) => [item.key, item.quantity]));
  }
  for (const item of items) {
    for (let quantity = 1; quantity <= Math.min(item.quantity, 100); quantity += 1) {
      const line = { quantity, unitPriceCents: item.unitPriceCents, taxable: item.taxable };
      const { totalCents, subtotalCents } = calcTotals([line], taxRateBps);
      if (amountCents === totalCents || amountCents === subtotalCents) return { [item.key]: quantity };
    }
  }
  return items.length === 1 && items[0].quantity === 1 ? { [items[0].key]: 1 } : {};
}

/** Reads the dialog's `returns` field. Null when it is not a list of whole, positive amounts. */
export function parseReturns(raw: FormDataEntryValue | null): ReturnChoice[] | null {
  const text = String(raw ?? "").trim();
  if (!text) return [];
  let rows: unknown;
  try {
    rows = JSON.parse(text);
  } catch {
    return null;
  }
  if (!Array.isArray(rows) || rows.length > 500) return null;
  const choices = new Map<string, number>();
  for (const row of rows as { key?: unknown; quantity?: unknown }[]) {
    const key = row?.key;
    const quantity = row?.quantity;
    if (typeof key !== "string" || !Number.isInteger(quantity) || (quantity as number) < 1) return null;
    // The same item listed twice adds up, so it cannot slip past the limit.
    choices.set(key, (choices.get(key) ?? 0) + (quantity as number));
  }
  return [...choices].map(([key, quantity]) => ({ key, quantity }));
}

/** "2 × Case, Pixel 8 (IMEI 123)" for the audit line and the toast. */
export function returnedWords(items: readonly { name: string; serial: string | null; quantity: number }[]): string {
  return items
    .map((item) => `${item.quantity > 1 ? `${item.quantity} × ` : ""}${item.name}${item.serial ? ` (${item.serial})` : ""}`)
    .join(", ");
}
