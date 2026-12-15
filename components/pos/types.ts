/**
 * Shapes shared between the POS register (client) and its server action.
 *
 * Nothing here may import Prisma — the register is a Client Component and this
 * module travels with it. Payment methods are a plain string union that mirrors
 * the `PaymentMethod` enum in schema.prisma, plus a UI-only SPLIT choice.
 * Split saves separate CASH and CARD rows; it never adds a database method.
 */

import { isStockTracked } from "@/lib/inventory/stock-moves";
import type { SaleDiscount } from "./discount";

export type TenderMethod = "CASH" | "CARD" | "CHECK" | "OTHER" | "CREDIT" | "SPLIT";

export const TENDER_METHODS: readonly TenderMethod[] = [
  "CASH",
  "CARD",
  "CHECK",
  "OTHER",
  "CREDIT",
];

export const METHOD_LABELS: Record<TenderMethod, string> = {
  CASH: "Cash",
  CARD: "Card",
  CHECK: "Check",
  OTHER: "Other",
  CREDIT: "Store credit",
  SPLIT: "Cash + card",
};

/** A sellable product, as the register grid needs it. */
export type PosProduct = {
  id: string;
  name: string;
  priceCents: number;
  taxable: boolean;
  stockQty: number;
  sku: string | null;
  upc: string | null;
  category: string | null;
  /** Private product photo; category imagery is used only when no photo exists. */
  imageUrl?: string | null;
  /** Key of a catalog picture chosen on purpose (see lib/catalog); null = pick it from the name. */
  catalogImage?: string | null;
  lowStockAt: number | null;
  /** True when every unit is tracked by serial number. */
  serialized: boolean;
  /** The units currently in stock. Only populated for serialized products. */
  serials: PosSerial[];
};

/** One physical unit of a serialized product, ready to sell. */
export type PosSerial = { id: string; serial: string };

/**
 * Whether a product is a countable thing rather than a service.
 *
 * The schema has no "track stock" flag, but it does document `lowStockAt` as
 * the reorder threshold, with null meaning "no low-stock alerts for this one" —
 * which is exactly what a labour line is. Treating null-threshold-and-no-stock
 * as untracked keeps every hourly rate on the register from wearing a red
 * out-of-stock dot forever. The sale itself uses the same rule, so a service
 * never moves stock either (lib/inventory/stock-moves.ts).
 */
export function tracksStock(product: {
  stockQty: number;
  lowStockAt: number | null;
}): boolean {
  return isStockTracked(product);
}

/** A customer the sale can be attached to. */
export type PosCustomer = {
  id: string;
  label: string;
  phone?: string | null;
  email?: string | null;
  creditBalanceCents: number;
  /** The rate this customer is taxed at, already resolved (see lib/tax.ts). */
  taxRateBps: number;
  taxExempt: boolean;
};

/**
 * An open ticket carrying work that has not been billed yet.
 *
 * This is the bridge the owner asked for: a repair finishes at the bench, the
 * customer walks up to the counter, and the cashier rings the job through the
 * same register as a phone case instead of detouring to the ticket screen to
 * raise an invoice.
 */
export type PosTicket = {
  id: string;
  number: number;
  customerId: string;
  customerLabel: string;
  subject: string;
  /** The un-invoiced charges only — the ones this sale would consume. */
  charges: PosTicketCharge[];
  /** Tax-exclusive sum of those charges, for the picker list. */
  subtotalCents: number;
  /** Deposits taken at intake and not yet applied or refunded, in cents. */
  depositCents: number;
};

/**
 * A repair that is ready to collect, as the register's "Ready for pickup" tab
 * shows it. What the counter does with it depends on its money:
 *
 *   bill  — charges nobody has invoiced yet: "Add to bill" puts the repair on
 *           this sale (the deposit comes off), then Pay, then Hand over.
 *   owed  — already invoiced and not settled: take the money on that invoice.
 *   paid  — nothing owed: just hand the device over.
 *   none  — nothing billed and no charges: open the repair to add the work.
 */
