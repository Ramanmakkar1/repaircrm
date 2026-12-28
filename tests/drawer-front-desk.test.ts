import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { calls, callsTo, handlers, resetDb } from "./helpers/db-mock";

/** Front desk opens and counts the drawer; the history and short/over are the owner's. */

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});
const session = vi.hoisted(() => ({ shopId: "shop_1", userId: "user_1", role: "FRONT_DESK", name: "Fay" }));
vi.mock("@/lib/auth", () => ({ requireUser: vi.fn(async () => session), requireRole: vi.fn(async () => session), getSession: vi.fn(async () => session) }));
vi.mock("@/lib/location", () => ({ newRecordLocationId: vi.fn(async () => "loc_1") }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  useRouter: () => ({ refresh: vi.fn() }),
  usePathname: () => "/pos/drawers",
  useSearchParams: () => new URLSearchParams(),
}));

const { openDrawerAction, closeDrawerAction, getDrawerSummaryAction } = await import("@/app/(app)/pos/drawers/actions");
const { default: DrawersPage } = await import("@/app/(app)/pos/drawers/page");
const { default: DrawerReport } = await import("@/app/print/drawers/[id]/page");
const { DrawerChip } = await import("@/components/pos/drawer-chip");
const { TOUCH_WORKSPACES, workspaceActions } = await import("@/lib/touch-workspace");

const drawer = { id: "d1", locationId: "loc_1", openedAt: new Date("2026-12-28T15:00:00Z"), openingCents: 15_000, closedAt: null, openedBy: { name: "Ada" } };
const page = async () => renderToStaticMarkup(await DrawersPage({ searchParams: Promise.resolve({}) }));

beforeEach(() => {
  resetDb();
  session.role = "FRONT_DESK";
  handlers["cashDrawerSession.findFirst"] = () => drawer;
  handlers["$executeRaw"] = () => 1;
  handlers["cashDrawerSession.create"] = () => ({});
  handlers["cashDrawerSession.updateMany"] = () => ({ count: 1 });
  handlers["cashDrawerSession.findMany"] = () => [{ ...drawer, id: "old", closedAt: new Date("2026-12-28T23:00:00Z"), expectedCents: 20_000, countedCents: 19_000, note: null, closedBy: null }];
  handlers["shop.findUnique"] = () => ({ timezone: "UTC" });
  const sum = (amountCents: number) => () => ({ _sum: { amountCents }, _count: 1 });
  handlers["payment.aggregate"] = sum(7_500);
  handlers["deposit.aggregate"] = sum(0);
  handlers["refund.aggregate"] = sum(0);
});

describe("front desk", () => {
  it("finds Cash drawers in More, opens a drawer and counts it", async () => {
    expect(workspaceActions(TOUCH_WORKSPACES.tools, "FRONT_DESK").map((action) => action.href)).toContain("/pos/drawers");
    handlers["cashDrawerSession.findFirst"] = () => null;
    expect(await openDrawerAction(15_000)).toEqual({ ok: true });
    // One lock per shop and branch, taken before looking for an open drawer.
    expect(callsTo("$executeRaw")[0].args.values).toEqual(["drawer:shop_1:loc_1"]);
    const order = calls.map((call) => call.path);
    expect(order.indexOf("$executeRaw")).toBeLessThan(order.indexOf("cashDrawerSession.findFirst"));
    handlers["cashDrawerSession.findFirst"] = () => drawer;
    expect(await closeDrawerAction("d1", { countedCents: 22_000, note: "" })).toEqual({ ok: true });
    // The expected total is still worked out and kept, for the owner.
    expect(callsTo("cashDrawerSession.updateMany")[0].args).toMatchObject({
      where: { id: "d1", shopId: "shop_1", closedAt: null },
      data: { expectedCents: 22_500, countedCents: 22_000, closedById: "user_1" },
    });
  });

  it("is never told what the drawer should hold", async () => {
    expect(await getDrawerSummaryAction("d1")).toEqual({ ok: true, summary: null });
    expect(callsTo("payment.aggregate")).toEqual([]);
  });

  it("sees today's drawer with its button, and no history, verdict or expected total", async () => {
    const html = await page();
    expect(html).toContain("Open since");
    expect(html).toContain("Drawer actions");
    for (const owners of ["Short", "should be in it", "End-of-day report", "Drawer views"]) expect(html).not.toContain(owners);
    expect(callsTo("cashDrawerSession.findMany")).toEqual([]);
  });

  it("cannot open the end-of-day report", async () => {
    await expect(DrawerReport({ params: Promise.resolve({ id: "old" }) })).rejects.toThrow("NEXT_NOT_FOUND");
    expect(calls).toEqual([]);
  });

  it("cannot count another shop's drawer, or one somebody just closed", async () => {
    handlers["cashDrawerSession.findFirst"] = () => null;
    expect(await closeDrawerAction("theirs", { countedCents: 1, note: "" })).toMatchObject({ ok: false });
    expect(callsTo("cashDrawerSession.findFirst")[0].args.where).toMatchObject({ id: "theirs", shopId: "shop_1" });
    handlers["cashDrawerSession.findFirst"] = () => drawer;
    handlers["cashDrawerSession.updateMany"] = () => ({ count: 0 });
    expect(await closeDrawerAction("d1", { countedCents: 1, note: "" })).toEqual({ ok: false, error: "That drawer is already closed." });
  });
});

it("the owner still sees the history, the verdict and the expected total", async () => {
  session.role = "OWNER";
  const html = await page();
  expect(html).toContain("Short $10.00");
  expect(html).toContain("$225.00 should be in it now");
  expect(await getDrawerSummaryAction("d1")).toMatchObject({ ok: true, summary: { expectedCents: 22_500 } });
});

it("a technician gets the money pages' 404, and no tile", async () => {
  session.role = "TECH";
  await expect(page()).rejects.toThrow("NEXT_NOT_FOUND");
  await expect(openDrawerAction(1)).rejects.toThrow("NEXT_NOT_FOUND");
  expect(workspaceActions(TOUCH_WORKSPACES.tools, "TECH").map((action) => action.href)).not.toContain("/pos/drawers");
});

it("the chip renders for both roles", () => {
  for (const isOwner of [true, false]) expect(renderToStaticMarkup(createElement(DrawerChip, { drawer: null, isOwner }))).toContain("Drawer closed");
});
