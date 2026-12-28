import { beforeEach, describe, expect, it, vi } from "vitest";

import { callsTo, handlers, resetDb } from "./helpers/db-mock";

/** Email and texting switched off: nothing is shown or stored as sent, and nothing piles up for later. */

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn(), notFound: vi.fn() }));
const auth = vi.hoisted(() => ({ role: "OWNER" }));
vi.mock("@/lib/auth", () => ({ requireUser: vi.fn(async () => ({ userId: "u", shopId: "shop_1", role: auth.role, name: "Ada" })) }));
vi.mock("@/lib/payments/square", () => ({ squareConnectionStatus: async () => ({ connected: false }) }));
vi.mock("@/lib/payments/invoice-link", () => ({ createInvoicePaymentLink: vi.fn(), takesOnlinePayments: async () => false }));
const provider = vi.hoisted(() => ({ answer: "sent" as string, sent: [] as string[] }));
vi.mock("@/lib/comms/smtp", () => ({
  deliverSmtp: async (message: { subject: string }) => {
    provider.sent.push(message.subject);
    return provider.answer;
  },
}));

const { runDueCampaignSends } = await import("@/app/(app)/marketing/engine");
const { runDueAppointmentRemindersForShop } = await import("@/lib/jobs/appointments");
const { runDueReviewRequestsForShop } = await import("@/lib/jobs/reviews");
const { sendInvoiceAction, bulkSendInvoicesAction, markInvoiceHandedOverAction } = await import("@/app/(app)/invoices/actions");
const { sendEstimateAction } = await import("@/app/(app)/estimates/actions");
const { NO_ANSWER } = await import("@/lib/comms/status");
const { lastSentWords } = await import("@/components/billing/send-types");
const { messagingOnSince } = await import("@/lib/comms/switched-on");

const NOW = new Date("2026-12-28T12:00:00Z");
const ago = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000);
const DAY = 24 * 60;

/** One shop, one customer, and rows that behave: enough of a database for the jobs. */
type Row = Record<string, unknown> & { id: string };
const world = { settings: {} as Record<string, unknown>, sends: [] as Row[], log: [] as Row[], appointments: [] as Row[], tickets: [] as Row[] };
const emailOn = (on: boolean) => vi.stubEnv("EMAIL_DRIVER", on ? "smtp" : "log");
const customer = { id: "c1", firstName: "Sam", lastName: "C", email: "sam@x.test", mobile: null, phone: null, emailOptIn: true, smsOptIn: false };

function matches(row: Row, where: Record<string, unknown>): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (["shopId", "customer", "customerId", "campaign", "direction", "providerMessageId"].includes(key)) return true;
    if (key === "OR") return (want as Record<string, unknown>[]).some((part) => matches(row, part));
    if (key === "NOT") return !(want as Record<string, unknown>[]).some((part) => matches(row, part));
    const have = row[key];
    if (want === null || typeof want !== "object") return have === want;
    if (want instanceof Date) return (have as Date)?.getTime() === want.getTime();
    const time = (value: unknown) => (value as Date).getTime();
    return Object.entries(want as Record<string, unknown>).every(([op, value]) =>
      op === "lt" ? have != null && time(have) < time(value)
        : op === "lte" ? have != null && time(have) <= time(value)
          : op === "gt" ? have != null && time(have) > time(value)
            : op === "gte" ? have != null && time(have) >= time(value)
              : op === "not" ? have !== value
                : op === "notIn" ? !(value as unknown[]).includes(have)
                  : true);
  });
}
const table = (name: string, rows: () => Row[], join: (row: Row) => object = () => ({})) => {
  handlers[`${name}.findMany`] = (args) => rows().filter((row) => matches(row, args.where as never)).slice(0, (args.take as number) ?? 999).map((row) => ({ ...row, ...join(row) }));
  handlers[`${name}.updateMany`] = (args) => {
    const hit = rows().filter((row) => matches(row, args.where as never));
    hit.forEach((row) => Object.assign(row, args.data));
    return { count: hit.length };
  };
  handlers[`${name}.update`] = (args) => Object.assign(rows().find((row) => row.id === (args.where as Row).id)!, args.data);
};

