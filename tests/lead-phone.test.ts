import { beforeEach, describe, expect, it, vi } from "vitest";

import { callsTo, handlers, resetDb } from "./helpers/db-mock";

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
}));
const session = { shopId: "shop_1", userId: "user_1", role: "FRONT_DESK", name: "Dana" };
vi.mock("@/lib/auth", () => ({
  requireUser: vi.fn(async () => session),
  requireRole: vi.fn(async () => session),
}));
vi.mock("@/lib/events", () => ({ emitLeadEvent: vi.fn(async () => {}) }));

const { createLeadAction, updateLeadAction } = await import("@/app/(app)/leads/actions");

function form(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) fd.set(key, value);
  return fd;
}

/**
 * An enquiry is a name and a number to call back. "12" was saved as the
 * number, and converting the enquiry then carried it onto a customer.
 */
describe("enquiry phone number", () => {
  beforeEach(() => {
    resetDb();
    handlers["lead.create"] = () => ({ id: "lead_1" });
    handlers["lead.updateMany"] = () => ({ count: 1 });
  });

  it("refuses a number too short to call", async () => {
    const result = await createLeadAction({}, form({ name: "Larry", phone: "12" }));
    expect(result?.fieldErrors?.phone).toBe("Check their phone number. It needs at least 7 digits (2 so far).");
    expect(callsTo("lead.create")).toHaveLength(0);
  });

  it("refuses words in the phone box on edit too", async () => {
    const result = await updateLeadAction("lead_1", {}, form({ name: "Larry", phone: "call later" }));
    expect(result?.fieldErrors?.phone).toMatch(/Use digits/);
    expect(callsTo("lead.updateMany")).toHaveLength(0);
  });

  it("saves a real number, or none", async () => {
    await expect(createLeadAction({}, form({ name: "Larry", phone: "(512) 555-0777" }))).rejects.toThrow("REDIRECT:/leads/lead_1");
    await expect(createLeadAction({}, form({ name: "Larry" }))).rejects.toThrow("REDIRECT:/leads/lead_1");
  });
});
