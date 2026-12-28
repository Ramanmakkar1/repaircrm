import type * as React from "react";
import type { Prisma } from "@prisma/client";

import { db } from "@/lib/db";
import { emailDriverName, smsDriverName } from "@/lib/comms/config";
import { formatHm, labourAmountCents, readLabourSettings, roundSecondsUp } from "@/lib/labour";
import { formatCents } from "@/lib/money";
import { isLabourCharge } from "@/lib/time-billing";
import type { Canned } from "./canned-manager";
import type { JobActionsProvider } from "./job-actions";
import type { JobPrimaryAction } from "./job-primary-action";
import {
  inProgressTarget,
  jobActions,
  pickJobInvoice,
  readyReach,
  type JobActionPair,
  type JobInvoice,
} from "./job-screen-logic";
import { pickupMoney, type PickupInvoice, type PickupMoney } from "./pickup-card-facts";
import { customerLabel, ticketStatuses } from "./ticket-meta";

/**
 * Everything the "next step" of a repair needs: the props of
 * `JobActionsProvider` (the sheets) and of `JobPrimaryAction` (the big button),
 * worked out ONCE for the repair page and for the side panel on the Repairs
 * board, so the two can never offer a different next step for the same repair.
 *
 * Server only (it reads the database and the messaging drivers). The rules it
 * applies are the pure ones in job-screen-logic.ts and pickup-card-facts.ts.
 *
 * MONEY. A technician's ticket arrives with no invoices and no charges at all
 * (`take: 0` in `jobActionTicketSelect`, the same as the repair page), so
 * nothing here can put a price, a balance or an invoice in their props
 * (lib/money-access.ts).
 */

/** The fields `jobActionContext` reads, for a findFirst that loads nothing else. */
export function jobActionTicketSelect(showMoney: boolean) {
  return {
    id: true,
    status: true,
    pickedUpAt: true,
    isWarranty: true,
    customer: {
      select: {
        id: true,
        firstName: true,
        lastName: true,
        businessName: true,
        email: true,
        phone: true,
        mobile: true,
        // Whether "it is ready" can reach them, checked before it is offered.
        smsOptIn: true,
        emailOptIn: true,
      },
    },
    invoices: {
      orderBy: { createdAt: "desc" as const },
      take: showMoney ? undefined : 0,
      // Enough to total each one (pickupMoney), so the big button can say "Take payment $X".
      select: {
        id: true,
        number: true,
        status: true,
        taxRateBps: true,
        lines: { select: { quantity: true, unitPriceCents: true, taxable: true } },
        payments: { select: { amountCents: true } },
        refunds: { select: { amountCents: true, status: true } },
      },
    },
    charges: {
      orderBy: { createdAt: "asc" as const },
      take: showMoney ? undefined : 0,
      select: {
        id: true,
        description: true,
        quantity: true,
        unitPriceCents: true,
        taxable: true,
        invoiceId: true,
        product: { select: { category: true } },
      },
    },
    timeEntries: {
      select: { seconds: true, endedAt: true, billable: true, invoiceId: true },
    },
  } satisfies Prisma.TicketSelect;
}

/** The shape `jobActionContext` needs; the repair page's bigger select satisfies it too. */
export type JobActionTicket = {
  id: string;
  status: string;
  pickedUpAt: Date | null;
  isWarranty: boolean;
  customer: {
    firstName: string;
    lastName: string;
    businessName: string | null;
    email: string | null;
    phone: string | null;
    mobile: string | null;
    smsOptIn: boolean;
    emailOptIn: boolean;
  };
  invoices: readonly PickupInvoice[];
  charges: readonly { invoiceId: string | null; description: string; product: { category: string | null } | null }[];
  timeEntries: readonly { seconds: number | null; endedAt: Date | null; billable: boolean; invoiceId: string | null }[];
};

type ProviderProps = Omit<React.ComponentProps<typeof JobActionsProvider>, "children">;
type PrimaryProps = Omit<React.ComponentProps<typeof JobPrimaryAction>, "placement">;

