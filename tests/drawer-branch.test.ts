import { beforeEach, describe, expect, it, vi } from "vitest";

import { handlers, resetDb, whereOf } from "./helpers/db-mock";

/** Two branches each count their own till: a drawer never expects the other branch's cash. */

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});
vi.mock("@/lib/auth", () => ({ requireUser: vi.fn(async () => ({ shopId: "shop_1", userId: "user_1", role: "OWNER" })) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/location", () => ({ newRecordLocationId: vi.fn(async () => "loc_1") }));

const { getDrawerSummaryAction } = await import("@/app/(app)/pos/drawers/actions");

const open = (locationId: string | null) => {
  handlers["cashDrawerSession.findFirst"] = () => ({ id: "d1", locationId, openedAt: new Date(), openingCents: 10_000, closedAt: null });
  for (const model of ["payment", "deposit", "refund"]) handlers[`${model}.aggregate`] = () => ({ _sum: { amountCents: 0 }, _count: 0 });
};

beforeEach(() => resetDb());

describe("what a drawer should hold", () => {
  it("counts only its own branch's cash, plus records with no branch", async () => {
    open("loc_1");
    await getDrawerSummaryAction("d1");
    const branch = { OR: [{ locationId: "loc_1" }, { locationId: null }] };
    expect(whereOf("payment.aggregate")).toMatchObject({ shopId: "shop_1", invoice: branch });
    expect(whereOf("refund.aggregate")).toMatchObject({ shopId: "shop_1", invoice: branch });
    expect(whereOf("deposit.aggregate")).toMatchObject({ shopId: "shop_1", ticket: branch });
  });

  it("counts everything when the drawer has no branch", async () => {
    open(null);
    await getDrawerSummaryAction("d1");
    expect(whereOf("payment.aggregate")).toMatchObject({ shopId: "shop_1", invoice: {} });
  });
});
