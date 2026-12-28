/**
 * The shared Inbox: the pure rules. No database, no React, so client
 * components and tests can import it. The database half is ./data.ts.
 *
 * One conversation is one customer, or one enquiry when the sender is nobody
 * the shop knows (app/api/inbound files those as enquiries).
 *
 * A message is stored in up to three places: the public comment on the repair,
 * and one outbox row per email and per text (lib/comms). `mergeMessages` folds
 * them back into the one message a person wrote, with what happened to it.
 */

export type InboxView = "needs-reply" | "all";

export function parseInboxView(value: string | undefined): InboxView {
  return value === "all" ? "all" : "needs-reply";
}

/** A conversation's address: /inbox/c-<customer id> or /inbox/e-<enquiry id>. */
export type ConversationKey = { kind: "customer" | "enquiry"; id: string };

export function conversationKey({ kind, id }: ConversationKey): string {
  return `${kind === "customer" ? "c" : "e"}-${id}`;
}

export function parseConversationKey(value: string): ConversationKey | null {
  const match = /^([ce])-([A-Za-z0-9_-]{1,64})$/.exec(value);
  return match ? { kind: match[1] === "c" ? "customer" : "enquiry", id: match[2] } : null;
}

/** An Inbox link that keeps the view, search and page the person is on. */
export function inboxHref(
  state: { view: InboxView; q?: string; page?: number },
  key?: string,
  extra?: Record<string, string>,
): string {
  const params = new URLSearchParams();
  if (state.view === "all") params.set("view", "all");
  if (state.q) params.set("q", state.q);
  if (state.page && state.page > 1) params.set("page", String(state.page));
  for (const [name, value] of Object.entries(extra ?? {})) params.set(name, value);
  const query = params.toString();
  return `/inbox${key ? `/${key}` : ""}${query ? `?${query}` : ""}`;
}

/* -------------------------------------------------------------------------- */
/* Messages                                                                    */
/* -------------------------------------------------------------------------- */

export type Channel = "EMAIL" | "SMS";

export type LogRow = {
  id: string;
  ticketId: string | null;
  type: Channel;
  direction: "IN" | "OUT";
  subject: string | null;
  body: string;
  status: string;
  createdAt: Date;
};

export type CommentRow = {
  id: string;
  ticketId: string;
  ticketNumber: number;
  /** Null when the customer wrote it. */
  authorId: string | null;
  authorName: string | null;
  subject: string | null;
  body: string;
  channel: string;
  createdAt: Date;
};

export type Delivery = { channel: Channel; ok: boolean; words: string };

export type InboxMessage = {
  id: string;
  from: "customer" | "shop";
  /** The member of staff, when known. */
  authorName: string | null;
  subject: string | null;
  body: string;
  at: Date;
  ticketId: string | null;
  /** "Text", "Email", "Repair page", for a message that came in. */
  via: string | null;
  /** What happened to each email and text that went out. */
  deliveries: Delivery[];
};

const PORTAL_LINK = "/portal?token=";

/**
 * A customer's sign-in link is a key to their repair page. The outbox keeps
 * the email it went out in; the Inbox never shows it.
 */
export function isSecretMessage(body: string): boolean {
  return body.includes(PORTAL_LINK);
}

/** The same words, sent as this repair's comment? A text carries the repair number in front, a signed quote a note after. */
export function sameWords(comment: Pick<CommentRow, "body" | "ticketNumber">, logBody: string): boolean {
  return (
    logBody === comment.body ||
    logBody === `Repair #${comment.ticketNumber} — ${comment.body}` ||
    logBody === `${comment.body} Signed on screen.`
  );
}

const PAIR_MS = 2 * 60 * 1000;

/**
 * Comments and outbox rows as one conversation, oldest first.
 *
 * `commentsOnly` is the technician's version: an outbox row with no comment of
 * the same words on the repair (an invoice, a receipt, a quote) is left out,
 * because the repair screen never shows it to them either.
 */
export function mergeMessages(
  comments: readonly CommentRow[],
  logs: readonly LogRow[],
  { commentsOnly = false }: { commentsOnly?: boolean } = {},
): InboxMessage[] {
  const free = logs.filter((log) => !isSecretMessage(log.body)).sort(byTime);
  const out: InboxMessage[] = [];

  for (const comment of [...comments].sort(byTime)) {
    if (isSecretMessage(comment.body)) continue;
    const mine: LogRow[] = [];
    for (const type of ["EMAIL", "SMS"] as const) {
      const at = free.findIndex(
        (log) =>
          log.type === type &&
          log.ticketId === comment.ticketId &&
          Math.abs(log.createdAt.getTime() - comment.createdAt.getTime()) <= PAIR_MS &&
          sameWords(comment, log.body),
      );
      if (at >= 0) mine.push(...free.splice(at, 1));
    }
    // The outbox knows which way a message went even after the member of staff who wrote it was removed.
    const inbound = mine.length > 0 ? mine[0].direction === "IN" : comment.authorId === null;
    out.push({
      id: comment.id,
      from: inbound ? "customer" : "shop",
      authorName: inbound ? null : comment.authorName,
      subject: comment.subject,
      body: comment.body,
      at: comment.createdAt,
      ticketId: comment.ticketId,
      via: inbound ? cameBy(comment.channel, mine[0]) : null,
      deliveries: inbound ? [] : mine.map((log) => delivery(log.type, log.status)),
    });
  }

  if (!commentsOnly) {
    for (const log of free) {
      const inbound = log.direction === "IN";
      out.push({
        id: log.id,
        from: inbound ? "customer" : "shop",
        authorName: null,
        subject: log.subject,
        body: log.body,
        at: log.createdAt,
        ticketId: log.ticketId,
        via: inbound ? cameBy(log.type, log) : null,
        deliveries: inbound ? [] : [delivery(log.type, log.status)],
      });
    }
  }

  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
}