export type JobActionContext = {
  /** The shop's own pipeline (Shop.settings.ticketStatuses). */
  statuses: string[];
  /** First name, for "Tell Owen it is ready". */
  firstName: string;
  /** `pickedUpAt` is stamped: the device has gone home. */
  handedOver: boolean;
  /** Charges on no invoice yet. */
  uninvoicedCount: number;
  /** "0:55 of logged time not billed yet · $87.08", or null (always null for a technician). */
  unbilledTimeWords: string | null;
  /** The invoice the repair is collected against, or null (always null for a technician). */
  invoice: JobInvoice | null;
  /** Where the repair stands on money, or null for a technician. */
  money: PickupMoney | null;
  invoiceProps: PrimaryProps["invoiceProps"];
  /** The big button and the quieter one, from the same `jobActions` table both views use. */
  actionPair: JobActionPair;
  provider: ProviderProps;
  primary: PrimaryProps;
};

/** Pure: the next step of one repair, from its loaded row. Exported for the tests. */
export function jobActionContext(input: {
  ticket: JobActionTicket;
  /** Shop.settings: the pipeline and the labour rate. */
  settings: unknown;
  cannedResponses: Canned[];
  /** Owner and front desk may add and delete saved replies (lib/saved-replies-access.ts). Default false. */
  canManageReplies?: boolean;
  showMoney: boolean;
  /** Whether the shop's text and email drivers really send (not the "log" driver). */
  sending: { sms: boolean; email: boolean };
}): JobActionContext {
  const { ticket, settings, cannedResponses, showMoney, sending } = input;
  const statuses = ticketStatuses(settings);
  // The labour rate and rounding increment the shop set (Settings → Shop →
  // Labour), so "not billed yet" says what the invoice will actually bill.
  const labour = readLabourSettings(settings);

  const handedOver = ticket.pickedUpAt !== null;
  const uninvoicedCount = ticket.charges.filter((charge) => charge.invoiceId === null).length;
  // What "Bill time" would sweep onto an invoice right now: stopped, billable,
  // not already billed.
  const unbilledTime = ticket.timeEntries.filter(
    (entry) => entry.billable && !entry.invoiceId && entry.endedAt !== null,
  );
  const unbilledTimeSeconds = unbilledTime.reduce(
    (sum, entry) => sum + roundSecondsUp(entry.seconds ?? 0, labour.roundingMinutes),
    0,
  );
  const unbilledTimeCents = showMoney
    ? unbilledTime.reduce((sum, entry) => sum + labourAmountCents(entry.seconds ?? 0, labour), 0)
    : 0;
  const timeOnly = uninvoicedCount === 0 && unbilledTime.length > 0;
  const nothingToBill = uninvoicedCount === 0 && unbilledTime.length === 0;

  const invoiceProps: PrimaryProps["invoiceProps"] = {
    ticketId: ticket.id,
    chargeCount: uninvoicedCount,
    unbilledTimeCount: unbilledTime.length,
    unbilledTimeLabel: formatHm(unbilledTimeSeconds),
    // Not even "$0.00" for a technician: no dollar figure goes into their props.
    unbilledTimeValue: showMoney ? formatCents(unbilledTimeCents) : "",
    // A flat labour charge waiting to be billed: the logged time starts unticked.
    hasFlatLabour: ticket.charges.some((charge) => charge.invoiceId === null && isLabourCharge(charge)),
  };
  const unbilledTimeWords =
    showMoney && unbilledTime.length > 0
      ? `${formatHm(unbilledTimeSeconds)} of logged time not billed yet · ${formatCents(unbilledTimeCents)}`
      : null;

  // Where the repair stands on money, in the pickup counter's own words, so the
  // repair and the counter never disagree.
  const money = showMoney ? pickupMoney(ticket.invoices, { unbilledCharges: uninvoicedCount, unbilledTime: unbilledTime.length > 0 }) : null;
  const jobMoney = money ? { kind: money.kind, dueCents: money.dueCents } : null;
  // What the hand-over dialog warns about when the money is not sorted out.
  const handoverWarning = !money
    ? null
    : [
        money.kind === "due" ? `They still owe ${formatCents(money.dueCents)}.` : null,
        uninvoicedCount > 0 ? `${uninvoicedCount} ${uninvoicedCount === 1 ? "charge is" : "charges are"} not billed yet.` : null,
        unbilledTime.length > 0 ? `${formatHm(unbilledTimeSeconds)} of logged time is not billed yet.` : null,
        money.kind === "none" && uninvoicedCount === 0 && unbilledTime.length === 0 && !ticket.isWarranty
          ? "Nothing has been billed on this repair."
          : null,
      ]
        .filter(Boolean)
        .join(" ") || null;

  // How "it is ready" would reach them: their consent and the shop's messaging, checked now.
  const reach = readyReach(ticket.customer, sending);
  const picked = showMoney ? pickJobInvoice(ticket.invoices) : null;
  // Only what the buttons read goes to the client, not the invoice's lines and payments.
  const invoice: JobInvoice | null = picked ? { id: picked.id, number: picked.number, status: picked.status } : null;
  const inProgress = inProgressTarget(statuses, ticket.status);
  const firstName = ticket.customer.firstName.trim() || customerLabel(ticket.customer);

  // The same table decides both views (jobActions): when the big button is
  // already "Make invoice", the menu and the tiles do not offer it again.
  const actionPair = jobActions({
    status: ticket.status,
    pickedUp: handedOver,
    unbilled: !nothingToBill,
    timeOnly,
    invoice,
    money: jobMoney,
    seesMoney: showMoney,
    warranty: ticket.isWarranty,
  });

  return {
    statuses,
    firstName,
    handedOver,
    uninvoicedCount,
    unbilledTimeWords,
    invoice,
    money,
    invoiceProps,
    actionPair,
    provider: {
      ticketId: ticket.id,
      status: ticket.status,
      statuses,
      pickedUp: handedOver,
      customerName: firstName,
      customerEmail: ticket.customer.email,
      cannedResponses,
      canManageReplies: input.canManageReplies === true,
      reach,
      handoverWarning,
    },
    primary: {
      pickedUp: handedOver,
      unbilled: !nothingToBill,
      timeOnly,
      customerName: firstName,
      invoice,
      invoiceProps,
      inProgress,
      money: jobMoney,
      seesMoney: showMoney,
      warranty: ticket.isWarranty,
      reach,
    },
  };
}

