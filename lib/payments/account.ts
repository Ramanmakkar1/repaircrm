/**
 * Which Stripe account a shop's calls go to.
 *
 * A one-function module, split out of ./connect.ts on purpose: connect.ts
 * imports `node:crypto` to sign its OAuth `state`, and every other file in
 * lib/payments needs THIS and nothing else from it. Keeping them together
 * dragged `node:crypto` into the import graph of the background-jobs runner,
 * which Next also compiles for the Edge runtime — a warning on every build for
 * a dependency nothing there actually uses.
 */

import { db } from "@/lib/db";

/**
 * The connected account id for a shop, or null for direct mode.
 *
 * EVERY Stripe call made on a shop's behalf passes this to `stripeFetch`. It
 * is read from the database by shopId — never accepted from a caller — so the
 * account a charge lands in is decided by the tenant boundary, not the wire.
 *
 * Null is not an error: a shop that never onboarded through Connect runs on
 * the platform key, which is how every shop worked before Connect existed.
 */
export async function accountFor(shopId: string): Promise<string | null> {
  const shop = await db.shop.findUnique({
    where: { id: shopId },
    select: { stripeAccountId: true },
  });
  return shop?.stripeAccountId ?? null;
}

/**
 * SAVED CARDS AND CARD READERS BELONG TO ONE ACCOUNT.
 *
 * A Stripe customer, a saved card and a Terminal location only exist on the
 * account they were made on. When a shop disconnects, the account they belong
 * to is remembered here (a key in `Shop.settings`) and they are set aside:
 * nothing uses them. Reconnecting the same account brings them back; connecting
 * a different one clears them (saveConnection in ./connect.ts).
 */
export const TERMINAL_LOCATION_KEY = "stripeTerminalLocationId";
export const PREVIOUS_ACCOUNT_KEY = "stripePreviousAccountId";

export const STRIPE_LEFT =
  "Stripe was disconnected from this shop. Connect it again in Settings, then Payments, to use saved cards and card readers.";

/** The account this shop disconnected from and has not replaced, or null. */
export function previousStripeAccount(settings: unknown): string | null {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) return null;
  const value = (settings as Record<string, unknown>)[PREVIOUS_ACCOUNT_KEY];
  return typeof value === "string" && value ? value : null;
}

/** True while this shop's saved cards belong to an account it has left. */
export async function savedCardsSetAside(shopId: string): Promise<boolean> {
  const shop = await db.shop.findUnique({ where: { id: shopId }, select: { settings: true } });
  return previousStripeAccount(shop?.settings) !== null;
}
