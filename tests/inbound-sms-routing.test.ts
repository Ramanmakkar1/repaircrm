import { createHmac } from "node:crypto";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { calls, callsTo, handlers, resetDb } from "./helpers/db-mock";

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});
vi.mock("@/lib/events", () => ({ emitLeadEvent: vi.fn(), emitTicketEvent: vi.fn() }));

const { POST } = await import("@/app/api/inbound/sms/route");
const { textPreference } = await import("@/app/api/inbound/_lib/inbound");

const URL_ = "https://app.test/api/inbound/sms";
const PHONE = "+17805550134";

const resetDbCalls = () => void (calls.length = 0);

/** One number for the whole server; what the database knows about this phone. */
const world = { shops: 2, lastTexted: null as string | null, customerIn: [] as string[] };

function text(body: string, over: { signature?: string; sid?: string } = {}) {
  const params: Record<string, string> = { From: PHONE, To: "+15550001111", Body: body, MessageSid: over.sid ?? "SM1" };
  const signed = Object.keys(params).sort().reduce((all, key) => all + key + params[key], URL_);
  const signature = over.signature ?? createHmac("sha1", "tok").update(signed).digest("base64");
  return POST(new Request(URL_, { method: "POST", body: new URLSearchParams(params), headers: { "x-twilio-signature": signature } }));
}
const logs = () => callsTo("communicationLog.create").map((call) => call.args.data as Record<string, unknown>);

beforeEach(() => {
  resetDb();
  vi.stubEnv("TWILIO_AUTH_TOKEN", "tok");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  Object.assign(world, { shops: 2, lastTexted: null, customerIn: [] });
  handlers["shop.findMany"] = () => ["a", "b"].slice(0, world.shops).map((id) => ({ id }));
  handlers["$queryRaw"] = (args) => {
    const sql = String(args.sql);
    if (sql.includes('"CommunicationLog"')) return world.lastTexted ? [{ shopId: world.lastTexted }] : [];
    if (sql.includes("DISTINCT")) return world.customerIn.map((shopId) => ({ shopId }));
    return world.customerIn.includes((args.values as string[])[0]) ? [{ id: `cust_${(args.values as string[])[0]}` }] : [];
  };
  handlers["$executeRaw"] = () => 1;
  handlers["communicationLog.findFirst"] = () => null;
  handlers["communicationLog.create"] = () => ({ id: "log" });
  handlers["lead.findUnique"] = () => null;
  handlers["lead.create"] = () => ({ id: "lead" });
  handlers["productFeedback.findUnique"] = () => null;
  handlers["productFeedback.create"] = () => ({ id: "fb" });
  handlers["ticket.findFirst"] = () => ({ id: "t1", number: 1001 });
  handlers["ticket.update"] = () => ({});
  handlers["ticketComment.create"] = () => ({});
});

describe("a text when several shops share the number", () => {
  it("goes to the shop that texted this phone last, even when another has the customer too", async () => {
    Object.assign(world, { lastTexted: "b", customerIn: ["a", "b"] });
    expect((await text("Is it ready?")).status).toBe(200);
    expect(logs()).toEqual([expect.objectContaining({ shopId: "b", customerId: "cust_b", direction: "IN", body: "Is it ready?" })]);
    const lookup = callsTo("$queryRaw")[0].args;
    // Only texts that really went out count, matched on the digits of the number.
    expect(lookup.sql).toMatch(/'SMS'[^]*'OUT'[^]*'sent'/);
    expect(lookup.values).toEqual(["7805550134"]);
  });

  it("goes to the only shop with that customer when none has texted them", async () => {
    world.customerIn = ["a"];
    await text("Hello");
    expect(logs()).toEqual([expect.objectContaining({ shopId: "a" })]);
  });

  it.each([[["a", "b"], /More than one shop/], [[], /No shop/]] as const)("is left for the operator, and no shop, when %j have the customer", async (customerIn, why) => {
    world.customerIn = [...customerIn];
    expect((await text("My code is 4412")).status).toBe(200);
    expect(logs()).toEqual([]);
    expect(callsTo("lead.create")).toEqual([]);
    const [row] = callsTo("productFeedback.create");
    expect(row.args.data).toMatchObject({ id: expect.stringMatching(/^in_/), kind: "OTHER", detail: expect.stringContaining("My code is 4412") });
    expect((row.args.data as { detail: string }).detail).toMatch(why);
    expect(row.args.data).not.toHaveProperty("reporterShopId");
    expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toMatch(/4412|0134/);
  });

  it("one shop on the server still gets everything", async () => {
    world.shops = 1;
    await text("Do you fix iPads?");
    expect(callsTo("lead.create")[0].args.data).toMatchObject({ shopId: "a", phone: PHONE });
  });
});

