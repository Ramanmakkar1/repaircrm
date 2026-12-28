/**
 * Outbound customer messaging.
 *
 * ONE WAY OUT
 * -----------
 * Every customer-facing email or SMS in the app goes through `sendEmail()` /
 * `sendSms()`. Nothing else writes a `CommunicationLog` row. That is the whole
 * point of this module: the outbox is the customer's communication history, and
 * a history with duplicate rows (or missing ones) is worse than no history.
 *
 *   - Exactly one CommunicationLog row per call. Always. Including the calls
 *     that never leave the building — an opt-out or a missing address is a fact
 *     staff need to see, not silence.
 *   - `status` records what actually happened: "logged" (switched off here, so
 *     nothing left the shop; `ok` is false) | "sent" |
 *     "skipped: opted out" | "skipped: no address" | "failed: <reason>".
 *   - Never throws for a delivery problem. Callers are Server Actions in the
 *     middle of a business transaction; a bounced email must not undo a ticket
 *     update. Do the DB work first, then send.
 *
 * The provider is chosen by env (see ./config) — "log" by default, which prints
 * a readable block to the server console and files the row as "logged".
 */

import { db } from "@/lib/db";
import { paymentsLive } from "@/lib/payments/config";
import { squareConnectionStatus } from "@/lib/payments/square";
import { portalUrl } from "./config";
import { deliverEmail, deliverSms } from "./drivers";
import { wasSent } from "./status";
import {
  renderEmail,
  renderSms,
  summaryText,
  type SummaryRow,
} from "./templates";

export {
  appUrl,
  portalUrl,
  invoiceTokenPath,
  estimateTokenPath,
  emailDriverName,
  smsDriverName,
} from "./config";
export { renderEmail, renderSms, summaryText, type SummaryRow } from "./templates";

export type SendInput = {
  shopId: string;
  customerId: string;
  ticketId?: string | null;
  invoiceId?: string | null;
  /**
   * Destination address/number. Optional: when omitted the customer's own
   * email/mobile is used, which is what nearly every caller wants.
   */
  to?: string | null;
  body: string;
  /** Portal path the footer link should point at. Defaults to the portal home. */
  portalPath?: string;
  /** Small line under the shop name, e.g. "Ticket #1042". */
  context?: string | null;
  /**
   * Declares that `portalPath` resolves to THIS invoice's own page even though
   * the URL does not spell the id out — which is exactly the case for the
   * frictionless `/portal/i/<publicToken>` links (see ./config).
   *
   * It can only ever turn "pay online" ON for a link that already carries an
   * `invoiceId`, and `paymentsLive()` still has the final say, so a caller
   * cannot use it to promise a payment page that does not exist.
   */
  linkTargetsInvoice?: boolean;
  /**
   * What this message is FOR, when a job must know whether it already tried
   * ("reminder:<appointment>:<time>"). Kept on the outbox row, never sent.
   */
  reference?: string;
};

export type SendEmailInput = SendInput & {
  subject: string;
  /**
   * Document facts (number, date, total, balance…) rendered as a table under
   * the message. Also appended to the outbox row's body in plain text, so the
   * history shows the same numbers the customer was shown.
   */
  summary?: readonly SummaryRow[] | null;
};

export type SendResult = {
  /** True only when a provider took the message. */
  ok: boolean;
  /** The value written to `CommunicationLog.status`. */
  status: string;
  /** The outbox row, or null when the customer could not be resolved. */
  logId: string | null;
};

const SKIP_OPTED_OUT = "skipped: opted out";
const SKIP_NO_ADDRESS = "skipped: no address";


/**
 * Loads the customer *within the shop*, so a mismatched pair can never address
 * another tenant's customer — the same rule every query in the app follows.
 */
async function loadContext(shopId: string, customerId: string) {
  const [customer, shop] = await Promise.all([
    db.customer.findFirst({
      where: { id: customerId, shopId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        mobile: true,
        phone: true,
        emailOptIn: true,
        smsOptIn: true,
      },
    }),
    db.shop.findUnique({ where: { id: shopId }, select: { name: true } }),
  ]);
  if (!customer || !shop) return null;
  return { customer, shopName: shop.name };
}

async function writeLog(input: {
  shopId: string;
  customerId: string;
  ticketId?: string | null;
  invoiceId?: string | null;
  type: "EMAIL" | "SMS";
  to: string;
  subject?: string | null;
  body: string;
  status: string;
  reference?: string;
}): Promise<string> {
  const row = await db.communicationLog.create({
    data: {
      shopId: input.shopId,
      customerId: input.customerId,
      ticketId: input.ticketId ?? null,
      invoiceId: input.invoiceId ?? null,
      type: input.type,
      direction: "OUT",
      to: input.to,
      subject: input.subject ?? null,
      // The outbox stores the message as staff wrote it. The branded wrapper is
      // a delivery detail; re-reading it in the timeline is just noise.
      body: input.body,
      status: input.status,
      // The column holds the provider's id on inbound rows only.
      ...(input.reference ? { providerMessageId: input.reference } : {}),
    },
    select: { id: true },
  });
  return row.id;
}

// ---------------------------------------------------------------------------
// Email
// ---------------------------------------------------------------------------

