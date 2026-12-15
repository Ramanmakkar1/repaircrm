import { beforeEach, describe, expect, it, vi } from "vitest";

import { callsTo, handlers, resetDb } from "./helpers/db-mock";

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});

const { attachDiagnostic, deleteUnlinkedDiagnostic, listUnlinkedDiagnostics } = await import("@/lib/diagnostics/store");

/**
 * QA 9.10 / owner decision: reports the PC app saved with no repair and no
 * customer are listed on Settings > PC app, with "Attach to a repair" and
 * "Delete" (which asks first, in the UI).
 */

beforeEach(() => resetDb());

describe("reports not on a repair", () => {
  it("lists only this shop's reports with no repair and no customer", async () => {
    handlers["deviceDiagnostic.findMany"] = () => [];
    await listUnlinkedDiagnostics("shop_1");
    expect(callsTo("deviceDiagnostic.findMany")[0].args.where).toEqual({ shopId: "shop_1", ticketId: null, customerId: null });
  });

  it("attaches a report to a repair by number, and to that repair's customer", async () => {
    handlers["ticket.findFirst"] = (args) => ((args.where as { number: number }).number === 1003 ? { id: "t1", number: 1003, customerId: "c1" } : null);
    handlers["deviceDiagnostic.updateMany"] = () => ({ count: 1 });
    expect(await attachDiagnostic("shop_1", "d1", 1003)).toEqual({ ok: true, message: "Report attached to repair #1003." });
    expect(callsTo("ticket.findFirst")[0].args.where).toEqual({ shopId: "shop_1", number: 1003 });
    expect(callsTo("deviceDiagnostic.updateMany")[0].args).toEqual({
      where: { id: "d1", shopId: "shop_1", ticketId: null, customerId: null },
      data: { ticketId: "t1", customerId: "c1" },
    });
  });

  it("says plainly when the repair does not exist or the report was already filed", async () => {
    handlers["ticket.findFirst"] = () => null;
    expect(await attachDiagnostic("shop_1", "d1", 99_999)).toEqual({ ok: false, error: "There is no repair #99999." });
    expect(await attachDiagnostic("shop_1", "d1", Number.NaN)).toMatchObject({ ok: false });
    handlers["ticket.findFirst"] = () => ({ id: "t1", number: 1003, customerId: "c1" });
    handlers["deviceDiagnostic.updateMany"] = () => ({ count: 0 });
    expect(await attachDiagnostic("shop_1", "d1", 1003)).toMatchObject({ ok: false });
  });

  it("lets the owner delete any unlinked report, and others only their own", async () => {
    handlers["deviceDiagnostic.deleteMany"] = () => ({ count: 1 });
    await deleteUnlinkedDiagnostic({ shopId: "shop_1", userId: "u1", role: "OWNER" }, "d1");
    await deleteUnlinkedDiagnostic({ shopId: "shop_1", userId: "u2", role: "TECH" }, "d1");
    const [owner, tech] = callsTo("deviceDiagnostic.deleteMany").map((call) => call.args.where);
    expect(owner).toEqual({ id: "d1", shopId: "shop_1", ticketId: null, customerId: null });
    expect(tech).toEqual({ id: "d1", shopId: "shop_1", ticketId: null, customerId: null, createdById: "u2" });
  });
});
