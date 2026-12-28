import { beforeEach, describe, expect, it, vi } from "vitest";

import { calls, resetDb } from "./helpers/db-mock";

/**
 * The money policy (lib/money-access.ts) on the ACTIONS and card routes behind
 * the money pages. The pages already 404 for a technician, but an action is its
 * own public endpoint: these used to check only that somebody was signed in, so
 * a technician could read balances, make pay links and open a drawer directly.
 */

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});

const session = vi.hoisted(() => ({ shopId: "shop_1", userId: "user_1", role: "TECH", name: "Tess", email: "tech@x" }));
vi.mock("@/lib/auth", () => ({ requireUser: vi.fn(async () => session), requireRole: vi.fn(async () => session) }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: (href: string) => {
    throw new Error(`REDIRECT ${href}`);
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

// Loaded up front, so a slow machine is not charged against each test's time limit.
const MODULES = {
  invoices: await import("@/app/(app)/invoices/actions"),
  estimates: await import("@/app/(app)/estimates/actions"),
  recurring: await import("@/app/(app)/invoices/recurring/actions"),
  pos: await import("@/app/(app)/pos/actions"),
  drawers: await import("@/app/(app)/pos/drawers/actions"),
  statement: await import("@/app/(app)/customers/[id]/statement/actions"),
} as const;

const intent = await import("@/app/api/payments/terminal/intent/route");
const token = await import("@/app/api/payments/terminal/connection-token/route");
const square = await import("@/app/api/payments/square/terminal/pos-status/route");

beforeEach(() => resetDb());

describe("a technician calling a money action directly", () => {
  it.each(Object.keys(MODULES) as (keyof typeof MODULES)[])("%s: every action 404s before touching the database", async (name) => {
    const actions = Object.entries(MODULES[name]).filter(([, value]) => typeof value === "function");
    expect(actions.length).toBeGreaterThan(0);
    for (const [action, run] of actions) {
      await expect((run as (...args: unknown[]) => Promise<unknown>)(new FormData(), new FormData(), new FormData()), action).rejects.toThrow("NEXT_NOT_FOUND");
    }
    expect(calls).toEqual([]);
  });

  it("the card-reader routes 404 too", async () => {
    const request = (body?: unknown) => new Request("http://localhost/api?id=x", body ? { method: "POST", body: JSON.stringify(body) } : undefined);
    await expect(intent.POST(request({ invoiceId: "inv_1" }))).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(token.POST()).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(square.GET(request())).rejects.toThrow("NEXT_NOT_FOUND");
    expect(calls).toEqual([]);
  });
});