beforeEach(() => {
  resetDb();
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  vi.spyOn(console, "log").mockImplementation(() => {});
  auth.role = "OWNER";
  provider.answer = "sent";
  provider.sent = [];
  Object.assign(world, { settings: { reviews: { enabled: true, url: "https://example.com/r", delayHours: 0 } }, sends: [], log: [], appointments: [], tickets: [] });
  handlers["shop.findUnique"] = () => ({ id: "shop_1", name: "Fix It", phone: null, timezone: "UTC", settings: world.settings });
  // The one raw write these paths make: the "on since" note.
  handlers["$executeRaw"] = (args) => {
    const [key, note] = args.values as string[];
    world.settings = { ...world.settings, [key]: JSON.parse(note) };
    return 1;
  };
  handlers["customer.findFirst"] = () => customer;
  handlers["communicationLog.create"] = (args) => {
    const row = { id: `m${world.log.length}`, createdAt: new Date(), ...(args.data as object) };
    world.log.push(row);
    return row;
  };
  const prefix = (args: Record<string, unknown>) => ((args.where as Row).providerMessageId as { startsWith: string }).startsWith;
  handlers["communicationLog.findMany"] = (args) => world.log.filter((row) => String(row.providerMessageId ?? "").startsWith(prefix(args)));
  table("campaignSend", () => world.sends, () => ({ campaign: { channel: "EMAIL", subject: "Hi", body: "Hello", active: true, name: "C" }, customer, ticket: null, invoice: null }));
  // Which campaign rows are on which channel: every one here is email.
  const settle = handlers["campaignSend.updateMany"];
  handlers["campaignSend.updateMany"] = (args) => ((args.where as { campaign?: { channel: string } }).campaign?.channel === "SMS" ? { count: 0 } : settle(args));
  table("appointment", () => world.appointments, () => ({ customer, location: null }));
  table("ticket", () => world.tickets, () => ({ customer }));
});

const due = (id: string, minutesAgo: number): Row => ({ id, status: "scheduled", scheduledAt: ago(minutesAgo), customerId: "c1", ticketId: null, invoiceId: null });

describe("campaigns", () => {
  it("what falls due while email is off is skipped for good, and switching it on sends none of it", async () => {
    emailOn(false);
    world.sends = Array.from({ length: 300 }, (_, i) => due(`s${i}`, i + 1));
    expect(await runDueCampaignSends("shop_1")).toMatchObject({ sent: 0, skipped: 300, failed: 0 });
    expect(new Set(world.sends.map((row) => row.status))).toEqual(new Set(["skipped: email was switched off"]));
    expect(world.sends.some((row) => row.sentAt)).toBe(false);

    emailOn(true);
    world.sends.push({ ...due("later", 0), scheduledAt: new Date(NOW.getTime() + 60_000) });
    expect(await runDueCampaignSends("shop_1")).toMatchObject({ sent: 0 });
    vi.setSystemTime(NOW.getTime() + 2 * 60_000);
    expect(await runDueCampaignSends("shop_1")).toMatchObject({ sent: 1 });
    expect(provider.sent).toHaveLength(1);
  });

  it("holds even if no job ran while it was off", async () => {
    emailOn(true);
    world.sends = Array.from({ length: 300 }, (_, i) => due(`s${i}`, (i + 1) * 60));
    expect(await runDueCampaignSends("shop_1")).toMatchObject({ sent: 0, skipped: 300 });
    expect(provider.sent).toEqual([]);
  });

  it("a shop whose email has been on for a while is unaffected", async () => {
    emailOn(true);
    world.settings.messagingOnSince = { EMAIL: ago(30 * DAY).toISOString(), SMS: null };
    world.sends = [due("a", 60), due("b", 2 * DAY)];
    expect(await runDueCampaignSends("shop_1")).toMatchObject({ sent: 2, skipped: 0 });
  });

  it("the note keeps its first time, and forgets it when switched off", async () => {
    emailOn(true);
    expect((await messagingOnSince("shop_1")).EMAIL).toEqual(NOW);
    vi.setSystemTime(NOW.getTime() + 60_000);
    expect((await messagingOnSince("shop_1")).EMAIL).toEqual(NOW);
    expect(callsTo("$executeRaw")).toHaveLength(1);
    emailOn(false);
    expect((await messagingOnSince("shop_1")).EMAIL).toBeNull();
    expect(world.settings).toHaveProperty("reviews");
  });
});

