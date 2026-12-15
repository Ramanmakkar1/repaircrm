import { beforeEach, describe, expect, it, vi } from "vitest";

import { callsTo, dataOf, handlers, resetDb } from "./helpers/db-mock";

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/auth", () => ({
  requireUser: vi.fn(async () => ({ shopId: "shop_1", userId: "user_1", role: "OWNER", name: "Dana" })),
}));
vi.mock("@/lib/events", () => ({ emitTicketEvent: vi.fn(async () => {}) }));
vi.mock("@/lib/audit", () => ({ audit: vi.fn(async () => {}) }));
vi.mock("@/lib/comms", () => ({ sendEmail: vi.fn(async () => {}), sendSms: vi.fn(async () => {}) }));

const { updateTicketAction } = await import("@/app/(app)/tickets/actions");

/**
 * Editing a repair's due date: a slip of the picker (2020 for 2026) used to be
 * saved and printed as the promise on the work order. A date before the day
 * the repair was checked in is refused; one already on file is left alone.
 */
const OPENED = new Date("2026-12-14T17:00:00Z");

function stubTicket(dueDate: Date | null = null) {
  handlers["ticket.findFirst"] = () => ({ id: "tkt_1", shopId: "shop_1", customerId: "cus_1", createdAt: OPENED, dueDate });
  handlers["shop.findUnique"] = () => ({ timezone: "America/Chicago" });
  handlers["ticket.update"] = () => ({ id: "tkt_1" });
}

function form(dueDate: string): FormData {
  const fd = new FormData();
  fd.set("subject", "iPhone 14 — Screen Repair");
  fd.set("dueDate", dueDate);
  return fd;
}

beforeEach(() => resetDb());

describe("updateTicketAction: due date", () => {
  it("refuses a new due date before the repair was checked in", async () => {
    stubTicket();
    const result = await updateTicketAction("tkt_1", {}, form("2020-01-01"));
    expect(result).toEqual({ error: "Pick a due date on or after the day this repair was checked in." });
    expect(callsTo("ticket.update")).toHaveLength(0);
  });

  it("saves a due date from the check-in day on", async () => {
    stubTicket();
    expect(await updateTicketAction("tkt_1", {}, form("2026-12-14"))).toEqual({ ok: true });
    expect(dataOf("ticket.update").dueDate).toBeInstanceOf(Date);
  });

  it("keeps an old due date already on file when other fields are edited", async () => {
    const old = new Date("2020-01-01T06:00:00Z");
    stubTicket(old);
    expect(await updateTicketAction("tkt_1", {}, form("2020-01-01"))).toEqual({ ok: true });
  });
});