describe("the same text delivered again", () => {
  it.each(["communicationLog.findFirst", "lead.findUnique", "productFeedback.findUnique"])("is dropped before a shop is chosen (%s)", async (path) => {
    world.lastTexted = "b";
    handlers[path] = () => ({ id: "seen" });
    expect((await text("Hi")).status).toBe(200);
    expect(callsTo("shop.findMany")).toEqual([]);
    expect(logs()).toEqual([]);
  });

  it("is saved once when both arrive together", async () => {
    Object.assign(world, { lastTexted: "a", customerIn: ["a"] });
    handlers["communicationLog.create"] = () => {
      throw Object.assign(new Error("dup"), { code: "P2002" });
    };
    expect((await text("Hi")).status).toBe(200);
    world.lastTexted = null;
    world.customerIn = [];
    handlers["productFeedback.create"] = handlers["communicationLog.create"];
    expect((await text("Hi")).status).toBe(200);
  });
});

describe("STOP and START", () => {
  it("STOP turns texts off for that number in the replying shop only, and opens no new repair", async () => {
    Object.assign(world, { lastTexted: "b", customerIn: ["a", "b"] });
    handlers["ticket.findFirst"] = () => null;
    await text(" stop. ");
    const [change] = callsTo("$executeRaw");
    expect(change.args.values).toEqual([false, "b", "7805550134", "7805550134"]);
    expect(callsTo("$executeRaw")).toHaveLength(1);
    expect(logs()).toEqual([expect.objectContaining({ shopId: "b" })]);
    expect(callsTo("ticket.create")).toEqual([]);
    await text("START", { sid: "SM2" });
    expect(callsTo("$executeRaw")[1].args.values).toEqual([true, "b", "7805550134", "7805550134"]);
  });

  it("STOP that no one shop can be given changes nobody's setting", async () => {
    world.customerIn = ["a", "b"];
    await text("STOP");
    expect(callsTo("$executeRaw")).toEqual([]);
    expect(callsTo("productFeedback.create")).toHaveLength(1);
  });

  it("only the bare word counts", () => {
    expect(textPreference("Please stop by the shop")).toBeNull();
    expect(textPreference("Yes")).toBeNull();
    expect(textPreference("Unsubscribe")).toBe("stop");
  });
});

describe("an email that matches no shop", () => {
  const email = async (over: Record<string, unknown> = {}) => {
    vi.stubEnv("INBOUND_SECRET", "tok");
    const { POST: post } = await import("@/app/api/inbound/email/route");
    return post(new Request("https://app.test/api/inbound/email?token=tok", {
      method: "POST",
      body: JSON.stringify({ from: "Ada <ada@x.test>", to: "nobody@shops.test", subject: "Quote?", text: "How much for a screen?", messageId: "<m1>", ...over }),
    }));
  };

  it("is kept for the operator and no shop, with nothing sent back", async () => {
    const fetched = vi.spyOn(globalThis, "fetch");
    expect((await email()).status).toBe(200);
    const [row] = callsTo("productFeedback.create");
    expect(row.args.data).toMatchObject({ id: expect.stringMatching(/^in_/), title: "Email from ada@x.test was not given to a shop" });
    expect((row.args.data as { detail: string }).detail).toMatch(/Sent to: nobody@shops.test[^]*Subject: Quote\?[^]*How much/);
    expect(row.args.data).not.toHaveProperty("reporterShopId");
    expect(logs()).toEqual([]);
    expect(callsTo("lead.create")).toEqual([]);
    expect(fetched).not.toHaveBeenCalled();
  });

  it("is kept once however often it is delivered, with or without a message id", async () => {
    const ids = async (over: Record<string, unknown>) => {
      resetDbCalls();
      await email(over);
      await email(over);
      return callsTo("productFeedback.create").map((call) => (call.args.data as { id: string }).id);
    };
    const [a, b] = await ids({});
    expect(a).toBe(b);
    const [c, d] = await ids({ messageId: undefined });
    expect(c).toBe(d);
    expect(c).not.toBe(a);
    handlers["productFeedback.create"] = () => {
      throw Object.assign(new Error("dup"), { code: "P2002" });
    };
    expect((await email()).status).toBe(200);
  });
});

it("a bad signature is refused before anything is read", async () => {
  expect((await text("Hi", { signature: "bad" })).status).toBe(401);
  expect(callsTo("shop.findMany")).toEqual([]);
});