describe("review requests", () => {
  const picked = (id: string, minutesAgo: number): Row => ({ id, number: 1, customerId: "c1", pickedUpAt: ago(minutesAgo), reviewRequestedAt: null });

  it("are neither sent nor marked while off, and pickups from then are never asked later", async () => {
    emailOn(false);
    world.tickets = [picked("t1", 30), picked("t2", 20 * DAY)];
    expect(await runDueReviewRequestsForShop("shop_1")).toEqual({ sent: 0, errors: [] });
    emailOn(true);
    expect(await runDueReviewRequestsForShop("shop_1")).toEqual({ sent: 0, errors: [] });
    expect(world.tickets.every((row) => row.reviewRequestedAt === null)).toBe(true);
    world.tickets.push({ ...picked("t3", 0), pickedUpAt: new Date(NOW.getTime() + 60_000) });
    vi.setSystemTime(NOW.getTime() + 5 * 60_000);
    expect(await runDueReviewRequestsForShop("shop_1")).toEqual({ sent: 1, errors: [] });
    expect(provider.sent).toHaveLength(1);
  });

  it("a failed request is not marked as asked, and not tried again", async () => {
    emailOn(true);
    world.settings.messagingOnSince = { EMAIL: ago(DAY).toISOString(), SMS: null };
    provider.answer = "failed: mailbox full";
    world.tickets = [picked("t1", 30)];
    await runDueReviewRequestsForShop("shop_1");
    provider.answer = "sent";
    await runDueReviewRequestsForShop("shop_1");
    expect(provider.sent).toHaveLength(1);
    expect(world.tickets[0].reviewRequestedAt).toBeNull();
  });
});

describe("appointment reminders", () => {
  const visit = (hours: number): Row => ({ id: "a1", title: "Drop-off", status: "SCHEDULED", startsAt: new Date(NOW.getTime() + hours * 3_600_000), reminderSentAt: null, customerId: "c1", ticketId: null });
  const run = (minutesLater: number) => {
    vi.setSystemTime(NOW.getTime() + minutesLater * 60_000);
    return runDueAppointmentRemindersForShop("shop_1");
  };

  it("while off nothing is tried or marked; once on, only a visit still ahead is reminded, once", async () => {
    emailOn(false);
    world.appointments = [visit(5), { ...visit(-1), id: "past" }];
    expect(await run(0)).toEqual({ sent: 0, errors: [] });
    expect(world.log).toEqual([]);
    emailOn(true);
    expect((await run(15)).sent).toBe(1);
    expect((await run(30)).sent).toBe(0);
    expect(world.appointments.map((row) => Boolean(row.reminderSentAt))).toEqual([true, false]);
  });

  it("a failure is tried three times in all, spaced out, then left; the diary never says sent", async () => {
    emailOn(true);
    provider.answer = "failed: SMTP down";
    world.appointments = [visit(20)];
    for (let minute = 0; minute <= 600; minute += 5) await run(minute);
    expect(world.log.map((row) => ((row.createdAt as Date).getTime() - NOW.getTime()) / 60_000)).toEqual([0, 10, 70]);
    expect(world.appointments[0].reminderSentAt).toBeNull();
  });

  it("a retry that works is the last", async () => {
    emailOn(true);
    provider.answer = "failed: SMTP down";
    world.appointments = [visit(20)];
    await run(0);
    provider.answer = "sent";
    for (let minute = 5; minute <= 300; minute += 5) await run(minute);
    expect(world.log.map((row) => row.status)).toEqual(["failed: SMTP down", "sent"]);
    expect(world.appointments[0].reminderSentAt).toEqual(new Date(NOW.getTime() + 10 * 60_000));
  });

  it("no answer may mean it went out, so it is never sent twice", async () => {
    emailOn(true);
    provider.answer = NO_ANSWER;
    world.appointments = [visit(20)];
    for (let minute = 0; minute <= 300; minute += 15) await run(minute);
    expect(provider.sent).toHaveLength(1);
  });

  it("never after it has started, even between tries", async () => {
    emailOn(true);
    provider.answer = "failed: SMTP down";
    world.appointments = [visit(0.1)]; // six minutes away
    await run(0);
    for (const minute of [6, 10, 15, 90]) await run(minute);
    expect(provider.sent).toHaveLength(1);
  });

  it("two passes at once send one", async () => {
    emailOn(true);
    world.appointments = [visit(5)];
    await Promise.all([run(0), run(0)]);
    expect(provider.sent).toHaveLength(1);
  });
});