export type PosPickup = {
  id: string;
  number: number;
  customerLabel: string;
  /** What was fixed: the repair's title ("iPhone 13 — Cracked screen"). */
  subject: string;
  /** "Ready since 1:40 PM" / "Ready since Sat", in the shop's own time. */
  readyLabel: string;
  kind: "bill" | "owed" | "paid" | "none";
  /** bill: an estimate of what is left after the deposit; owed: the balance. */
  dueCents: number;
  /** Deposit held against the repair (bill only). */
  depositCents: number;
  /** The invoice to take the balance on (owed only). */
  invoiceId: string | null;
  /** none only: the price quoted at check-in, which the till can put on the bill in one tap. */
  quotedCents?: number | null;
  /** The device family's photo (/images/...), or null when no device is recorded. */
  devicePhoto?: string | null;
};

export type PosTicketCharge = {
  id: string;
  description: string;
  quantity: number;
  unitPriceCents: number;
  taxable: boolean;
};

/**
 * One row in the client-side cart.
 *
 * `productId === null` marks a custom (typed-at-the-counter) item: its price is
 * the only price the server has to go on. Catalogue rows carry a productId and
 * the server re-reads name/price/taxable from the database, so a tampered
 * client can never set its own price on a real product.
 *
 * `ticketChargeId` marks a LOCKED line pulled off a repair ticket. Its quantity
 * and price are the ticket's, not the cashier's — the customer was quoted them
 * on the bench — so the register renders it read-only and the server re-reads
 * both from the TicketCharge row anyway.
 */

export type CartLine = {
  /** Stable client-only key; never sent to the server. */
  key: string;
  productId: string | null;
  name: string;
  unitPriceCents: number;
  taxable: boolean;
  quantity: number;
  /** Stock level at page load, for the low/out-of-stock hint. Null for custom. */
  stockQty: number | null;
  /**
   * The exact unit being sold, on a serialized line. A serialized line is
   * always quantity 1 — one row per physical thing — so ringing up two
   * handsets is two lines with two serials, which is also the only way the
   * receipt can say which one the customer walked out with.
   */
  serial?: string | null;
  /** Set on locked ticket lines; null on catalogue and custom lines. */
  ticketChargeId?: string | null;
  /** The ticket a locked line came off, for grouping and the header label. */
  ticketId?: string | null;
  ticketNumber?: number | null;
};

/** True for a line pulled off a repair ticket — read-only in the cart. */
export function isTicketLine(line: CartLine): boolean {
  return Boolean(line.ticketChargeId);
}

/** True for a line that carries one serialized unit — quantity is fixed at 1. */
export function isSerialLine(line: CartLine): boolean {
  return Boolean(line.serial);
}

/** What the register posts to `checkoutAction`. */
export type CheckoutInput = {
  lines: {
    productId: string | null;
    /** Only trusted for custom lines. */
    description: string;
    /** Only trusted for custom lines. */
    unitPriceCents: number;
    /** Only trusted for custom lines. */
    taxable: boolean;
    quantity: number;
    /**
     * The serialized unit this line sells. The server re-checks that it is in
     * stock for that product before marking it SOLD.
     */
    serial?: string | null;
    /**
     * Set for a line pulled off a ticket. Nothing else about the line is
     * trusted then: the server re-reads description, quantity, price and
     * taxability from the TicketCharge row.
     */
    ticketChargeId?: string | null;
  }[];
  customerId: string | null;
  method: TenderMethod;
  reference: string | null;
  /** Cash only: what the customer handed over, in cents. */
  tenderedCents: number | null;
  cashAmountCents?: number | null;
  /**
   * Set when the card was taken on a Stripe Terminal reader before the sale was
   * rung up. The server retrieves that intent from Stripe and refuses the sale
   * unless the shop and the amount both match — an id from the browser is a
   * claim, not a receipt.
   */
  terminalPaymentIntentId?: string | null;
  /** Completed Square Terminal checkout, verified again by the server. */
  squareTerminalCheckoutId?: string | null;
  /** Money off the whole sale (components/pos/discount.ts); priced again by the server. */
  discount?: SaleDiscount | null;
};

export type CheckoutResult =
  | {
      ok: true;
      invoiceId: string;
      number: number;
      totalCents: number;
      /** How much of the total a ticket deposit covered. */
      depositAppliedCents: number;
      changeDueCents: number;
      method: TenderMethod;
      /** Set when the sale billed a repair ticket, so the receipt can link it. */
      ticketId: string | null;
      ticketNumber: number | null;
    }
  | { ok: false; error: string };
