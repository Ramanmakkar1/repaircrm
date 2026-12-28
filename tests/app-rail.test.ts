import fs from "node:fs";
import path from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

/**
 * The app's one navigation (AppSidebar): the same in Easy mode and Full view,
 * a white 104px rail from md (iPads, laptops, the counter screen) that becomes
 * a labelled sidebar from xl, the bottom tab bar only on a phone. Home comes
 * first. No count badges on places.
 */

const nav = vi.hoisted(() => ({ path: "/counter" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.path, useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => createElement("a", { href, ...rest }, children),
}));
vi.mock("@/app/(app)/prefs-actions", () => ({ setRailCollapsedAction: vi.fn() }));

const { AppSidebar } = await import("@/components/shell/app-sidebar");

const read = (file: string) => fs.readFileSync(path.resolve(__dirname, "..", file), "utf8");
const draw = (role: string, at: string, collapsed = false) => {
  nav.path = at;
  return renderToStaticMarkup(createElement(AppSidebar, { role, collapsed }));
};
const hrefs = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);

describe("AppSidebar", () => {
  it("is the shell's only navigation beside the phone tab bar, in both modes", () => {
    const shell = read("components/shell/app-shell.tsx");
    expect(shell).toContain("<AppSidebar");
    expect(shell).not.toContain("SlimRail");
    expect(shell).not.toContain("GroupedRail");
    const bar = read("components/shell/mobile-navigation.tsx");
    expect(bar).toContain('"md:hidden"');
    expect(bar).not.toContain("lg:hidden");
    expect(bar).not.toContain("sm:hidden");
  });

  it("has Home, then the till's places in counter order, More, then Settings and Switch at the foot; the logo is Home", () => {
    const html = draw("OWNER", "/pos");
    const links = hrefs(html);
    expect(links[0]).toBe("/counter");
    expect(html).toMatch(/<a href="\/counter" title="[^"]*" aria-label="[^"]*: home"/);
    expect(links.slice(1)).toEqual(["/counter", "/pos", "/tickets", "/customers", "/inbox", "/inventory", "/reports", "/counter/tools", "/settings", "/staff-switch"]);
    for (const label of ["Home", "POS", "Repairs", "Customers", "Stock", "Reports", "More", "Settings", "Switch"]) expect(html, label).toContain(`>${label}<`);
    expect(html).not.toContain("All tools");
    // The front desk gets the same rail.
    expect(hrefs(draw("FRONT_DESK", "/pos"))).toEqual(links);
  });

  it("lights exactly one place, and its own row wins over a borrowed one", () => {
    const at = (p: string) => [...draw("OWNER", p).matchAll(/<a href="([^"]+)"[^>]*aria-current="page"/g)].map((m) => m[1]);
    expect(at("/counter")).toEqual(["/counter"]);
    expect(at("/pos")).toEqual(["/pos"]);
    expect(at("/tickets/t1")).toEqual(["/tickets"]);
    expect(at("/appointments")).toEqual(["/tickets"]);
    expect(at("/customers/c1")).toEqual(["/customers"]);
    // Invoices, quotes and the shop overview are opened from More, so More lights (QA hand-off 1).
    expect(at("/invoices/i1")).toEqual(["/counter/tools"]);
    expect(at("/estimates")).toEqual(["/counter/tools"]);
    expect(at("/dashboard")).toEqual(["/counter/tools"]);
    expect(at("/settings")).toEqual(["/settings"]);
    // Home's tools hub lives under More.
    expect(at("/counter/tools")).toEqual(["/counter/tools"]);
  });

  it("gives a technician no money places, and the logo takes them Home", () => {
    const tech = hrefs(draw("TECH", "/tickets"));
    for (const href of ["/pos", "/invoices", "/estimates", "/pos/drawers"]) expect(tech).not.toContain(href);
    expect(tech).toContain("/tickets");
    expect(tech[0]).toBe("/counter");
  });

  it("carries no count badges", () => {
    const html = draw("OWNER", "/counter");
    expect(html).not.toContain("bg-destructive");
    expect(read("components/shell/mobile-navigation.tsx")).not.toContain("bg-destructive");
  });

  it("is a 104px rail on a tablet and a 240px labelled sidebar from xl, whether or not names were hidden", () => {
    const open = draw("OWNER", "/pos", false);
    expect(open).toContain("w-[104px]");
    expect(open).toContain("xl:w-60");
    // The stored "hide names" preference no longer folds anything.
    expect(draw("OWNER", "/pos", true)).toBe(open);
    // Every place is a 60px block on the tablet rail, a 40px row in the sidebar, and marked as a touch control.
    const places = [...open.matchAll(/<a href="[^"]+"[^>]*>/g)].map((m) => m[0]).slice(1);
    expect(places).toHaveLength(10);
    for (const place of places) {
      expect(place).toContain("h-[60px]");
      expect(place).toContain(place.includes("/staff-switch") ? "xl:h-12" : "xl:h-10");
      expect(place).toContain("data-touch-control");
    }
  });
});
