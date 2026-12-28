/**
 * Appointment reminders — "you're booked in tomorrow at 10".
 *
 * A plain server module, like lib/jobs/reviews.ts: not "use server", called by
 * the runner with a shopId.
 *
 * THE WINDOW, AND WHY IT HAS TWO EDGES
 * ------------------------------------
 *   startsAt >= now       a reminder for a slot that has already begun is not
 *                         a reminder, it is a reproach.
 *   startsAt <= now + 24h the shop's promise to the customer.
 *
 * `reminderSentAt` is stamped before the message is handed over, so two passes
 * cannot both send it, and taken off again if it did not go: the diary shows
 * "Reminder sent" only for one that was.
 *
 * TRYING AGAIN. Every try leaves an outbox row carrying the appointment and its
 * time (`reference`), and those rows are the count: a try that plainly failed is
 * repeated after the waits in RETRY_AFTER_MIN, then given up. Anything else is
 * final: sent, an opt-out, no address, or no answer from the provider (it may
 * have gone out, and a second reminder is worse than none). Nothing is ever
 * sent once the appointment has started; a moved appointment starts afresh.
 *
 * SWITCHED OFF. With email or texting off nothing is tried or marked. When it
 * comes on, only appointments still inside the 24 hours get their reminder.
 */

import { db } from "@/lib/db";
import { sendEmail, sendSms } from "@/lib/comms";
import { emailDriverName, smsDriverName } from "@/lib/comms/config";
import { NO_ANSWER } from "@/lib/comms/status";
import { dayWords, safeTimeZone, timeIn } from "@/lib/dashboard/logic";

const HORIZON_MS = 24 * 60 * 60 * 1000;

/** A morning's worth of bookings; more than any one shop sends in a pass. */
const MAX_PER_RUN = 50;

/** Minutes to wait before the second and third (last) try. */
const RETRY_AFTER_MIN = [10, 60];

/** Names one appointment at one time on its outbox rows. */
const referenceFor = (id: string, startsAt: Date) => `reminder:${id}:${startsAt.getTime()}`;

export type ReminderRunResult = {
  sent: number;
  errors: string[];
};

