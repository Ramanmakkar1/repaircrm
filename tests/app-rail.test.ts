import fs from "node:fs";
import path from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

/**
 * The app's one navigation (AppSidebar): the same in Easy mode and Full view,
 * a labelled rail from md (iPads, small laptops), the sidebar from xl, the bottom tab
 * bar only on a phone. No count badges on places.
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

  it("has the five everyday places, a short More group, All tools and Settings", () => {
    const html = draw("OWNER", "/counter");
    for (const href of ["/counter", "/tickets", "/customers", "/pos", "/inventory", "/appointments", "/invoices", "/reports", "/counter/tools", "/settings"]) {
      expect(hrefs(html), href).toContain(href);
    }
    expect(html).toContain(">More<");
  });

  it("lights exactly one place, and its own row wins over a borrowed one", () => {
    const at = (p: string) => [...draw("OWNER", p).matchAll(/<a href="([^"]+)"[^>]*aria-current="page"/g)].map((m) => m[1]);
    expect(at("/counter")).toEqual(["/counter"]);
    expect(at("/tickets/t1")).toEqual(["/tickets"]);
    expect(at("/invoices/i1")).toEqual(["/invoices"]);
    expect(at("/estimates")).toEqual(["/pos"]);
    expect(at("/settings")).toEqual(["/settings"]);
    expect(at("/counter/tools")).toEqual(["/counter/tools"]);
  });

  it("gives a technician no money places", () => {
    const tech = hrefs(draw("TECH", "/counter"));
    for (const href of ["/pos", "/invoices", "/estimates", "/pos/drawers"]) expect(tech).not.toContain(href);
    expect(tech).toContain("/tickets");
  });

  it("carries no count badges", () => {
    const html = draw("OWNER", "/counter");
    expect(html).not.toContain("bg-destructive");
    expect(read("components/shell/mobile-navigation.tsx")).not.toContain("bg-destructive");
  });

  it("folds to the labelled rail when names are hidden", () => {
    expect(draw("OWNER", "/counter", false)).toContain("xl:w-60");
    expect(draw("OWNER", "/counter", true)).not.toContain("xl:w-60");
  });
});
