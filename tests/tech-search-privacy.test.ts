import { beforeEach, describe, expect, it, vi } from "vitest";
import { callsTo, handlers, resetDb } from "./helpers/db-mock";

/**
 * The money policy (lib/money-access.ts) on the app's search and hub screens:
 * a technician never gets an invoice, an estimate, a price or a way into the
 * register, whatever they type. Enforced on the server: the palette renders
 * whatever the route returns.
 */

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});
const session = vi.hoisted(() => ({ value: { userId: "u1", shopId: "shop_1", role: "TECH", name: "Tam", email: "t@x" } as Record<string, string> | null }));
vi.mock("@/lib/auth", () => ({ getSession: async () => session.value }));

import { isMoneyHref } from "@/lib/money-access";
import { localMatches, PLACES, startTiles } from "@/components/search/places";
import { TOUCH_WORKSPACES, workspaceActions } from "@/lib/touch-workspace";
import type { SearchGroup } from "@/components/search/types";

const { GET } = await import("@/app/api/app-search/route");

const customer = { firstName: "Elena", lastName: "Marquez", businessName: null };
const invoice = { id: "i1", number: 1012, status: "PAID", customer };
const product = { id: "p1", name: "iPhone 13 screen", sku: "SCR-13", stockQty: 3, active: true, priceCents: 12900, category: "Parts", catalogImage: null, attachments: [] };
const soldUnit = { id: "s1", serial: "SN-1012", status: "SOLD", product: { id: "p1", name: "iPhone 13 screen", category: "Parts", catalogImage: null }, invoiceLine: { invoice: { id: "i1", number: 1012 } } };

beforeEach(() => {
  resetDb();
  session.value = { userId: "u1", shopId: "shop_1", role: "TECH", name: "Tam", email: "t@x" };
  for (const path of ["customer.findMany", "ticket.findMany", "lead.findMany"]) handlers[path] = () => [];
  handlers["ticket.findFirst"] = () => null;
  handlers["invoice.findMany"] = () => [invoice];
  handlers["invoice.findFirst"] = () => invoice;
  handlers["estimate.findMany"] = () => [];
  handlers["estimate.findFirst"] = () => null;
  handlers["product.findMany"] = () => [product];
  handlers["productSerial.findMany"] = () => [soldUnit];
  handlers["$queryRaw"] = () => [];
});

const search = async (q: string) => (await GET(new Request(`http://x/api/app-search?q=${encodeURIComponent(q)}`))).json();

describe("search for a technician", () => {
  it("never looks up invoices or estimates, even by number", async () => {
    const body = await search("INV-1012");
    expect(callsTo("invoice.findMany")).toHaveLength(0);
    expect(callsTo("invoice.findFirst")).toHaveLength(0);
    expect(callsTo("estimate.findMany")).toHaveLength(0);
    expect(callsTo("estimate.findFirst")).toHaveLength(0);
    const types = body.groups.map((g: SearchGroup) => g.type);
    expect(types).not.toContain("invoice");
    expect(types).not.toContain("estimate");
  });

  it("finds a part with its stock, but no price is loaded or sent", async () => {
    const body = await search("screen");
    const select = callsTo("product.findMany")[0].args.select as Record<string, unknown>;
    expect(select.priceCents).toBe(false);
    const products = body.groups.find((g: SearchGroup) => g.type === "product");
    expect(products.items[0].subtitle).toContain("3 in stock");
    expect(products.items[0]).not.toHaveProperty("price");
    expect(JSON.stringify(body)).not.toContain("129");
  });

  it("points a sold serial at the product, not the invoice it left on", async () => {
    const body = await search("SN-1012");
    const units = body.groups.find((g: SearchGroup) => g.type === "serial");
    expect(units.items[0].href).toBe("/inventory/p1");
    expect(JSON.stringify(units)).not.toMatch(/invoice/i);
  });

  it("still shows the owner the invoice, the price and the sale", async () => {
    session.value = { userId: "u2", shopId: "shop_1", role: "OWNER", name: "Dana", email: "d@x" };
    const body = await search("1012");
    expect(body.groups.find((g: SearchGroup) => g.type === "invoice").items[0]).toMatchObject({ title: "Invoice #1012" });
    const units = body.groups.find((g: SearchGroup) => g.type === "serial");
    expect(units.items[0].href).toBe("/invoices/i1");
  });
});

describe("search shortcuts for a technician", () => {
  it("offers no New sale box and no Sell, invoice or estimate place", () => {
    expect(startTiles(false).map((tile) => tile.href)).not.toContain("/pos");
    expect(startTiles(true).map((tile) => tile.href)).toContain("/pos");
    const typed = localMatches("sel", false);
    expect([...typed.starts, ...typed.places].some((row) => isMoneyHref(row.href))).toBe(false);
  });

  it("flags every money place, so the palette can drop it", () => {
    for (const place of PLACES) {
      if (isMoneyHref(place.href)) expect(place.money, place.title).toBe(true);
    }
  });
});

describe("hub tiles for a technician", () => {
  it("money hubs are marked so their page 404s", () => {
    expect(TOUCH_WORKSPACES.invoices.money).toBe(true);
    expect(TOUCH_WORKSPACES.sales.money).toBe(true);
  });

  it("no hub hands a technician a tile into a money page", () => {
    for (const [key, workspace] of Object.entries(TOUCH_WORKSPACES)) {
      for (const action of workspaceActions(workspace, "TECH")) {
        expect(isMoneyHref(action.href), `${key}: ${action.label}`).toBe(false);
        expect(action.money, `${key}: ${action.label}`).not.toBe(true);
      }
    }
  });

  it("the owner still gets New estimate in More tools", () => {
    const labels = workspaceActions(TOUCH_WORKSPACES.tools, "OWNER").map((action) => action.label);
    expect(labels).toContain("New estimate");
  });
});
