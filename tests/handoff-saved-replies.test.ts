import { beforeEach, describe, expect, it, vi } from "vitest";

import { callsTo, handlers, resetDb } from "./helpers/db-mock";

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
const session = vi.hoisted(() => ({ shopId: "shop_1", userId: "user_1", role: "OWNER", name: "Dana" }));
vi.mock("@/lib/auth", () => ({
  requireUser: vi.fn(async () => session),
  requireRole: vi.fn(async () => session),
  hashPassword: vi.fn(),
}));
vi.mock("@/lib/audit", () => ({ audit: vi.fn(async () => {}) }));

const { saveCannedResponseAction } = await import("@/app/(app)/settings/actions");
const { uniqueCanned } = await import("@/components/tickets/job-action-context");

beforeEach(() => {
  resetDb();
  handlers["cannedResponse.create"] = () => ({ id: "c_new" });
  handlers["cannedResponse.updateMany"] = () => ({ count: 1 });
});

describe("saved replies: the words match the form (QA hand-off 8)", () => {
  it("asks for a name and a message, the form's own labels", async () => {
    expect(await saveCannedResponseAction({ title: " ", body: "Hi" })).toEqual({ ok: false, error: "Give the saved reply a name." });
    expect(await saveCannedResponseAction({ title: "Ready", body: "" })).toEqual({ ok: false, error: "Write the message." });
  });
});

describe("saved replies: one per name (QA hand-off 6)", () => {
  it("refuses a second reply with the same name, whatever the case", async () => {
    handlers["cannedResponse.findFirst"] = () => ({ id: "c_1" });
    const result = await saveCannedResponseAction({ title: "ready for pickup", body: "Hi" });
    expect(result.ok).toBe(false);
    expect(callsTo("cannedResponse.create")).toHaveLength(0);
    const where = callsTo("cannedResponse.findFirst")[0].args.where as Record<string, unknown>;
    expect(where.shopId).toBe("shop_1");
    expect(where.title).toEqual({ equals: "ready for pickup", mode: "insensitive" });
  });

  it("lets a reply keep its own name when it is edited", async () => {
    handlers["cannedResponse.findFirst"] = () => null;
    expect(await saveCannedResponseAction({ id: "c_1", title: "Ready", body: "Hi again" })).toEqual({ ok: true });
    const where = callsTo("cannedResponse.findFirst")[0].args.where as Record<string, unknown>;
    expect(where.NOT).toEqual({ id: "c_1" });
  });

  it("shows each name once in the picker, even for rows saved before the rule", () => {
    const rows = [
      { id: "a", title: "Ready for pickup", body: "1" },
      { id: "b", title: "ready for pickup ", body: "2" },
      { id: "c", title: "Waiting on part", body: "3" },
    ];
    expect(uniqueCanned(rows).map((row) => row.id)).toEqual(["a", "c"]);
  });
});
