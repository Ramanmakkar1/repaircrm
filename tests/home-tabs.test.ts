import { describe, expect, it } from "vitest";
import { asHomeTab, HOME_TAB_KEYS } from "@/components/counter/home-tab-cookie";
import { homeTiles, tileAllowed } from "@/components/counter/home-tiles";
import { primaryActionFor, secondaryActionFor } from "@/components/counter/start-actions";
import { getShopTypePreset } from "@/lib/shop-profile-ui";

describe("Home tab memory", () => {
  it("accepts only the three real tabs", () => {
    for (const key of HOME_TAB_KEYS) expect(asHomeTab(key)).toBe(key);
  });

  it("ignores anything else so a bad link or cookie opens the default tab", () => {
    expect(asHomeTab("settings")).toBeUndefined();
    expect(asHomeTab("")).toBeUndefined();
    expect(asHomeTab(undefined)).toBeUndefined();
    expect(asHomeTab(null)).toBeUndefined();
    expect(asHomeTab("COUNTER")).toBeUndefined();
  });
});

describe("Home tiles by role", () => {
  const groups = homeTiles({ open: 3, ready: 2, unpaid: 1, low: 0, booked: 0 });
  const all = [...groups.counter, ...groups.stock, ...groups.shop];
  const titles = (role: string) => all.filter((tile) => tileAllowed(tile, role)).map((tile) => tile.title);

  it("gives the owner every tile", () => {
    expect(titles("OWNER")).toHaveLength(all.length);
  });

  it("keeps money away from a technician, by flag and by link", () => {
    const tech = titles("TECH");
    for (const title of ["Take payment", "Add product", "Money", "Purchase orders", "Suppliers", "Import stock"]) expect(tech).not.toContain(title);
    for (const title of ["Repairs", "Pickup & pay", "Find customer", "View & add stock", "Low stock", "Time clock"]) expect(tech).toContain(title);
    expect(tileAllowed({ href: "/invoices?status=unpaid" }, "TECH")).toBe(false);
  });

  it("keeps buying and imports with the owner", () => {
    const desk = titles("FRONT_DESK");
    expect(desk).toContain("Take payment");
    for (const title of ["Purchase orders", "Suppliers", "Import stock"]) expect(desk).not.toContain(title);
  });

  it("flags waiting work with its word, never colour alone", () => {
    expect(groups.counter.find((tile) => tile.title === "Pickup & pay")?.alert).toBe("2 ready");
    expect(groups.stock.find((tile) => tile.title === "Low stock")?.alert).toBeUndefined();
  });
});

describe("Home's start buttons", () => {
  it("drop New sale for a role without money or a shop with the till off", () => {
    const preset = getShopTypePreset("phone_tablet");
    expect(primaryActionFor(preset).href).toBe("/tickets/new");
    expect(secondaryActionFor(preset, true, {})?.href).toBe("/pos");
    expect(secondaryActionFor(preset, false, {})?.href).not.toBe("/pos");
    expect(secondaryActionFor(preset, true, { counter_pos: false })?.href).not.toBe("/pos");
  });
});
