/**
 * The shared Inbox, read from the database. Server only.
 *
 * TENANCY. Every query carries the session's shopId, including the ones that
 * start from an id this file has just looked up.
 *
 * MONEY. The outbox also holds invoices, receipts, quotes and statements. A
 * technician is never given an outbox row unless its words are also a public
 * comment on the repair, which their repair screen already shows them
 * (lib/money-access.ts).
 *
 * NEEDS REPLY is lib/needs-reply.ts and nothing else: the same repairs, for
 * the same branch, that Home, the bell and the Repairs filter count.
 */

import { Prisma } from "@prisma/client";

import { customerLabel } from "@/components/tickets/ticket-meta";
import { asLeadStatus, LEAD_STATUS_META } from "@/components/leads/lead-meta";
import { customerMatchClauses, documentNumber, leadIdsByPhone, phoneQueryDigits } from "@/lib/customers/phone-search";
import { db } from "@/lib/db";
import { canSeeMoney } from "@/lib/money-access";
import { needsReplyTicketIds } from "@/lib/needs-reply";
import {
  channelWord,
  conversationKey,
  mergeMessages,
  previewLine,
  type ConversationKey,
  type InboxMessage,
  type InboxView,
} from "./messages";

export type InboxUser = { shopId: string; role: string };
export type InboxBranch = { locationId?: string };

export const INBOX_PAGE_SIZE = 25;
const MAX_MATCHES = 200;

/** Enquiries that arrived as an email or a text (app/api/inbound); a walk-in someone typed in is not a message. */
const MESSAGE_SOURCES = ["email", "sms"];

export type ConversationRow = {
  key: string;
  name: string;
  /** Null when the customer wrote in but the words were not kept. */
  preview: string | null;
  fromShop: boolean;
  /** "Text", "Email" or "Repair page". */
  via: string;
  at: Date;
  repairNumber: number | null;
  /** How many of their repairs are waiting for an answer. */
  needsReply: number;
  /** An enquiry's own state ("New", "Contacted"), for a sender who is not a customer yet. */
  enquiry: string | null;
};

export type ConversationPage = {
  rows: ConversationRow[];
  total: number;
  page: number;
  /** Repairs waiting for a reply: the number on Home and the Repairs filter. */
  needsReplyCount: number;
};

type RawRow = {
  kind: "customer" | "enquiry";
  id: string;
  at: Date;
  direction: "IN" | "OUT";
  channel: string;
  body: string | null;
  ticketId: string | null;
  total: number;
};

export async function loadConversations(
  user: InboxUser,
  branch: InboxBranch,
  { view, q = "", page = 1 }: { view: InboxView; q?: string; page?: number },
): Promise<ConversationPage> {
  const { shopId } = user;
  const waiting = await needsReplyTicketIds(shopId, branch.locationId);
  const needsReplyCount = waiting.length;
  const empty = { rows: [], total: 0, page: 1, needsReplyCount };
  if (view === "needs-reply" && waiting.length === 0) return empty;

  const query = q.trim();
  const match = query ? await matchingIds(shopId, query) : null;
  if (match && match.customers.length === 0 && match.enquiries.length === 0) return empty;

  const read = (wanted: number) => db.$queryRaw<RawRow[]>(listSql(user, branch, { view, waiting, match, page: wanted }));
  let shown = Math.max(1, page);
  let raw = await read(shown);
  // A page that has emptied since the link was made shows the first one instead of nothing.
  if (raw.length === 0 && shown > 1) {
    shown = 1;
    raw = await read(1);
  }
  if (raw.length === 0) return empty;

  const customerIds = raw.filter((row) => row.kind === "customer").map((row) => row.id);
  const enquiryIds = raw.filter((row) => row.kind === "enquiry").map((row) => row.id);
  const lastTickets = raw.flatMap((row) => (row.ticketId ? [row.ticketId] : []));
  const [customers, enquiries, tickets] = await Promise.all([
    db.customer.findMany({
      where: { shopId, id: { in: customerIds } },
      select: { id: true, firstName: true, lastName: true, businessName: true },
    }),
    db.lead.findMany({ where: { shopId, id: { in: enquiryIds } }, select: { id: true, name: true, status: true } }),
    db.ticket.findMany({
      where: { shopId, customerId: { in: customerIds }, id: { in: [...new Set([...waiting, ...lastTickets])] } },
      orderBy: { lastInboundAt: { sort: "desc", nulls: "last" } },
      select: { id: true, number: true, customerId: true },
    }),
  ]);

  const waitingIds = new Set(waiting);
  const rows = raw.flatMap((row): ConversationRow[] => {
    const customer = customers.find((entry) => entry.id === row.id);
    const enquiry = enquiries.find((entry) => entry.id === row.id);
    if (!customer && !enquiry) return [];
    const theirs = tickets.filter((ticket) => ticket.customerId === row.id);
    const unanswered = theirs.filter((ticket) => waitingIds.has(ticket.id));
    const last = theirs.find((ticket) => ticket.id === row.ticketId);
    return [
      {
        key: conversationKey(row),
        name: customer ? customerLabel(customer) : (enquiry?.name ?? ""),
        preview: row.body === null ? null : previewLine(row.body),
        fromShop: row.direction === "OUT",
        via: channelWord(row.channel) ?? "Repair page",
        at: row.at,
        repairNumber: (unanswered[0] ?? last)?.number ?? null,
        needsReply: unanswered.length,
        enquiry: enquiry ? LEAD_STATUS_META[asLeadStatus(enquiry.status)].label : null,
      },
    ];
  });
  return { rows, total: raw[0].total, page: shown, needsReplyCount };
}

