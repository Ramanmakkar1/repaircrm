import { describe, expect, it } from "vitest";

import {
  conversationKey,
  delivery,
  inboxHref,
  mergeMessages,
  parseConversationKey,
  parseInboxView,
  replyOutcome,
  replyReach,
  type CommentRow,
  type LogRow,
} from "@/lib/inbox/messages";

const T0 = new Date("2026-12-01T17:00:00Z").getTime();
const at = (seconds: number) => new Date(T0 + seconds * 1000);
const comment = (over: Partial<CommentRow>): CommentRow => ({
  id: "c1", ticketId: "t1", ticketNumber: 1042, authorId: "u1", authorName: "Tess", subject: null, body: "It is ready", channel: "NOTE", createdAt: at(0), ...over,
});
const log = (over: Partial<LogRow>): LogRow => ({
  id: "l1", ticketId: "t1", type: "EMAIL", direction: "OUT", subject: null, body: "It is ready", status: "sent", createdAt: at(1), ...over,
});

describe("one message, however many rows it was stored in", () => {
  it("folds a reply's email and text into the comment, each with its own result", () => {
    const [message, ...rest] = mergeMessages(
      [comment({})],
      [log({}), log({ id: "l2", type: "SMS", body: "Repair #1042 — It is ready", status: "failed: twilio 400 {raw}", createdAt: at(2) })],
    );
    expect(rest).toEqual([]);
    expect(message).toMatchObject({ from: "shop", authorName: "Tess", body: "It is ready" });
    expect(message.deliveries.map((row) => row.words)).toEqual(["Email sent", "Text failed to send"]);
  });

  it("shows a customer's text once, as theirs, with how it came in", () => {
    const messages = mergeMessages(
      [comment({ authorId: null, authorName: null, channel: "SMS", body: "Any news?" })],
      [log({ type: "SMS", direction: "IN", status: "received", body: "Any news?" })],
    );
    expect(messages).toHaveLength(1);
    expect(messages[0]).toMatchObject({ from: "customer", via: "Text", deliveries: [] });
  });

  it("reads oldest to newest whatever order the rows arrive in", () => {
    const messages = mergeMessages(
      [comment({ id: "c3", body: "three", createdAt: at(600) }), comment({ id: "c1", body: "one" })],
      [log({ id: "l2", body: "two", createdAt: at(300) })],
    );
    expect(messages.map((message) => message.body)).toEqual(["one", "two", "three"]);
  });

  it("keeps the same words sent twice as two messages", () => {
    const messages = mergeMessages(
      [comment({ id: "a" }), comment({ id: "b", createdAt: at(30) })],
      [log({ id: "l1" }), log({ id: "l2", createdAt: at(31), status: "failed: x" })],
    );
    expect(messages.map((message) => message.deliveries.map((row) => row.ok))).toEqual([[true], [false]]);
  });

  it("does not call a removed colleague's reply the customer's", () => {
    expect(mergeMessages([comment({ authorId: null, authorName: null })], [log({})])[0].from).toBe("shop");
  });

  it("leaves an outbox row that is not on the repair out of a technician's version", () => {
    const receipt = log({ id: "r", body: "Thanks, we received your $80.00 deposit" });
    expect(mergeMessages([comment({})], [log({}), receipt], { commentsOnly: true }).map((message) => message.body)).toEqual(["It is ready"]);
    expect(mergeMessages([comment({})], [log({}), receipt])).toHaveLength(2);
  });

  it("never shows a customer's sign-in link, to anyone", () => {
    expect(mergeMessages([], [log({ body: "Here it is:\n\nhttps://x.test/portal?token=abc" })])).toEqual([]);
  });
});

describe("what happened to a message, in words", () => {
  it.each([
    ["EMAIL", "sent", true, "Email sent"],
    ["SMS", "delivered", true, "Text delivered"],
    ["EMAIL", "logged", false, "Email not sent: email was not set up"],
    ["SMS", "logged", false, "Text not sent: texts were not set up"],
    ["EMAIL", "skipped: opted out", false, "Email not sent: they said no to emails"],
    ["SMS", "skipped: no address", false, "Text not sent: no mobile number on file"],
    ["EMAIL", "failed: RESEND_API_KEY is not set", false, "Email failed to send"],
  ] as const)("%s %s", (channel, status, ok, words) => {
    expect(delivery(channel, status)).toEqual({ channel, ok, words });
  });

  it("only says Sent when something was", () => {
    expect(replyOutcome([{ type: "EMAIL", status: "sent" }], 7)).toEqual({ done: "Sent by email." });
    expect(replyOutcome([{ type: "EMAIL", status: "sent" }, { type: "SMS", status: "failed: x" }], 7)).toEqual({ done: "Sent by email. Text failed to send." });
    for (const rows of [[], [{ type: "EMAIL", status: "logged" }], [{ type: "EMAIL", status: "skipped: opted out" }]] as const) {
      expect(replyOutcome(rows, 7)).toHaveProperty("notice");
    }
  });
});

describe("can a reply reach them", () => {
  const customer = { email: "a@x.test", mobile: "555-0100", emailOptIn: true, smsOptIn: true };
  it("names both ways when both work", () => {
    expect(replyReach(customer, { email: true, sms: true }).goesTo).toEqual(["email to a@x.test", "text to 555-0100"]);
  });
  it("says it is not set up when neither is", () => {
    expect(replyReach(customer, { email: false, sms: false })).toMatchObject({ goesTo: [], notSetUp: true });
  });
  it("respects an opt-out and a missing number", () => {
    const reach = replyReach({ ...customer, emailOptIn: false, mobile: null }, { email: true, sms: true });
    expect(reach.goesTo).toEqual([]);
    expect(reach.why).toBe("This customer cannot be messaged: they said no to emails, and there is no mobile number on file.");
  });
});

describe("addresses", () => {
  it("opens on Needs reply and keeps the view, search and page", () => {
    expect(parseInboxView(undefined)).toBe("needs-reply");
    expect(inboxHref({ view: "needs-reply" })).toBe("/inbox");
    expect(inboxHref({ view: "all", q: "ann lee", page: 2 }, "c-1")).toBe("/inbox/c-1?view=all&q=ann+lee&page=2");
  });
  it("reads back only its own keys", () => {
    expect(parseConversationKey(conversationKey({ kind: "enquiry", id: "abc" }))).toEqual({ kind: "enquiry", id: "abc" });
    for (const bad of ["abc", "x-abc", "c-", "c-a/b", "c-a' OR 1=1"]) expect(parseConversationKey(bad), bad).toBeNull();
  });
});