/**
 * The next step of a repair the caller has already loaded (with at least
 * `jobActionTicketSelect`), plus the two shop reads it needs: the shop row (its
 * pipeline, tax rate and time zone) and the canned replies the status sheet
 * offers. Both come back too, so a page never reads them a second time.
 */
export async function loadJobActionContext(input: {
  shopId: string;
  showMoney: boolean;
  /** Owner and front desk may add and delete saved replies; everyone may use them. */
  canManageReplies?: boolean;
  ticket: JobActionTicket;
}): Promise<
  JobActionContext & {
    shop: { settings: Prisma.JsonValue; taxRateBps: number; timezone: string | null } | null;
    cannedResponses: Canned[];
  }
> {
  const { shopId, showMoney, ticket } = input;
  const [shop, cannedResponses] = await Promise.all([
    db.shop.findUnique({
      where: { id: shopId },
      select: { settings: true, taxRateBps: true, timezone: true },
    }),
    db.cannedResponse.findMany({
      where: { shopId },
      orderBy: { title: "asc" },
      select: { id: true, title: true, body: true },
    }),
  ]);

  const context = jobActionContext({
    ticket,
    settings: shop?.settings,
    cannedResponses,
    canManageReplies: input.canManageReplies,
    showMoney,
    sending: { sms: smsDriverName() !== "log", email: emailDriverName() !== "log" },
  });
  return { ...context, shop, cannedResponses: uniqueCanned(cannedResponses) };
}

/**
 * One entry per name in the saved-reply picker. Saving refuses a second reply
 * with the same name, but rows made before that rule (a double tap on Undo)
 * would still show twice and could not be told apart.
 */
export function uniqueCanned<T extends { title: string }>(rows: readonly T[]): T[] {
  const seen = new Set<string>();
  return rows.filter((row) => {
    const key = row.title.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