/** Who a search finds: a name, a business, an email, a phone number in any spelling, or a repair number. */
async function matchingIds(shopId: string, query: string) {
  const number = documentNumber(query.replace(/^(?:repair|r)[\s#-]*(?=\d)/i, ""));
  // "Elena Marquez" is two columns, so each word has to match somewhere. A phone number stays whole.
  const words = phoneQueryDigits(query) ? [query] : query.split(/\s+/).slice(0, 5);
  const digits = phoneQueryDigits(query);
  const [clauses, enquiryPhones] = await Promise.all([
    Promise.all(words.map((word) => customerMatchClauses(shopId, word))),
    digits ? leadIdsByPhone(shopId, digits) : [],
  ]);
  const [customers, enquiries] = await Promise.all([
    db.customer.findMany({
      where: {
        shopId,
        OR: [
          { AND: clauses.map((OR) => ({ OR })) },
          ...(number === null ? [] : [{ tickets: { some: { shopId, number } } }]),
        ],
      },
      orderBy: { updatedAt: "desc" },
      take: MAX_MATCHES,
      select: { id: true },
    }),
    db.lead.findMany({
      where: {
        shopId,
        OR: [
          { name: { contains: query, mode: "insensitive" } },
          { email: { contains: query, mode: "insensitive" } },
          ...(enquiryPhones.length > 0 ? [{ id: { in: enquiryPhones } }] : []),
        ],
      },
      orderBy: { createdAt: "desc" },
      take: MAX_MATCHES,
      select: { id: true },
    }),
  ]);
  return { customers: customers.map((row) => row.id), enquiries: enquiries.map((row) => row.id) };
}

const idIn = (column: Prisma.Sql, ids: readonly string[]) =>
  ids.length > 0 ? Prisma.sql`${column} IN (${Prisma.join([...ids])})` : Prisma.sql`FALSE`;

/**
 * The last message of every conversation, newest first, one page at a time.
 *
 * Raw SQL because "the newest row across four tables, per person" is not
 * something Prisma's builder can ask for, and loading the messages to sort
 * them here would read the shop's whole history.
 */
function listSql(
  { shopId, role }: InboxUser,
  { locationId }: InboxBranch,
  options: {
    view: InboxView;
    waiting: readonly string[];
    match: { customers: string[]; enquiries: string[] } | null;
    page: number;
  },
): Prisma.Sql {
  const { view, waiting, match, page } = options;
  const branch = locationId ? Prisma.sql`AND t."locationId" = ${locationId}` : Prisma.empty;
  // A message about no repair belongs to the shop, not a branch.
  const logBranch = locationId ? Prisma.sql`AND (l."ticketId" IS NULL OR t."locationId" = ${locationId})` : Prisma.empty;

  const outbox = canSeeMoney(role)
    ? Prisma.sql`
        UNION ALL
        SELECT 'customer', l."customerId", l."createdAt", l."direction"::text,
               CASE WHEN l."status" = 'portal' THEN 'NOTE' ELSE l."type"::text END, LEFT(l."body", 400), l."ticketId"
        FROM "CommunicationLog" l
        LEFT JOIN "Ticket" t ON t."id" = l."ticketId" AND t."shopId" = ${shopId}
        WHERE l."shopId" = ${shopId} AND POSITION('/portal?token=' IN l."body") = 0 ${logBranch}`
    : Prisma.empty;

  const enquiries = view === "all"
    ? Prisma.sql`
        UNION ALL
        SELECT 'enquiry', e."id", e."createdAt", 'IN', UPPER(e."source"), LEFT(e."message", 400), NULL
        FROM "Lead" e
        WHERE e."shopId" = ${shopId} AND e."customerId" IS NULL AND e."source" IN (${Prisma.join(MESSAGE_SOURCES)})`
    : Prisma.empty;

  const onlyWaiting = view === "needs-reply"
    ? Prisma.sql`AND m."id" IN (SELECT w."customerId" FROM "Ticket" w WHERE w."shopId" = ${shopId} AND ${idIn(Prisma.sql`w."id"`, waiting)})`
    : Prisma.empty;
  const onlyMatches = match
    ? Prisma.sql`AND ((m."kind" = 'customer' AND ${idIn(Prisma.sql`m."id"`, match.customers)}) OR (m."kind" = 'enquiry' AND ${idIn(Prisma.sql`m."id"`, match.enquiries)}))`
    : Prisma.empty;

  return Prisma.sql`
    WITH messages("kind", "id", "at", "direction", "channel", "body", "ticketId") AS (
      SELECT 'customer', t."customerId", c."createdAt",
             CASE WHEN c."authorId" IS NULL THEN 'IN' ELSE 'OUT' END, c."channel"::text, LEFT(c."body", 400), t."id"
      FROM "TicketComment" c
      JOIN "Ticket" t ON t."id" = c."ticketId" AND t."shopId" = ${shopId}
      WHERE c."shopId" = ${shopId} AND c."isPublic" = TRUE ${branch}
      UNION ALL
      -- Marked as written in, with no words kept: still waiting, so still listed.
      SELECT 'customer', t."customerId", t."lastInboundAt", 'IN', 'NOTE', NULL, t."id"
      FROM "Ticket" t
      WHERE t."shopId" = ${shopId} AND t."lastInboundAt" IS NOT NULL ${branch}
        AND NOT EXISTS (
          SELECT 1 FROM "TicketComment" c
          WHERE c."ticketId" = t."id" AND c."isPublic" = TRUE AND c."authorId" IS NULL
        )
      ${outbox}
      ${enquiries}
    ), latest AS (
      SELECT DISTINCT ON (m."kind", m."id") m.*
      FROM messages m
      WHERE TRUE ${onlyWaiting} ${onlyMatches}
      ORDER BY m."kind", m."id", m."at" DESC
    )
    SELECT latest.*, (COUNT(*) OVER())::int AS "total"
    FROM latest
    ORDER BY "at" DESC, "id"
    LIMIT ${INBOX_PAGE_SIZE} OFFSET ${(page - 1) * INBOX_PAGE_SIZE}
  `;
}

/* -------------------------------------------------------------------------- */
/* One conversation                                                            */
/* -------------------------------------------------------------------------- */

export type ConversationRepair = { id: string; number: number; subject: string; status: string; needsReply: boolean };

export type Conversation = {
  key: string;
  kind: "customer" | "enquiry";
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  mobile: string | null;
  emailOptIn: boolean;
  smsOptIn: boolean;
  messages: InboxMessage[];
  hasEarlier: boolean;
  /** Their repairs, the one a reply should go on first. */
  repairs: ConversationRepair[];
  enquiry: string | null;
};

export const THREAD_STEP = 50;
const THREAD_MAX = 1000;

/** How many messages to load, from `?show=`. */
export function threadSize(value: string | undefined): number {
  const asked = Number.parseInt(value ?? "", 10);
  return Number.isFinite(asked) ? Math.min(THREAD_MAX, Math.max(THREAD_STEP, asked)) : THREAD_STEP;
}

export async function loadConversation(
  user: InboxUser,
  branch: InboxBranch,
  key: ConversationKey,
  size: number = THREAD_STEP,
): Promise<Conversation | null> {
  return key.kind === "customer" ? loadCustomer(user, branch, key.id, size) : loadEnquiry(user, key.id);
}

async function loadCustomer({ shopId, role }: InboxUser, branch: InboxBranch, id: string, size: number): Promise<Conversation | null> {
  const customer = await db.customer.findFirst({
    where: { id, shopId },
    select: {
      id: true, firstName: true, lastName: true, businessName: true,
      phone: true, mobile: true, email: true, emailOptIn: true, smsOptIn: true,
    },
  });
  if (!customer) return null;

  const showMoney = canSeeMoney(role);
  const [waiting, tickets, comments, logs, enquiries] = await Promise.all([
    needsReplyTicketIds(shopId, branch.locationId),
    db.ticket.findMany({
      where: { shopId, customerId: id },
      orderBy: { updatedAt: "desc" },
      take: 50,
      select: { id: true, number: true, subject: true, status: true, resolvedAt: true, lastInboundAt: true },
    }),
    db.ticketComment.findMany({
      where: { shopId, isPublic: true, ticket: { shopId, customerId: id } },
      orderBy: { createdAt: "desc" },
      take: size + 1,
      select: {
        id: true, ticketId: true, authorId: true, subject: true, body: true, channel: true, createdAt: true,
        author: { select: { name: true } },
        ticket: { select: { number: true } },
      },
    }),
    db.communicationLog.findMany({
      // A technician's request never loads a message about an invoice, or about no repair at all.
      where: showMoney ? { shopId, customerId: id } : { shopId, customerId: id, invoiceId: null, ticketId: { not: null } },
      orderBy: { createdAt: "desc" },
      // Up to an email and a text for each message.
      take: size * 2 + 1,
      select: { id: true, ticketId: true, type: true, direction: true, subject: true, body: true, status: true, createdAt: true },
    }),
    // What they wrote before they were a customer.
    db.lead.findMany({
      where: { shopId, customerId: id, source: { in: MESSAGE_SOURCES } },
      orderBy: { createdAt: "asc" },
      take: 20,
      select: { id: true, source: true, message: true, createdAt: true },
    }),
  ]);

  // Where a list was cut short, show nothing older than the cut: a comment without its delivery would read wrong.
  const cuts = [
    ...(comments.length > size ? [comments[comments.length - 1].createdAt.getTime()] : []),
    ...(logs.length > size * 2 ? [logs[logs.length - 1].createdAt.getTime()] : []),
  ];
  const from = cuts.length > 0 ? Math.max(...cuts) : Number.NEGATIVE_INFINITY;
  const merged = [
    ...mergeMessages(
      comments.map((comment) => ({
        id: comment.id,
        ticketId: comment.ticketId,
        ticketNumber: comment.ticket.number,
        authorId: comment.authorId,
        authorName: comment.author?.name ?? null,
        subject: comment.subject,
        body: comment.body,
        channel: comment.channel,
        createdAt: comment.createdAt,
      })),
      logs,
      { commentsOnly: !showMoney },
    ),
    ...enquiries.flatMap((row) => (row.message ? [enquiryMessage(row)] : [])),
  ]
    .filter((message) => message.at.getTime() > from)
    .sort((a, b) => a.at.getTime() - b.at.getTime());

  const waitingIds = new Set(waiting);
  const repairs = tickets
    .map((ticket) => ({ ...ticket, needsReply: waitingIds.has(ticket.id) }))
    // Waiting for an answer first (latest message first), then open, then finished; newest activity first within each.
    .sort(
      (a, b) =>
        Number(b.needsReply) - Number(a.needsReply) ||
        (a.needsReply ? (b.lastInboundAt?.getTime() ?? 0) - (a.lastInboundAt?.getTime() ?? 0) : 0) ||
        Number(a.resolvedAt !== null) - Number(b.resolvedAt !== null),
    )
    .map(({ id: ticketId, number, subject, status, needsReply }) => ({ id: ticketId, number, subject, status, needsReply }));

  return {
    key: conversationKey({ kind: "customer", id }),
    kind: "customer",
    id,
    name: customerLabel(customer),
    phone: customer.mobile || customer.phone,
    email: customer.email,
    mobile: customer.mobile,
    emailOptIn: customer.emailOptIn,
    smsOptIn: customer.smsOptIn,
    messages: merged.slice(-size),
    hasEarlier: size < THREAD_MAX && (cuts.length > 0 || merged.length > size),
    repairs,
    enquiry: null,
  };
}

async function loadEnquiry({ shopId }: InboxUser, id: string): Promise<Conversation | null> {
  const lead = await db.lead.findFirst({
    // Once it has a customer, the conversation is the customer's.
    where: { id, shopId, customerId: null, source: { in: MESSAGE_SOURCES } },
    select: { id: true, name: true, phone: true, email: true, source: true, message: true, status: true, createdAt: true },
  });
  if (!lead) return null;
  return {
    key: conversationKey({ kind: "enquiry", id }),
    kind: "enquiry",
    id,
    name: lead.name,
    phone: lead.phone,
    email: lead.email,
    mobile: null,
    emailOptIn: false,
    smsOptIn: false,
    messages: lead.message ? [enquiryMessage(lead)] : [],
    hasEarlier: false,
    repairs: [],
    enquiry: LEAD_STATUS_META[asLeadStatus(lead.status)].label,
  };
}

function enquiryMessage(lead: { id: string; source: string | null; message: string | null; createdAt: Date }): InboxMessage {
  return {
    id: lead.id,
    from: "customer",
    authorName: null,
    subject: null,
    body: lead.message ?? "",
    at: lead.createdAt,
    ticketId: null,
    via: channelWord(lead.source?.toUpperCase()) ?? "Message",
    deliveries: [],
  };
}

/** The customer an enquiry became, so an old link to the enquiry's conversation still lands. */
export async function customerOfEnquiry(shopId: string, id: string): Promise<string | null> {
  const lead = await db.lead.findFirst({ where: { id, shopId }, select: { customerId: true } });
  return lead?.customerId ?? null;
}
