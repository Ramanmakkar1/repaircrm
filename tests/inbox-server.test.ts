import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { calls, callsTo, handlers, resetDb } from "./helpers/db-mock";

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});
const session = vi.hoisted(() => ({ shopId: "shop_1", userId: "u1", role: "OWNER", name: "Olive" }));
vi.mock("@/lib/auth", () => ({ requireUser: vi.fn(async () => session), getSession: vi.fn(async () => session) }));
const branch = vi.hoisted(() => ({ value: {} as { locationId?: string } }));
vi.mock("@/lib/location", () => ({ locationWhere: async () => branch.value }));
const post = vi.hoisted(() => vi.fn());
vi.mock("@/app/(app)/tickets/actions", () => ({ postUpdateAction: post }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: (href: string) => {
    throw new Error(`REDIRECT ${href}`);
  },
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/inbox",
  useSearchParams: () => new URLSearchParams(),
}));

const { loadConversation, loadConversations } = await import("@/lib/inbox/data");
const { loadAttentionCounts } = await import("@/components/counter/attention-data");
const { attentionItems } = await import("@/components/counter/attention");
const { replyFromInboxAction } = await import("@/app/(app)/inbox/actions");
const { InboxScreen } = await import("@/components/inbox/inbox-screen");
const { tillRail } = await import("@/components/shell/rail-items");

const NOW = new Date("2026-12-01T17:00:00Z");
const owner = { shopId: "shop_1", role: "OWNER" };
const tech = { shopId: "shop_1", role: "TECH" };
const isNeedsReply = (sql: string) => !sql.includes("WITH messages");
const listQuery = () => callsTo("$queryRaw").find((call) => !isNeedsReply(String(call.args.sql)))?.args as { sql: string; values: unknown[] } | undefined;

const XSS = '<img src=x onerror="alert(1)"><b>bold</b>';
const customer = {
  id: "cus_1", firstName: "Anna", lastName: "Lopez", businessName: null, phone: null, mobile: "780-555-0142",
  email: "anna@example.com", emailOptIn: true, smsOptIn: true,
};

let waiting: string[] = [];
beforeEach(() => {
  resetDb();
  post.mockReset();
  session.role = "OWNER";
  branch.value = {};
  waiting = ["t1", "t2"];
  handlers["$queryRaw"] = (args) =>
    isNeedsReply(String(args.sql))
      ? waiting.map((id) => ({ id }))
      : [{ kind: "customer", id: "cus_1", at: NOW, direction: "IN", channel: "SMS", body: XSS, ticketId: "t1", total: 1 }];
  handlers["customer.findMany"] = () => [customer];
  handlers["customer.findFirst"] = () => customer;
  handlers["lead.findMany"] = () => [];
  handlers["lead.findFirst"] = () => null;
  handlers["lead.count"] = () => 0;
  handlers["cannedResponse.findMany"] = () => [{ id: "r1", title: "Ready", body: "It is ready." }];
  handlers["shop.findUnique"] = () => ({ timezone: "America/Edmonton" });
  handlers["ticket.findMany"] = () => [
    { id: "t0", number: 1040, subject: "Old job", status: "Resolved", resolvedAt: NOW, lastInboundAt: null, customerId: "cus_1" },
    { id: "t1", number: 1041, subject: "Screen", status: "New", resolvedAt: null, lastInboundAt: new Date(NOW.getTime() - 1000), customerId: "cus_1" },
    { id: "t2", number: 1042, subject: "Battery", status: "New", resolvedAt: null, lastInboundAt: NOW, customerId: "cus_1" },
  ];
  handlers["ticketComment.findMany"] = () => [
    { id: "c1", ticketId: "t1", authorId: null, subject: null, body: XSS, channel: "SMS", createdAt: NOW, author: null, ticket: { number: 1041 } },
  ];
  handlers["communicationLog.findMany"] = () => [];
});