describe("invoices and quotes", () => {
  const doc = (over = {}) => ({
    id: "d1", number: 1042, status: "DRAFT", taxRateBps: 0, createdAt: NOW, dueDate: null, expiresAt: null, publicToken: "tok", customerId: "c1", ticketId: null,
    customer, lines: [{ quantity: 1, unitPriceCents: 5000, taxable: false }], payments: [], refunds: [], shop: { name: "Fix It", timezone: "UTC" }, ...over,
  });
  const request = { id: "d1", subject: "", message: "", email: true, sms: false };
  beforeEach(() => {
    handlers["invoice.findFirst"] = () => doc();
    handlers["estimate.findFirst"] = () => doc();
    handlers["invoice.update"] = () => ({});
    handlers["estimate.update"] = () => ({});
  });

  it.each([["invoice", sendInvoiceAction], ["estimate", sendEstimateAction]] as const)("an %s stays a draft, and staff are told what to do instead", async (model, send) => {
    emailOn(false);
    const result = await send(request);
    if (!result.ok) throw new Error(result.error);
    expect(result).toMatchObject({ status: "DRAFT", statusChanged: false, outcomes: [{ ok: false, status: "logged" }] });
    expect(result.outcomes[0].message).toBe("Email is switched off, so nothing was sent. Copy the link, print it or call them instead. Settings, then Messaging, says how to switch it on.");
    expect(callsTo(`${model}.update`)).toEqual([]);
    auth.role = "FRONT_DESK";
    const desk = await send(request);
    expect(desk.ok && desk.outcomes[0].message).not.toContain("Settings");
  });

  it("really sent: marked as sent", async () => {
    emailOn(true);
    expect(await sendInvoiceAction(request)).toMatchObject({ status: "SENT", statusChanged: true, outcomes: [{ ok: true }] });
    expect(callsTo("invoice.update")).toHaveLength(1);
  });

  it("a batch says it once and touches nothing", async () => {
    emailOn(false);
    expect(await bulkSendInvoicesAction(["d1", "d2"])).toMatchObject({ ok: false, error: expect.stringContaining("Email is switched off") });
    expect(callsTo("invoice.findFirst")).toEqual([]);
  });

  it("staff can hand it over themselves, in their own shop only", async () => {
    handlers["invoiceLine.count"] = () => 1;
    handlers["invoice.updateMany"] = () => ({ count: 1 });
    expect(await markInvoiceHandedOverAction("d1")).toMatchObject({ ok: true });
    expect(callsTo("invoice.updateMany")[0].args).toMatchObject({ where: { shopId: "shop_1", status: "DRAFT" }, data: { status: "SENT" } });
    handlers["invoiceLine.count"] = () => 0;
    expect(await markInvoiceHandedOverAction("theirs")).toMatchObject({ ok: false });
    expect(callsTo("invoiceLine.count")[1].args.where).toMatchObject({ invoice: { shopId: "shop_1" } });
  });

  it("old rows written while it was off read as not sent", () => {
    expect(lastSentWords({ type: "EMAIL", status: "logged", createdAt: NOW })).toBe("Not sent just now: email was switched off");
    expect(lastSentWords({ type: "SMS", status: "sent", createdAt: NOW })).toBe("Last sent just now by text");
  });
});
