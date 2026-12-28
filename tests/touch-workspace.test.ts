import { beforeEach, describe, expect, it, vi } from "vitest";
import { TOUCH_WORKSPACES, workspaceActions, workspaceBack, workspaceGroups } from "@/lib/touch-workspace";
import { phoneTabs } from "@/components/shell/mobile-navigation";

const jar = vi.hoisted(() => ({ raw: undefined as string | undefined, set: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => jar.raw ? { value: jar.raw } : undefined, set: jar.set }) }));
import { readUiPrefs, writeUiPrefs } from "@/lib/prefs";

describe("touch workspace navigation", () => {
  it("returns deep links to their workspace instead of leaving users at a dead end", () => {
    expect(workspaceBack("/tickets/job123")).toBe("/tickets");
    expect(workspaceBack("/tickets")).toBe("/counter");
    expect(workspaceBack("/counter/repairs")).toBe("/counter");
    // Edit goes back to the product it edits (it used to skip to the Stock list).
    expect(workspaceBack("/inventory/part123/edit")).toBe("/inventory/part123");
    expect(workspaceBack("/settings/assistant")).toBe("/settings");
  });
  it("keeps restricted supplier, import and drawer actions out of staff workspaces", () => {
    expect(workspaceActions(TOUCH_WORKSPACES.products, "TECH").map(action => action.href)).not.toContain("/inventory/import");
    expect(workspaceActions(TOUCH_WORKSPACES.sales, "STAFF").map(action => action.href)).not.toContain("/pos/drawers");
    expect(workspaceActions(TOUCH_WORKSPACES.customers, "TECH").map(action => action.href)).not.toContain("/customers/import");
    expect(workspaceActions(TOUCH_WORKSPACES.products, "OWNER").length).toBe(5);
  });
});

describe("the phone's More page", () => {
  // The main places of the app. Four are tabs; every other one must be a row on More.
  const PLACES = {
    OWNER: ["/pos", "/tickets", "/customers", "/inbox", "/inventory", "/invoices", "/estimates", "/appointments", "/leads", "/reports", "/settings", "/dashboard", "/time-clock", "/marketing", "/display", "/staff-switch", "/invoices/recurring", "/pos/drawers", "/inventory/purchase-orders", "/inventory/vendors", "/inventory/find-part"],
    FRONT_DESK: ["/pos", "/tickets", "/customers", "/inbox", "/inventory", "/invoices", "/estimates", "/appointments", "/leads", "/reports", "/settings", "/time-clock", "/invoices/recurring"],
    TECH: ["/tickets", "/customers", "/inbox", "/inventory", "/appointments", "/leads", "/reports", "/settings", "/time-clock", "/inventory/find-part"],
  };
  it.each(Object.entries(PLACES))("holds every place that has no tab for %s", (role, places) => {
    const tabs = phoneTabs(role).map((tab) => tab.href);
    const rows = workspaceActions(TOUCH_WORKSPACES.tools, role).map((action) => action.href);
    for (const place of places) expect([...tabs, ...rows], place).toContain(place);
  });
  it("starts with the everyday places and calls Settings Settings", () => {
    const [everyday] = workspaceGroups(workspaceActions(TOUCH_WORKSPACES.tools, "OWNER"));
    expect(everyday.actions.map((action) => action.label)).toEqual(["Customers", "Inbox", "Stock", "Invoices", "Quotes", "Appointments", "Enquiries"]);
    expect(TOUCH_WORKSPACES.tools.actions.find((action) => action.href === "/settings")?.label).toBe("Settings");
  });
  it("shows a technician no money and no owner places", () => {
    const rows = workspaceActions(TOUCH_WORKSPACES.tools, "TECH").map((action) => action.href);
    for (const hidden of ["/invoices", "/estimates", "/estimates/new", "/invoices/recurring", "/pos/drawers", "/inventory/purchase-orders", "/inventory/vendors", "/inventory/import", "/customers/import"]) expect(rows).not.toContain(hidden);
  });
});

describe("task home preference", () => {
  beforeEach(() => { jar.raw = undefined; jar.set.mockReset(); });
  it("opens new devices and former default cookies in Easy mode", async () => {
    expect((await readUiPrefs()).simple).toBe(true);
    jar.raw = JSON.stringify({ simple: false, density: "compact" });
    expect(await readUiPrefs()).toMatchObject({ simple: true, density: "compact" });
    jar.raw = "broken cookie";
    expect((await readUiPrefs()).simple).toBe(true);
  });
  it("remembers an explicit Full view choice in the updated app", async () => {
    await writeUiPrefs({ simple: false });
    jar.raw = jar.set.mock.calls[0][1];
    expect((await readUiPrefs()).simple).toBe(false);
  });
});