describe("needs reply is one number everywhere", () => {
  it("is Home's own count, for the same branch", async () => {
    for (const path of ["ticket.count", "invoice.count", "product.count"]) handlers[path] = () => 0;
    const list = await loadConversations(owner, { locationId: "loc_2" }, { view: "needs-reply" });
    const home = await loadAttentionCounts(owner, { locationId: "loc_2" }, NOW);
    expect(list.needsReplyCount).toBe(home.replies);
    const both = callsTo("$queryRaw").filter((call) => isNeedsReply(String(call.args.sql)));
    expect(both).toHaveLength(2);
    expect(both[0].args).toEqual(both[1].args);
    expect(attentionItems(home, "OWNER").find((item) => item.key === "replies")).toMatchObject({ href: "/inbox", count: 2 });
  });

  it("lists exactly the customers of those repairs, one row each, and says how many are waiting", async () => {
    const list = await loadConversations(owner, {}, { view: "needs-reply" });
    expect(listQuery()?.values).toEqual(expect.arrayContaining(["t1", "t2"]));
    expect(list.rows).toHaveLength(1);
    expect(list.rows[0]).toMatchObject({ key: "c-cus_1", name: "Anna Lopez", via: "Text", needsReply: 2 });
  });

  it("asks nothing more when nobody is waiting", async () => {
    waiting = [];
    expect((await loadConversations(owner, {}, { view: "needs-reply" })).rows).toEqual([]);
    expect(calls).toHaveLength(1);
  });
});

describe("tenancy", () => {
  it("scopes every query to the shop", async () => {
    await loadConversations(owner, {}, { view: "all", q: "Anna" });
    await loadConversation(owner, {}, { kind: "customer", id: "cus_1" });
    await loadConversation(owner, {}, { kind: "enquiry", id: "lead_1" });
    for (const call of calls) {
      if (call.path === "$queryRaw") expect(call.args.values, call.path).toContain("shop_1");
      else expect(call.args.where, call.path).toMatchObject({ shopId: "shop_1" });
    }
    // Every table the list reads has its own shop filter: comments, wrote-in, outbox, enquiries.
    expect(listQuery()?.values.filter((value) => value === "shop_1").length).toBeGreaterThanOrEqual(6);
  });

  it("is a 404 for another shop's customer, or a key that is not one", async () => {
    handlers["customer.findFirst"] = () => null;
    await expect(InboxScreen({ searchParams: {}, open: "c-other" })).rejects.toThrow("NEXT_NOT_FOUND");
    resetDb();
    await expect(InboxScreen({ searchParams: {}, open: "nonsense" })).rejects.toThrow("NEXT_NOT_FOUND");
    expect(calls).toHaveLength(0);
  });

  it("follows an enquiry to the customer it became", async () => {
    handlers["lead.findFirst"] = (args) => ("customerId" in (args.where as object) ? null : { customerId: "cus_1" });
    await expect(InboxScreen({ searchParams: { view: "all" }, open: "e-lead_1" })).rejects.toThrow("REDIRECT /inbox/c-cus_1?view=all");
  });
});

describe("a technician sees what the repair shows them, and no more", () => {
  it("never reads the outbox for the list", async () => {
    await loadConversations(tech, {}, { view: "all" });
    expect(listQuery()?.sql).not.toContain("CommunicationLog");
    resetDbCallsOnly();
    await loadConversations(owner, {}, { view: "all" });
    expect(listQuery()?.sql).toContain("CommunicationLog");
  });

  it("never loads an invoice message, and drops a receipt or quote that is not on the repair", async () => {
    handlers["communicationLog.findMany"] = () => [
      { id: "l1", ticketId: "t1", type: "EMAIL", direction: "OUT", subject: "Deposit received", body: "We received your $80.00 deposit", status: "sent", createdAt: NOW },
    ];
    const seen = await loadConversation(tech, {}, { kind: "customer", id: "cus_1" });
    expect(callsTo("communicationLog.findMany")[0].args.where).toEqual({ shopId: "shop_1", customerId: "cus_1", invoiceId: null, ticketId: { not: null } });
    expect(JSON.stringify(seen)).not.toContain("$80");
    const full = await loadConversation(owner, {}, { kind: "customer", id: "cus_1" });
    expect(JSON.stringify(full)).toContain("$80");
  });
});

/** Forget the calls, keep the handlers. */
function resetDbCallsOnly() {
  calls.length = 0;
}