export async function runDueAppointmentRemindersForShop(
  shopId: string,
): Promise<ReminderRunResult> {
  const result: ReminderRunResult = { sent: 0, errors: [] };

  const now = new Date();
  const horizon = new Date(now.getTime() + HORIZON_MS);

  const shop = await db.shop.findUnique({
    where: { id: shopId },
    select: { name: true, phone: true, timezone: true },
  });
  if (!shop) return result;
  const zone = safeTimeZone(shop.timezone);

  const emailOn = emailDriverName() !== "log";
  const smsOn = smsDriverName() !== "log";
  if (!emailOn && !smsOn) return result;

  // Every try for anything in the window is at most a day old.
  const tries = await db.communicationLog.findMany({
    where: { shopId, direction: "OUT", providerMessageId: { startsWith: "reminder:" }, createdAt: { gte: new Date(now.getTime() - HORIZON_MS - 60 * 60_000) } },
    orderBy: { createdAt: "asc" },
    select: { providerMessageId: true, status: true, createdAt: true },
  });
  const settled = new Set<string>();
  const failures = new Map<string, Date[]>();
  for (const row of tries) {
    const key = row.providerMessageId as string;
    if (!row.status.startsWith("failed") || row.status === NO_ANSWER) settled.add(key);
    else failures.set(key, [...(failures.get(key) ?? []), row.createdAt]);
  }
  /** Settled, out of tries, or still waiting for the next one. */
  const notYet = (key: string) => {
    const failed = failures.get(key) ?? [];
    if (settled.has(key) || failed.length > RETRY_AFTER_MIN.length) return true;
    return failed.length > 0 && now.getTime() - failed[failed.length - 1].getTime() < RETRY_AFTER_MIN[failed.length - 1] * 60_000;
  };
  const waiting = [...settled, ...failures.keys()].filter(notYet).map((key) => key.split(":"));

  const appointments = await db.appointment.findMany({
    where: {
      shopId,
      // Left out by the query, so they cannot crowd out ones never tried.
      NOT: waiting.map(([, id, at]) => ({ id, startsAt: new Date(Number(at)) })),
      status: "SCHEDULED",
      startsAt: { gt: now, lte: horizon },
      reminderSentAt: null,
      // A booking with nobody attached (a bench block, a delivery window) has
      // no one to remind.
      customerId: { not: null },
    },
    orderBy: { startsAt: "asc" },
    take: MAX_PER_RUN,
    select: {
      id: true,
      title: true,
      startsAt: true,
      customerId: true,
      ticketId: true,
      customer: {
        select: { firstName: true, mobile: true, smsOptIn: true },
      },
      location: { select: { name: true } },
    },
  });

  for (const appointment of appointments) {
    const customerId = appointment.customerId;
    const customer = appointment.customer;
    if (!customerId || !customer) continue;

    const when = formatWhen(appointment.startsAt, now, zone);
    const body = [
      `Hi ${customer.firstName}, a reminder about your appointment with ${shop.name}:`,
      `${appointment.title} — ${when}${appointment.location ? ` at ${appointment.location.name}` : ""}.`,
      shop.phone
        ? `If you need to move it, give us a call on ${shop.phone}.`
        : "Let us know if you need to move it.",
    ].join("\n\n");

    const canText = customer.smsOptIn && Boolean(customer.mobile);
    const useSms = canText && smsOn;
    // Their only way in is switched off: nothing is tried, so it can still go if it comes on.
    if (!useSms && !emailOn) continue;
    // Slow sends before this one may have carried us past its start.
    if (appointment.startsAt.getTime() <= Date.now()) continue;

    const mine = { id: appointment.id, shopId, startsAt: appointment.startsAt, status: "SCHEDULED" as const };
    const claimed = await db.appointment.updateMany({ where: { ...mine, reminderSentAt: null }, data: { reminderSentAt: now } });
    if (claimed.count === 0) continue;

    let sent = false;
    const reference = referenceFor(appointment.id, appointment.startsAt);
    try {
      const outcome = useSms
        ? await sendSms({
            shopId,
            customerId,
            ticketId: appointment.ticketId,
            reference,
            // One line, because it is a text: the paragraphs above are an email.
            body: `Reminder: ${appointment.title} — ${when} at ${shop.name}.`,
          })
        : await sendEmail({
            shopId,
            customerId,
            ticketId: appointment.ticketId,
            reference,
            subject: `Reminder: ${appointment.title}`,
            body,
            context: `${when} · ${shop.name}`,
          });

      sent = outcome.ok;
      if (sent) result.sent += 1;
    } catch (error) {
      result.errors.push(
        `${appointment.title}: ${error instanceof Error ? error.message : String(error)}`,
      );
      // It broke somewhere between sending and noting it: treat it as sent.
      sent = true;
    }
    if (!sent) await db.appointment.updateMany({ where: { id: appointment.id, shopId, reminderSentAt: now }, data: { reminderSentAt: null } });
  }

  return result;
}

/**
 * "tomorrow at 10:00 AM" / "Wed, Sep 3 at 10:00 AM", on the SHOP'S clock
 * (Shop.timezone): the server runs in UTC, and a reminder that told an
 * Edmonton customer "4:00 PM" for a 10 AM visit would be worse than none.
 * Today and tomorrow are the shop's calendar days.
 */
export function formatWhen(startsAt: Date, now: Date, zone: string): string {
  const time = timeIn(startsAt.getTime(), zone);
  const day = dayWords(startsAt.getTime(), now.getTime(), zone);
  if (day === "Today") return `today at ${time}`;
  if (day === "Tomorrow") return `tomorrow at ${time}`;
  return `${day} at ${time}`;
}
