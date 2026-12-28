import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { handlers, resetDb } from "./helpers/db-mock";

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});

import { localMatches, PLACES } from "@/components/search/places";
import { canOpen } from "@/lib/page-access";

const { resolveScan } = await import("@/lib/scan/resolve");

const ROOT = join(__dirname, "../app/(app)");
const pages = (readdirSync(ROOT, { recursive: true }) as string[]).filter((file) => /(^|\/)page\.tsx$/.test(file));

describe("canOpen agrees with every page's own guard", () => {
  it.each(pages)("%s", (file) => {
    const source = readFileSync(join(ROOT, file), "utf8");
    const path = `/${relative(ROOT, join(ROOT, file)).replace(/\/?page\.tsx$/, "").replace(/\[[^\]]+\]/g, "abc123")}`;
    const ownerOnly = /requireRole\("OWNER"\)/.test(source) || /role !== "OWNER"\) redirect\(/.test(source);
    const money = /requireMoneyUser\(\)|requireRole\("OWNER", "FRONT_DESK"\)/.test(source);
    expect(canOpen("OWNER", path)).toBe(true);
    expect(canOpen("FRONT_DESK", path), "front desk").toBe(!ownerOnly);
    expect(canOpen("TECH", path), "technician").toBe(!ownerOnly && !money);
  });
});

describe("search offers only doors that open", () => {
  it("suppliers and purchase orders are the owner's; the drawer is not a technician's", () => {
    const titles = (role: string, words: string) => localMatches(words, role).places.map((row) => row.title);
    expect(titles("OWNER", "supp")).toEqual(["Suppliers"]);
    for (const role of ["FRONT_DESK", "TECH"]) {
      expect(titles(role, "supp")).toEqual([]);
      expect(titles(role, "purchase")).toEqual([]);
    }
    expect(titles("FRONT_DESK", "drawer")).toEqual(["Cash drawers"]);
    expect(titles("TECH", "drawer")).toEqual([]);
    expect(PLACES.every((row) => canOpen("OWNER", row.href))).toBe(true);
  });
});

describe("a scan", () => {
  beforeEach(() => {
    resetDb();
    handlers["product.findFirst"] = () => null;
    handlers["productSerial.findFirst"] = () => null;
    const customer = { firstName: "Elena", lastName: "Marquez", businessName: null };
    handlers["invoice.findFirst"] = () => ({ id: "i1", number: 1012, customer });
    handlers["estimate.findFirst"] = () => ({ id: "e1", number: 1003, customer });
    handlers["purchaseOrder.findFirst"] = () => ({ id: "po1", number: 7, vendor: { name: "Parts Co" } });
  });

  it("answers 'nothing' for paperwork the role cannot open", async () => {
    expect(await resolveScan("shop_1", "I1012", "TECH")).toEqual({ kind: "none", value: "I1012" });
    expect((await resolveScan("shop_1", "E1003", "TECH")).kind).toBe("none");
    expect((await resolveScan("shop_1", "PO7", "FRONT_DESK")).kind).toBe("none");
    expect((await resolveScan("shop_1", "I1012", "FRONT_DESK")).kind).toBe("invoice");
    expect((await resolveScan("shop_1", "PO7", "OWNER")).kind).toBe("purchase-order");
  });

  it("gives a technician no price and no invoice behind a sold unit", async () => {
    handlers["product.findFirst"] = () => ({ id: "p1", name: "Screen", priceCents: 12900 });
    expect(JSON.stringify(await resolveScan("shop_1", "SCR", "TECH"))).not.toContain("12900");
    expect(JSON.stringify(await resolveScan("shop_1", "SCR", "FRONT_DESK"))).toContain("12900");
    handlers["product.findFirst"] = () => null;
    handlers["productSerial.findFirst"] = () => ({ id: "s", serial: "SN1", status: "SOLD", product: { id: "p1", name: "Phone" }, invoiceLine: { invoice: { id: "i1", number: 1012 } } });
    expect(await resolveScan("shop_1", "SN1", "TECH")).toMatchObject({ href: "/inventory/p1", serial: { invoiceNumber: null } });
    expect(await resolveScan("shop_1", "SN1", "OWNER")).toMatchObject({ href: "/invoices/i1" });
  });
});
