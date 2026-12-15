import { beforeEach, describe, expect, it, vi } from "vitest";

import { callsTo, dataOf, handlers, resetDb } from "./helpers/db-mock";

/**
 * Start on a repair nobody has hands it to the person starting it, when they do
 * bench work (technician or owner). Seen in the shop drill: #1017 went to
 * In Progress and still said "Unassigned".
 */

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));
const session = vi.hoisted(() => ({ userId: "user_tech", shopId: "shop_1", role: "TECH", name: "Marcus Webb" }));
vi.mock("@/lib/auth", () => ({ requireUser: vi.fn(async () => session) }));
vi.mock("@/lib/events", () => ({ emitTicketEvent: vi.fn(async () => {}), emitInvoiceEvent: vi.fn(async () => {}) }));
vi.mock("@/lib/comms", () => ({ sendEmail: vi.fn(async () => ({ ok: true })), sendSms: vi.fn(async () => ({ ok: true })) }));

const { postUpdateAction } = await import("@/app/(app)/tickets/actions");
const { claimsOnStart } = await import("@/components/tickets/job-screen-logic");

function seed(ticket: { status: string; assignedToId: string | null }, claimedCount = 1) {
  handlers["ticket.findFirst"] = () => ({
    id: "t_1",
    shopId: "shop_1",
    number: 1017,
    subject: "Screen",
    customerId: "cus_1",
    customer: { email: null, mobile: null, smsOptIn: false },
    ...ticket,
  });
  handlers["ticket.update"] = () => ({});
  handlers["ticket.updateMany"] = () => ({ count: claimedCount });
  handlers["ticketComment.create"] = () => ({});
}

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
};

describe("claimsOnStart", () => {
  const base = { from: "New", to: "In Progress", assignedToId: null, role: "TECH" };

  it("claims for a technician or owner starting a repair nobody has", () => {
    expect(claimsOnStart(base)).toBe(true);
    expect(claimsOnStart({ ...base, role: "OWNER" })).toBe(true);
    expect(claimsOnStart({ ...base, from: "Waiting for Parts", to: " in progress " })).toBe(true);
  });

  it("never claims for front desk, from someone else, or when it is not a start", () => {
    expect(claimsOnStart({ ...base, role: "FRONT_DESK" })).toBe(false);
    expect(claimsOnStart({ ...base, assignedToId: "user_other" })).toBe(false);
    expect(claimsOnStart({ ...base, to: "Ready for Pickup" })).toBe(false);
    expect(claimsOnStart({ ...base, from: "in progress", to: "In Progress" })).toBe(false);
  });
});

describe("postUpdateAction: Start hands the repair to whoever starts it", () => {
  beforeEach(() => {
    resetDb();
    session.role = "TECH";
  });

  it("a technician starting an unassigned repair takes it, and says so", async () => {
    seed({ status: "New", assignedToId: null });
    const result = await postUpdateAction("t_1", {}, form({ status: "In Progress" }));

    expect(result).toEqual({ ok: true, done: "Started. It's yours now." });
    const claim = callsTo("ticket.updateMany")[0];
    expect(claim.args).toEqual({
      where: { id: "t_1", shopId: "shop_1", assignedToId: null },
      data: { assignedToId: "user_tech" },
    });
    expect(dataOf("ticketComment.create").body).toBe("Status changed to In Progress. Taken by Marcus Webb.");
  });

  it("never takes a repair that already has someone", async () => {
    seed({ status: "New", assignedToId: "user_other" });
    const result = await postUpdateAction("t_1", {}, form({ status: "In Progress" }));

    expect(result).toEqual({ ok: true, done: "Moved to In Progress." });
    expect(callsTo("ticket.updateMany")).toHaveLength(0);
  });

  it("front desk pressing Start leaves it unassigned", async () => {
    session.role = "FRONT_DESK";
    seed({ status: "New", assignedToId: null });
    const result = await postUpdateAction("t_1", {}, form({ status: "In Progress" }));

    expect(result).toEqual({ ok: true, done: "Moved to In Progress." });
    expect(callsTo("ticket.updateMany")).toHaveLength(0);
    expect(dataOf("ticketComment.create").body).toBe("Status changed to In Progress.");
  });

  it("a note on a repair already In Progress is not a start, whatever the letter case", async () => {
    seed({ status: "in progress", assignedToId: null });
    const result = await postUpdateAction("t_1", {}, form({ status: "In Progress", body: "Ordered the screen" }));

    expect(result).toEqual({ ok: true });
    expect(callsTo("ticket.updateMany")).toHaveLength(0);
  });

  it("moving to another status claims nothing", async () => {
    seed({ status: "In Progress", assignedToId: null });
    await postUpdateAction("t_1", {}, form({ status: "Ready for Pickup" }));
    expect(callsTo("ticket.updateMany")).toHaveLength(0);
  });

  it("losing the race to another starter moves the status but claims nothing", async () => {
    seed({ status: "New", assignedToId: null }, 0);
    const result = await postUpdateAction("t_1", {}, form({ status: "In Progress" }));

    expect(result).toEqual({ ok: true, done: "Moved to In Progress." });
    expect(callsTo("ticket.update")).toHaveLength(1);
    expect(dataOf("ticketComment.create").body).toBe("Status changed to In Progress.");
  });

  it("a note written with the start stays exactly as written", async () => {
    seed({ status: "New", assignedToId: null });
    const result = await postUpdateAction("t_1", {}, form({ status: "In Progress", body: "Opening it up" }));

    expect(result.done).toBe("Started. It's yours now.");
    expect(dataOf("ticketComment.create").body).toBe("Opening it up");
  });
});
