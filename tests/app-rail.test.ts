import fs from "node:fs";
import path from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

/**
 * The app's one navigation (AppSidebar): the same in Easy mode and Full view,
 * a dark 104px till rail from md (iPads, laptops, the counter screen), the bottom
 * tab bar only on a phone. No count badges on places.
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

  it("has the till's places in counter order, More, then Settings and Switch at the foot; the logo is home", () => {
    const html = draw("OWNER", "/pos");
    const links = hrefs(html);
    // The logo comes first and goes home: the register for the counter.
    expect(links[0]).toBe("/pos");
    expect(html).toMatch(/<a href="\/pos" title="[^"]*" aria-label="[^"]*: home"/);
    expect(links.slice(1)).toEqual(["/pos", "/tickets", "/customers", "/inventory", "/reports", "/counter/tools", "/settings", "/staff-switch"]);
    for (const label of ["POS", "Repairs", "Customers", "Stock", "Reports", "More", "Settings", "Switch"]) expect(html, label).toContain(`>${label}<`);
    // No separate Home place (the first place is home), no "All tools" row, no wide sidebar.
    expect(links).not.toContain("/counter");
    expect(html).not.toContain("All tools");
    // The front desk gets the same till.
    expect(hrefs(draw("FRONT_DESK", "/pos"))).toEqual(links);
  });

  it("lights exactly one place, and its own row wins over a borrowed one", () => {
    const at = (p: string) => [...draw("OWNER", p).matchAll(/<a href="([^"]+)"[^>]*aria-current="page"/g)].map((m) => m[1]);
    expect(at("/pos")).toEqual(["/pos"]);
    expect(at("/tickets/t1")).toEqual(["/tickets"]);
    expect(at("/appointments")).toEqual(["/tickets"]);
    expect(at("/customers/c1")).toEqual(["/customers"]);
    // Money screens live under Sell; the shop overview under Reports.
    expect(at("/invoices/i1")).toEqual(["/pos"]);
    expect(at("/estimates")).toEqual(["/pos"]);
    expect(at("/dashboard")).toEqual(["/reports"]);
    expect(at("/settings")).toEqual(["/settings"]);
    // Home's hub and its tools page both live under More.
    expect(at("/counter")).toEqual(["/counter/tools"]);
    expect(at("/counter/tools")).toEqual(["/counter/tools"]);
  });

  it("gives a technician no money places, and the logo takes them to the repairs queue", () => {
    const tech = hrefs(draw("TECH", "/tickets"));
    for (const href of ["/pos", "/invoices", "/estimates", "/pos/drawers"]) expect(tech).not.toContain(href);
    expect(tech).toContain("/tickets");
    expect(tech[0]).toBe("/tickets");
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
    expect(places).toHaveLength(8);
    for (const place of places) {
      expect(place).toContain("h-[60px]");
      expect(place).toContain(place.includes("/staff-switch") ? "xl:h-12" : "xl:h-10");
      expect(place).toContain("data-touch-control");
    }
  });
});
