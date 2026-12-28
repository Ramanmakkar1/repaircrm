import { beforeEach, describe, expect, it, vi } from "vitest";

import { callsTo, handlers, resetDb, whereOf } from "./helpers/db-mock";

/** An overdue alert the mail server refused is tried again; before, the repair was marked and never looked at again. */

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});
const mail = vi.hoisted(() => ({ deliverEmail: vi.fn(async () => "sent") }));
vi.mock("@/lib/comms/drivers", () => mail);

const { runSlaChecksForShop } = await import("@/lib/jobs/sla");

const ticket = (slaBreachedAt: Date | null) => ({
  id: "t1", number: 1, subject: "Screen", dueDate: new Date(Date.now() - 3_600_000), slaBreachedAt, slaNotifiedAt: null,
  assignedTo: { name: "Tess", email: "tess@x.test", active: true },
  customer: { firstName: "Sam", lastName: "Carter", businessName: null },
});

beforeEach(() => {
  resetDb();
  vi.stubEnv("EMAIL_DRIVER", "smtp");
  mail.deliverEmail.mockClear();
  handlers["shop.findUnique"] = () => ({ name: "Shop", timezone: "UTC" });
  handlers["user.findMany"] = () => [];
  handlers["ticket.updateMany"] = (args) => ({ count: ((args.where as { id?: { in?: string[] } }).id?.in ?? ["one"]).length });
});

describe("runSlaChecksForShop", () => {
  it("also picks up repairs marked in the last day whose alert never went out, and does not re-mark them", async () => {
    handlers["ticket.findMany"] = () => [ticket(new Date(Date.now() - 600_000))];
    expect(await runSlaChecksForShop("shop_1")).toEqual({ breached: 0, notified: 1, errors: [] });
    expect(whereOf("ticket.findMany")).toMatchObject({ OR: [{ slaBreachedAt: null }, { slaNotifiedAt: null, slaBreachedAt: { gte: expect.any(Date) } }] });
    expect(callsTo("ticket.updateMany").at(-1)?.args.data).toMatchObject({ slaNotifiedAt: expect.any(Date) });
  });

  it("with email off, tells nobody and says nobody was told", async () => {
    vi.stubEnv("EMAIL_DRIVER", "log");
    handlers["ticket.findMany"] = () => [ticket(null)];
    expect(await runSlaChecksForShop("shop_1")).toEqual({ breached: 1, notified: 0, errors: [] });
    expect(mail.deliverEmail).not.toHaveBeenCalled();
    expect(callsTo("ticket.updateMany").map((call) => call.args.data)).toEqual([{ slaBreachedAt: expect.any(Date) }]);
  });

  it("leaves a refused alert open for the next run", async () => {
    mail.deliverEmail.mockResolvedValueOnce("failed: down");
    handlers["ticket.findMany"] = () => [ticket(null)];
    expect(await runSlaChecksForShop("shop_1")).toMatchObject({ breached: 1, notified: 0 });
    expect(callsTo("ticket.updateMany")).toHaveLength(1);
  });
});
