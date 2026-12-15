import { beforeEach, describe, expect, it, vi } from "vitest";

import { callsTo, dataOf, handlers, resetDb } from "./helpers/db-mock";

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});

const { MERGE_PARTS, mergeCustomers, mergedNotes, planMerge } = await import("@/lib/customers/merge");
type Record_ = Parameters<typeof planMerge>[0];

/**
 * Owner decision (2026-12-14): merge a duplicate customer from the customer
 * page. One transaction moves everything, the duplicate is removed, and the
 * audit log records it.
 */

const counts = (over: Partial<Record_["_count"]> = {}) =>
  Object.assign(Object.fromEntries(MERGE_PARTS.map(([part]) => [part, 0])), over) as Record_["_count"];

const record = (over: Partial<Record_> = {}): Record_ => ({
  id: "keep",
  firstName: "Elena",
  lastName: "Marquez",
  businessName: null,
  email: "elena@example.com",
  phone: null,
  mobile: "512-555-0100",
  address1: null,
  address2: null,
  city: null,
  state: null,
  postalCode: null,
  notes: "Prefers texts.",
  creditBalanceCents: 0,
  createdAt: new Date("2026-01-05T12:00:00Z"),
  _count: counts(),
  ...over,
});

const KEEP = record();
const DUP = record({
  id: "dup",
  lastName: "M.",
  email: null,
  phone: "512-555-0199",
  address1: "12 Oak St",
  notes: "Dropped a Pixel 7 last spring.",
  creditBalanceCents: 1_500,
  _count: counts({ tickets: 2, invoices: 1, estimates: 1, appointments: 1, leads: 1, deviceDiagnostics: 1 }),
});

describe("planMerge (what the preview shows)", () => {
  it("lists only what the duplicate has, in words", () => {
    const plan = planMerge(KEEP, DUP);
    expect(plan.moves.map((row) => row.label)).toEqual(["2 repairs", "1 invoice", "1 quote", "1 appointment", "1 enquiry", "1 diagnostic report"]);
    expect(plan.fills).toEqual(["phone", "address1"]);
    expect(plan.notes).toBe(true);
    expect(plan.creditCents).toBe(1_500);
  });

  it("keeps the kept customer's own details and notes first", () => {
    expect(mergedNotes("Prefers texts.", "Dropped a Pixel 7.", "Elena M.")).toBe("Prefers texts.\n\nFrom Elena M. (merged):\nDropped a Pixel 7.");
    expect(mergedNotes(null, "Dropped a Pixel 7.", "Elena M.")).toBe("From Elena M. (merged):\nDropped a Pixel 7.");
    expect(mergedNotes("Prefers texts.", "  ", "Elena M.")).toBe("Prefers texts.");
  });
});

describe("mergeCustomers (one transaction)", () => {
  beforeEach(() => {
    resetDb();
    handlers["customer.findFirst"] = (args) => {
      const where = args.where as { id: string; shopId: string };
      if (where.shopId !== "shop_1") return null;
      return where.id === "keep" ? KEEP : where.id === "dup" ? DUP : null;
    };
    for (const model of ["ticket", "invoice", "estimate", "appointment", "lead", "deviceDiagnostic", "asset", "contact", "attachment", "communicationLog", "deposit", "recurringInvoice", "creditAdjustment", "campaignSend"]) {
      handlers[`${model}.updateMany`] = () => ({ count: 1 });
    }
    handlers["portalToken.deleteMany"] = () => ({ count: 0 });
    handlers["customer.update"] = () => ({ id: "keep" });
    handlers["customer.delete"] = () => ({ id: "dup" });
    handlers["auditLog.create"] = () => ({ id: "log" });
  });

  it("moves every record to the kept customer, removes the duplicate and logs it", async () => {
    const result = await mergeCustomers({ shopId: "shop_1", userId: "user_1", keepId: "keep", duplicateId: "dup" });
    expect(result).toEqual({ ok: true, moved: 7 });
    for (const model of ["ticket", "invoice", "estimate", "appointment", "lead", "deviceDiagnostic", "contact", "attachment", "communicationLog"]) {
      expect(callsTo(`${model}.updateMany`)[0].args).toEqual({ where: { customerId: "dup" }, data: { customerId: "keep" } });
    }
    expect(dataOf("customer.update")).toEqual({
      phone: "512-555-0199",
      address1: "12 Oak St",
      notes: "Prefers texts.\n\nFrom Elena M. (merged):\nDropped a Pixel 7 last spring.",
      creditBalanceCents: { increment: 1_500 },
    });
    expect(callsTo("customer.delete")[0].args).toEqual({ where: { id: "dup" } });
    expect(dataOf("auditLog.create")).toMatchObject({ shopId: "shop_1", userId: "user_1", action: "customer.merged", entity: "customer", entityId: "keep", summary: "Merged Elena M. into Elena Marquez" });
  });

  it("refuses the same record twice, or one from another shop, writing nothing", async () => {
    expect(await mergeCustomers({ shopId: "shop_1", userId: "u", keepId: "keep", duplicateId: "keep" })).toMatchObject({ ok: false });
    expect(await mergeCustomers({ shopId: "shop_2", userId: "u", keepId: "keep", duplicateId: "dup" })).toMatchObject({ ok: false });
    expect(callsTo("ticket.updateMany")).toEqual([]);
    expect(callsTo("customer.delete")).toEqual([]);
  });
});