describe("replying", () => {
  const form = (fields: Record<string, string>) => {
    const data = new FormData();
    for (const [name, value] of Object.entries(fields)) data.set(name, value);
    return data;
  };

  it("goes through the repair's own send, as a message to the customer, with nothing but the words", async () => {
    post.mockResolvedValue({ ok: true });
    handlers["ticket.findFirst"] = () => ({ number: 1041 });
    handlers["communicationLog.findMany"] = () => [{ type: "EMAIL", status: "sent" }];
    const result = await replyFromInboxAction("t1", {}, form({ body: " Yes, it is ready ", status: "Resolved" }));
    expect(result).toEqual({ ok: true, done: "Sent by email." });
    expect(post).toHaveBeenCalledTimes(1);
    const [ticketId, , sent] = post.mock.calls[0] as [string, unknown, FormData];
    expect(ticketId).toBe("t1");
    expect([...sent.entries()]).toEqual([["isPublic", "on"], ["body", "Yes, it is ready"]]);
    // It writes nothing itself: no comment, no outbox row, no repair change.
    expect(calls.map((call) => call.path).sort()).toEqual(["communicationLog.findMany", "ticket.findFirst"]);
    for (const call of calls) expect(call.args.where).toMatchObject({ shopId: "shop_1" });
  });

  it("does not claim it was sent when sending is off", async () => {
    post.mockResolvedValue({ ok: true });
    handlers["ticket.findFirst"] = () => ({ number: 1041 });
    handlers["communicationLog.findMany"] = () => [{ type: "EMAIL", status: "logged" }];
    const result = await replyFromInboxAction("t1", {}, form({ body: "Hello" }));
    expect(result.done).toBeUndefined();
    expect(result.notice).toBe("Saved on repair #1041, but not sent: emails and texts are not set up for this shop yet.");
  });

  it("passes a refusal on, and never posts an empty reply", async () => {
    expect((await replyFromInboxAction("t1", {}, form({ body: "  " }))).error).toBe("Write a message first.");
    expect(post).not.toHaveBeenCalled();
    post.mockResolvedValue({ error: "Repair not found." });
    expect(await replyFromInboxAction("t9", {}, form({ body: "Hi" }))).toEqual({ error: "Repair not found." });
    expect(calls).toHaveLength(0);
  });
});

describe("the screen", () => {
  const draw = async (open?: string) => renderToStaticMarkup((await InboxScreen({ searchParams: {}, open })) as React.ReactElement);

  it("shows HTML in a message as the characters they typed", async () => {
    const html = await draw("c-cus_1");
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("<b>bold</b>");
    expect(html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;&lt;b&gt;bold&lt;/b&gt;");
  });

  it("puts the waiting repair first, says Needs reply in words, and links the repair and customer", async () => {
    const html = await draw("c-cus_1");
    expect(html).toContain("Needs reply on 2 repairs");
    expect(html).toContain('aria-label="Reply about repair #1042"');
    expect(html).toContain('href="/tickets/t2"');
    expect(html).toContain('href="/customers/cus_1"');
    expect(html.match(/<h1/g)).toHaveLength(1);
  });

  it("says when sending is not set up: the owner gets Settings, others get who to ask", async () => {
    vi.stubEnv("EMAIL_DRIVER", "log");
    vi.stubEnv("SMS_DRIVER", "log");
    const html = await draw("c-cus_1");
    expect(html).toContain("Emails and texts are not set up for this shop yet.");
    expect(html).toContain('href="/settings?tab=messaging"');
    expect(html).toContain("Save without sending");
    expect(html).not.toContain("Send reply");
    session.role = "TECH";
    expect(await draw("c-cus_1")).toContain("Ask the shop owner to set them up.");
    vi.unstubAllEnvs();
  });

  it("has a useful empty state", async () => {
    waiting = [];
    const html = await draw();
    expect(html).toContain("Nobody is waiting for a reply");
    expect(html).toContain('href="/inbox?view=all"');
  });

  it("is on every role's menu", () => {
    for (const role of ["OWNER", "FRONT_DESK", "TECH"]) {
      expect(tillRail(role).items.find((item) => item.href === "/inbox"), role).toMatchObject({ label: "Inbox", count: "replies" });
    }
  });
});