function byTime(a: { createdAt: Date }, b: { createdAt: Date }): number {
  return a.createdAt.getTime() - b.createdAt.getTime();
}

function cameBy(channel: string, log?: Pick<LogRow, "status">): string {
  if (log?.status === "portal") return "Repair page";
  return channelWord(channel) ?? "Repair page";
}

export function channelWord(channel: string | null | undefined): string | null {
  return channel === "SMS" ? "Text" : channel === "EMAIL" ? "Email" : null;
}

/** An outbox status (lib/comms) in words. Only "sent" and "delivered" count as sent. */
export function delivery(channel: Channel, status: string): Delivery {
  const word = channel === "SMS" ? "Text" : "Email";
  const no = (why: string): Delivery => ({ channel, ok: false, words: `${word} not sent: ${why}` });
  if (status === "sent") return { channel, ok: true, words: `${word} sent` };
  if (status === "delivered") return { channel, ok: true, words: `${word} delivered` };
  if (status === "logged") return no(channel === "SMS" ? "texts were not set up" : "email was not set up");
  if (status === "skipped: opted out") return no(channel === "SMS" ? "they have not agreed to texts" : "they said no to emails");
  if (status === "skipped: no address") return no(channel === "SMS" ? "no mobile number on file" : "no email address on file");
  if (status === "bounced") return { channel, ok: false, words: `${word} came back: the address did not accept it` };
  // The provider's own reason is technical; the outbox row keeps it.
  return { channel, ok: false, words: `${word} failed to send` };
}

/** What to tell the person who pressed Send, from the outbox rows that reply wrote. */
export function replyOutcome(
  rows: readonly { type: Channel; status: string }[],
  ticketNumber: number,
): { done: string } | { notice: string } {
  if (rows.length === 0) return { notice: `Saved on repair #${ticketNumber}. There is no record of an email or text going out.` };
  const results = [...rows].sort((a, b) => a.type.localeCompare(b.type)).map((row) => delivery(row.type, row.status));
  const sent = results.filter((row) => row.ok).map((row) => (row.channel === "SMS" ? "text" : "email"));
  const failed = results.filter((row) => !row.ok).map((row) => `${row.words}.`);
  if (rows.every((row) => row.status === "logged")) {
    return { notice: `Saved on repair #${ticketNumber}, but not sent: emails and texts are not set up for this shop yet.` };
  }
  if (sent.length > 0) return { done: [`Sent by ${sent.join(" and ")}.`, ...failed].join(" ") };
  return { notice: [`Saved on repair #${ticketNumber}, but the customer has not been sent it.`, ...failed].join(" ") };
}

/* -------------------------------------------------------------------------- */
/* Can a reply reach them?                                                     */
/* -------------------------------------------------------------------------- */

export type Reach = {
  /** Where the reply will go, empty when nowhere. */
  goesTo: string[];
  /** Neither email nor texts are switched on for this shop. */
  notSetUp: boolean;
  /** Why it will not go out, when `goesTo` is empty. */
  why: string | null;
};

/** The same conditions the repair's own send applies (postUpdateAction and lib/comms), said before sending. */
export function replyReach(
  customer: { email: string | null; mobile: string | null; emailOptIn: boolean; smsOptIn: boolean },
  live: { email: boolean; sms: boolean },
): Reach {
  const email = customer.email?.trim();
  const mobile = customer.mobile?.trim();
  const goesTo = [
    ...(live.email && customer.emailOptIn && email ? [`email to ${email}`] : []),
    ...(live.sms && customer.smsOptIn && mobile ? [`text to ${mobile}`] : []),
  ];
  if (goesTo.length > 0) return { goesTo, notSetUp: false, why: null };
  if (!live.email && !live.sms) return { goesTo, notSetUp: true, why: "Emails and texts are not set up for this shop yet." };
  const reasons = [
    !live.email ? "email is not set up" : !customer.emailOptIn ? "they said no to emails" : "there is no email address on file",
    !live.sms ? "texts are not set up" : !mobile ? "there is no mobile number on file" : "they have not agreed to texts",
  ];
  return { goesTo, notSetUp: false, why: `This customer cannot be messaged: ${reasons.join(", and ")}.` };
}

/** One line of a message for the list. */
export function previewLine(body: string | null, max = 110): string {
  const line = (body ?? "").replace(/\s+/g, " ").trim();
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line;
}
