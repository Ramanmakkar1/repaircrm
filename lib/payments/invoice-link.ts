import { accountFor } from "./account";
import { createInvoiceCheckout } from "./checkout";
import { paymentsLive } from "./config";
import { createSquareInvoicePaymentLink, squareConnectionStatus } from "./square";

/**
 * The hosted page a customer pays one invoice on, at the provider THIS shop
 * connected. One rule for the portal's Pay button and the counter's pay link:
 *
 *   1. the shop's own Stripe account
 *   2. the shop's own Square account
 *   3. the server's Stripe key, for a shop that connected neither
 *
 * Square comes before 3 on purpose. The server having a Stripe key says nothing
 * about this shop, and checking it first sent the customers of a Square-only
 * shop to the server owner's Stripe, so the shop never got the money.
 */
export async function createInvoicePaymentLink(input: {
  shopId: string;
  invoiceId: string;
  /** Portal callers pass it, so a customer can only pay their own invoice. */
  customerId?: string;
}): Promise<{ ok: true; url: string } | { ok: false; reason: string }> {
  const { shopId, invoiceId, customerId } = input;
  const stripe = paymentsLive();

  if (!(stripe && (await accountFor(shopId))) && (await squareConnectionStatus(shopId)).connected) {
    return createSquareInvoicePaymentLink({ shopId, invoiceId, customerId });
  }
  if (!stripe) return { ok: false, reason: "Connect Stripe or Square before creating a payment link." };
  const result = await createInvoiceCheckout(invoiceId, customerId ? { shopId, customerId } : { shopId });
  return result.ok ? { ok: true, url: result.url } : { ok: false, reason: result.reason };
}

/** Can this shop's customers pay on a hosted page at all, whichever provider it is? */
export async function takesOnlinePayments(shopId: string): Promise<boolean> {
  return paymentsLive() || (await squareConnectionStatus(shopId)).connected;
}