export async function sendEmail(input: SendEmailInput): Promise<SendResult> {
  const context = await loadContext(input.shopId, input.customerId);
  if (!context) {
    // No customer row means no valid FK, so there is nothing to log against.
    return { ok: false, status: "failed: unknown customer", logId: null };
  }

  const { customer, shopName } = context;
  const to = (input.to ?? customer.email ?? "").trim();

  // The outbox stores the message AND the figures quoted alongside it — the
  // summary block is part of what the customer was told, so a history without
  // it would be an incomplete record of the conversation.
  const summary = input.summary && input.summary.length > 0 ? input.summary : null;
  const loggedBody = summary
    ? `${input.body}\n\n${summaryText(summary)}`
    : input.body;

  const base = {
    shopId: input.shopId,
    customerId: customer.id,
    ticketId: input.ticketId,
    invoiceId: input.invoiceId,
    type: "EMAIL" as const,
    subject: input.subject,
    body: loggedBody,
    reference: input.reference,
  };

  if (!customer.emailOptIn) {
    const logId = await writeLog({ ...base, to, status: SKIP_OPTED_OUT });
    return { ok: false, status: SKIP_OPTED_OUT, logId };
  }
  if (!to) {
    const logId = await writeLog({ ...base, to: "", status: SKIP_NO_ADDRESS });
    return { ok: false, status: SKIP_NO_ADDRESS, logId };
  }

  const square = !paymentsLive() && input.invoiceId
    ? await squareConnectionStatus(input.shopId)
    : null;

  const link = portalUrl(input.portalPath ?? "/portal");
  const rendered = renderEmail({
    shopName,
    subject: input.subject,
    body: input.body,
    portalUrl: link,
    context: input.context ?? null,
    summary,
    // An email about an invoice, sent while card payments are live, whose link
    // lands on that invoice's own page — only then is "pay online" a promise
    // the destination can keep. A `/portal/i/<token>` link spells no id out, so
    // the caller that built it says so with `linkTargetsInvoice`; every other
    // condition still has to hold.
    payOnline:
      Boolean(input.invoiceId) &&
      (input.linkTargetsInvoice === true ||
        link.includes(`/portal/invoices/${input.invoiceId}`)) &&
      (paymentsLive() || square?.connected === true),
  });

  const status = await deliverEmail({
    to,
    subject: input.subject,
    text: rendered.text,
    html: rendered.html,
  });

  const logId = await writeLog({ ...base, to, status });
  return { ok: wasSent(status), status, logId };
}

// ---------------------------------------------------------------------------
// SMS
// ---------------------------------------------------------------------------

export async function sendSms(input: SendInput): Promise<SendResult> {
  const context = await loadContext(input.shopId, input.customerId);
  if (!context) {
    return { ok: false, status: "failed: unknown customer", logId: null };
  }

  const { customer, shopName } = context;
  // Only `mobile` — a landline in `phone` cannot receive texts, and billing a
  // shop for an undeliverable segment is not a kindness.
  const to = (input.to ?? customer.mobile ?? "").trim();

  const base = {
    shopId: input.shopId,
    customerId: customer.id,
    ticketId: input.ticketId,
    invoiceId: input.invoiceId,
    type: "SMS" as const,
    subject: null,
    body: input.body,
    reference: input.reference,
  };

  if (!customer.smsOptIn) {
    const logId = await writeLog({ ...base, to, status: SKIP_OPTED_OUT });
    return { ok: false, status: SKIP_OPTED_OUT, logId };
  }
  if (!to) {
    const logId = await writeLog({ ...base, to: "", status: SKIP_NO_ADDRESS });
    return { ok: false, status: SKIP_NO_ADDRESS, logId };
  }

  const text = renderSms({
    shopName,
    body: input.body,
    portalUrl: portalUrl(input.portalPath ?? "/portal"),
  });

  const status = await deliverSms({ to, body: text });

  const logId = await writeLog({ ...base, to, status });
  return { ok: wasSent(status), status, logId };
}

// ---------------------------------------------------------------------------
// Inbound
// ---------------------------------------------------------------------------

/**
 * Files something the *customer* did (a portal approval, a reply) into the same
 * outbox staff already read, as `direction: "IN"`. Nothing is delivered — this
 * only records that it happened.
 */
export async function logInbound(input: {
  shopId: string;
  customerId: string;
  ticketId?: string | null;
  invoiceId?: string | null;
  type?: "EMAIL" | "SMS";
  from?: string | null;
  subject?: string | null;
  body: string;
  status?: string;
}): Promise<string | null> {
  const customer = await db.customer.findFirst({
    where: { id: input.customerId, shopId: input.shopId },
    select: { id: true, email: true },
  });
  if (!customer) return null;

  const row = await db.communicationLog.create({
    data: {
      shopId: input.shopId,
      customerId: customer.id,
      ticketId: input.ticketId ?? null,
      invoiceId: input.invoiceId ?? null,
      type: input.type ?? "EMAIL",
      direction: "IN",
      to: (input.from ?? customer.email ?? "").trim(),
      subject: input.subject ?? null,
      body: input.body,
      status: input.status ?? "portal",
    },
    select: { id: true },
  });
  return row.id;
}
