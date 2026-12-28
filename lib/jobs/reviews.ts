/**
 * The post-pickup review request.
 *
 * A plain server module — NOT "use server". Nothing here is callable from the
 * browser: the runner in lib/jobs/index.ts passes the shopId in, the same way
 * the campaign engine is called.
 *
 * THE QUEUE IS THE TICKET ITSELF
 * ------------------------------
 * There is no queue table. A ticket qualifies when it carries a `pickedUpAt`
 * older than the shop's delay and has no `reviewRequestedAt` — so the counter
 * pressing "Mark picked up" IS the enqueue, and the stamp is the claim.
 *
 * `reviewRequestedAt` means a request really went. One try is all a repair gets:
 * an opt-out or a bounce leaves its outbox row (`reference`) and that row, not a
 * false stamp, is what stops a second try.
 *
 * NO BACKLOG. Only requests that fell due since the channel came on
 * (lib/comms/switched-on.ts), and in the last week, are sent. Switching email on
 * after a month never asks a month of customers at once.
 */

import { db } from "@/lib/db";
import { sendEmail, sendSms } from "@/lib/comms";
import { messagingOnSince } from "@/lib/comms/switched-on";
import {
  readReviewSettings,
  renderReviewMessage,
  safeExternalUrl,
} from "@/components/settings/checkin-meta";

/** Enough to clear a busy Saturday; small enough that one pass stays quick. */
const MAX_PER_RUN = 50;

/** A request this late is no longer about the visit. */
const MAX_LATE_MS = 7 * 24 * 60 * 60 * 1000;

export type ReviewRunResult = {
  sent: number;
  errors: string[];
};

export async function runDueReviewRequestsForShop(
  shopId: string,
): Promise<ReviewRunResult> {
  const result: ReviewRunResult = { sent: 0, errors: [] };

  const shop = await db.shop.findUnique({
    where: { id: shopId },
    select: { name: true, settings: true },
  });
  if (!shop) return result;

  const settings = readReviewSettings(shop.settings);
  if (!settings.enabled) return result;

  // No link, no request. A review ask with nowhere to go is worse than silence.
  const link = safeExternalUrl(settings.url);
  if (!link) {
    result.errors.push("reviews are on but the review link is missing or not a web address");
    return result;
  }

  const cutoff = new Date(Date.now() - settings.delayHours * 60 * 60 * 1000);

  const on = await messagingOnSince(shopId);
  if (!on.EMAIL && !on.SMS) return result;
  const oldest = Date.now() - MAX_LATE_MS;
  /** The earliest pickup whose request fell due after this channel came on. */
  const from = (since: Date) => new Date(Math.max(since.getTime(), oldest) - settings.delayHours * 60 * 60 * 1000);

  const tried = await db.communicationLog.findMany({
    where: { shopId, direction: "OUT", providerMessageId: { startsWith: "review:" }, createdAt: { gte: new Date(oldest - 24 * 60 * 60 * 1000) } },
    select: { providerMessageId: true },
  });

  const tickets = await db.ticket.findMany({
    where: {
      shopId,
      id: { notIn: tried.map((row) => (row.providerMessageId as string).slice("review:".length)) },
      pickedUpAt: { not: null, lte: cutoff },
      reviewRequestedAt: null,
      // Somebody we can actually reach: an address, or a mobile they asked us
      // to text. Anyone else stays pending rather than burning their one shot.
      OR: [
        ...(on.EMAIL ? [{ pickedUpAt: { gte: from(on.EMAIL) }, customer: { email: { not: null } } }] : []),
        ...(on.SMS ? [{ pickedUpAt: { gte: from(on.SMS) }, customer: { smsOptIn: true, mobile: { not: null } } }] : []),
      ],
    },
    orderBy: { pickedUpAt: "asc" },
    take: MAX_PER_RUN,
    select: {
      id: true,
      number: true,
      customerId: true,
      customer: {
        select: { firstName: true, email: true, mobile: true, smsOptIn: true },
      },
    },
  });

  for (const ticket of tickets) {
    const body = renderReviewMessage(settings.template, {
      customer: ticket.customer.firstName,
      shop: shop.name,
      link,
    });

    try {
      const useSms = Boolean(on.SMS) && ticket.customer.smsOptIn && Boolean(ticket.customer.mobile);
      // Claimed first, so two passes cannot both ask; given back if it did not go.
      const claimed = await db.ticket.updateMany({
        where: { id: ticket.id, shopId, reviewRequestedAt: null },
        data: { reviewRequestedAt: new Date() },
      });
      if (claimed.count === 0) continue;
      const reference = `review:${ticket.id}`;

      const outcome = useSms
        ? await sendSms({
            shopId,
            customerId: ticket.customerId,
            ticketId: ticket.id,
            reference,
            body,
            portalPath: `/portal/tickets/${ticket.id}`,
          })
        : await sendEmail({
            shopId,
            customerId: ticket.customerId,
            ticketId: ticket.id,
            reference,
            subject: `How did we do?`,
            body,
            context: `Ticket #${ticket.number} · ${shop.name}`,
            portalPath: `/portal/tickets/${ticket.id}`,
          });

      if (outcome.ok) result.sent += 1;
      else await db.ticket.updateMany({ where: { id: ticket.id, shopId }, data: { reviewRequestedAt: null } });
    } catch (error) {
      result.errors.push(
        `ticket #${ticket.number}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  return result;
}
