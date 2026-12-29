import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ path: "/invoices/i1" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.path, useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => createElement("a", { href, ...rest }, children),
}));
vi.mock("next/image", () => ({ default: (props: { src: string; alt: string }) => createElement("img", { src: props.src, alt: props.alt }) }));
vi.mock("@/lib/location-actions", () => ({ setLocationCookie: vi.fn() }));

import { EmptyState } from "@/components/ui/empty-state";
import { PageHeaderSkeleton, PictureTileGridSkeleton, RecordCardsSkeleton } from "@/components/ui/skeleton";
import { Breadcrumbs, PageHeader, PAGE_TITLE_CLASS } from "@/components/ui/page-header";
import { activeTab, MobileNavigation, phoneTabs } from "@/components/shell/mobile-navigation";
import { LocationSwitcher } from "@/components/shell/location-switcher";
import { roleWords } from "@/components/shell/user-menu";
import { errorNextStep, errorToastOptions, makeErrorsSticky } from "@/components/ui/toaster";
import { isInAppNavigation } from "@/components/shell/navigation-progress";
import { prefersFinePointer, SEARCH_INPUT_PROPS } from "@/components/ui/auto-focus";
import { LinkPending } from "@/components/ui/link-pending";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const html = (node: ReturnType<typeof createElement>) => renderToStaticMarkup(node);

describe("EmptyState: a picture, plain words, one action", () => {
  it("draws one plain icon, a body-size title and the one primary button", () => {
    const out = html(createElement(EmptyState, { photo: "pickup-bag", title: "Nothing ready for pickup", hint: "Repairs marked Ready show up here.", actionLabel: "See all repairs", actionHref: "/tickets" }));
    expect(out).toContain("lucide-shopping-bag");
    expect(out).not.toContain("<img");
    // A 28px icon with no box round it, and a card-title size line.
    expect(out).toContain("size-7");
    expect(out).not.toMatch(/size-(?:10|16)/);
    expect(out.match(/bg-accent-soft/g)).toHaveLength(1); // the icon on its one soft circle
    expect(out).toContain("text-body font-semibold");
    // An old picture path still resolves to the same icon.
    expect(html(createElement(EmptyState, { photo: "/images/home/pickup-bag.webp", title: "x" }))).toContain("lucide-shopping-bag");
    // 40px with a mouse, 48px under a finger.
    expect(out).toMatch(/<a href="\/tickets"[^>]*min-h-10[^>]*pointer-coarse:min-h-12[^>]*>See all repairs<\/a>/);
  });

  it("keeps older callers working: an icon and any action node", () => {
    const Icon = () => createElement("svg", { "data-icon": "x" });
    const out = html(createElement(EmptyState, { icon: Icon, title: "None", action: createElement("button", null, "Clear filters") }));
    expect(out).toContain('data-icon="x"');
    expect(out).toContain("<button>Clear filters</button>");
  });
});

describe("loading skeletons match the real page", () => {
  it("PageHeaderSkeleton has no phantom icon tile by default, so the title does not jump", () => {
    expect(html(createElement(PageHeaderSkeleton))).not.toContain("size-11");
    expect(html(createElement(PageHeaderSkeleton, { icon: true }))).toContain("size-11");
  });

  it("is sized to PageHeader's title and description", () => {
    const out = html(createElement(PageHeaderSkeleton, { filters: 3 }));
    expect(out).toContain("h-[25px]");
    expect(out).toContain("sm:h-[27px]");
    expect(out.match(/h-12 w-28 rounded-full/g)).toHaveLength(3);
  });

  it("has card and tile skeletons in the grids the finished screens use", () => {
    expect(html(createElement(RecordCardsSkeleton, { count: 2 }))).toContain("divide-y divide-border overflow-hidden rounded-xl border");
    expect(html(createElement(PictureTileGridSkeleton, { count: 2 }))).toContain("grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4");
  });

  it("Home, the hubs and every other screen have a loading screen", () => {
    for (const path of ["app/(app)/loading.tsx", "app/(app)/counter/loading.tsx", "app/(app)/counter/[area]/loading.tsx"]) {
      expect(read(path)).toContain("export default function");
    }
  });
});

describe("page headers: one system", () => {
  it("one title size on every PageHeader", () => {
    expect(html(createElement(PageHeader, { title: "Repairs" }))).toContain(`class="${PAGE_TITLE_CLASS}"`);
  });

  it("marks the breadcrumb trail Full-mode-only, and Easy mode hides it", () => {
    const out = html(createElement(Breadcrumbs, { items: [{ label: "Repairs", href: "/tickets" }, { label: "New repair" }] }));
    expect(out).toContain('data-breadcrumbs="full-only"');
    expect(html(createElement(Breadcrumbs, { items: [{ label: "A" }], keepInEasyMode: true }))).toContain('data-breadcrumbs="keep"');
    expect(read("app/globals.css")).toContain('[data-touch-workspace="true"] [data-breadcrumbs="full-only"] { display: none; }');
  });
});

describe("phone tab bar", () => {
  it("lights exactly one tab on every screen: Home, the till under POS, the rest under More", () => {
    const tabs = phoneTabs("OWNER");
    const keys = tabs.map((tab) => tab.key);
    expect(activeTab(tabs, "/counter")).toBe("home");
    expect(activeTab(tabs, "/pos")).toBe("sell");
    // Invoices and Quotes are opened from More, so More lights on them (QA hand-off 1).
    expect(activeTab(tabs, "/invoices/i1")).toBe("more");
    expect(activeTab(tabs, "/estimates")).toBe("more");
    expect(activeTab(tabs, "/appointments")).toBe("more");
    expect(activeTab(tabs, "/counter/tools")).toBe("more");
    // More carries the rail places without a tab (Customers, Stock, Reports) and Settings.
    expect(activeTab(tabs, "/customers/c1")).toBe("more");
    expect(activeTab(tabs, "/settings")).toBe("more");
    expect(activeTab(tabs, "/inventory/vendors")).toBe("more");
    expect(activeTab(tabs, "/reports")).toBe("more");
    expect(activeTab(tabs, "/dashboard")).toBe("more");
    for (const at of ["/settings", "/inventory/vendors", "/reports", "/pos/drawers", "/leads/l1"]) expect(keys).toContain(activeTab(tabs, at));
    const tech = phoneTabs("TECH");
    expect(activeTab(tech, "/counter")).toBe("home");
    expect(activeTab(tech, "/leads/l1")).toBe("customers");
    expect(activeTab(tech, "/inventory/p1")).toBe("more");
  });

  it("has Home, the next two places and More: Sell second for the counter, no money place for a technician", () => {
    expect(phoneTabs("OWNER").map((tab) => tab.label)).toEqual(["Home", "POS", "Repairs", "More"]);
    expect(phoneTabs("FRONT_DESK").map((tab) => tab.label)).toEqual(["Home", "POS", "Repairs", "More"]);
    // Every shop type sells at the counter by default, with the same names.
    expect(phoneTabs("FRONT_DESK", "computer_laptop").map((tab) => tab.label)).toEqual(["Home", "POS", "Repairs", "More"]);
    expect(phoneTabs("TECH").map((tab) => tab.label)).toEqual(["Home", "Repairs", "Customers", "More"]);
    expect(phoneTabs("TECH").map((tab) => tab.href)).toEqual(["/counter", "/tickets", "/customers", "/counter/tools"]);
    expect(phoneTabs("TECH").some((tab) => ["/pos", "/invoices", "/estimates"].includes(tab.href))).toBe(false);
  });

  it("calls the assistant Ask, labels at 12.5px, and still renders without the shell's provider", () => {
    nav.path = "/pos/drawers";
    const out = html(createElement(MobileNavigation, { role: "OWNER" }));
    expect(out).toContain(">Ask</button>");
    expect(out).toContain("text-caption");
    expect(out).toMatch(/<a href="\/pos" aria-current="page"/);
    expect(out).not.toContain("Assistant");
    // Four places and Ask: five cells, each a 64px tap target.
    expect(out).toContain("grid-cols-5");
    expect(out.match(/<a href=/g)).toHaveLength(4);
    expect(out.match(/min-h-16/g)).toHaveLength(5);
  });
});

describe("controls row parts", () => {
  it("names the shop on the switcher, with 'All shops' for the combined view", () => {
    const locations = [{ id: "a", name: "Main" }, { id: "b", name: "Northside Kiosk" }];
    expect(html(createElement(LocationSwitcher, { locations, currentId: "all" }))).toContain("All shops");
    const main = html(createElement(LocationSwitcher, { locations, currentId: "a" }));
    expect(main).toContain('aria-label="Shop: Main. Change shop"');
    expect(main).toContain("min-h-10");
  });

  it("says the role in words", () => {
    expect(roleWords("OWNER")).toBe("Owner");
    expect(roleWords("FRONT_DESK")).toBe("Front desk");
    expect(roleWords("TECH")).toBe("Technician");
  });

  it("signs out from the whole Log out row, not only the words in it", () => {
    const menu = read("components/shell/user-menu.tsx");
    expect(menu).toContain("onSelect={() => logout.current?.requestSubmit()}");
    expect(menu).toMatch(/<form ref=\{logout\} action="\/logout" method="post"/);
    // The form lives outside the menu, so closing the menu cannot unmount it mid-submit.
    expect(menu.indexOf("<form ref={logout}")).toBeGreaterThan(menu.indexOf("</DropdownMenu>"));
  });

  it("offers Easy and Full as two clear choices that keep the person on their screen", () => {
    const view = read("components/counter/view-switch.tsx");
    expect(view).toContain("Big boxes, for the counter and phone");
    expect(view).toContain("Every list and table, for the back office");
    expect(read("app/(app)/counter/screen-style-actions.ts")).not.toContain("redirect(");
  });
});

describe("touch sizing reaches portals", () => {
  it("puts the Easy attribute on <html> while the app is mounted, and only in Easy mode", () => {
    const shell = read("components/shell/app-shell.tsx");
    expect(shell).toContain("root.dataset.touchWorkspace = \"true\"");
    expect(shell).toContain("delete root.dataset.touchWorkspace");
    expect(shell).toContain("useTouchRoot(prefs.simple)");
  });

  it("gives menu rows and options the 48px floor in Easy mode", () => {
    expect(read("app/globals.css")).toContain('[data-touch-workspace="true"] :is([role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], [role="option"]) { min-height: 48px; }');
  });

  it("makes the dialog close button 48px at every width", () => {
    const dialog = read("components/ui/dialog.tsx");
    expect(dialog).toMatch(/DialogPrimitive\.Close className="[^"]*size-12/);
    expect(dialog).not.toContain("sm:size-8");
  });
});

describe("toasts", () => {
  it("keeps an error up until it is closed and says what to do", () => {
    expect(errorToastOptions("Could not save")).toMatchObject({ duration: Number.POSITIVE_INFINITY, closeButton: true, description: "Try again. If it keeps happening, reload the page." });
    expect(errorNextStep("Could not switch shop. Try again.")).toBe("If it keeps happening, reload the page.");
    // A caller's own choices win.
    expect(errorToastOptions("x", { duration: 3000, description: "Card declined" })).toMatchObject({ duration: 3000, description: "Card declined" });
  });

  it("adds no 'reload the page' under a message that already says what to type", () => {
    expect(errorNextStep("Enter the tax rate as a number, like 8.25.")).toBeNull();
    const options = errorToastOptions("Enter a price for “Screen”. Type 0 if it's free.");
    expect(options).toMatchObject({ duration: Number.POSITIVE_INFINITY, closeButton: true });
    expect(options.description).toBeUndefined();
  });

  it("adds no 'try again' under a refusal that trying again cannot fix", () => {
    expect(errorNextStep("An account with that email already exists.")).toBeNull();
    expect(errorNextStep("Only an owner can run shop setup.")).toBeNull();
    expect(errorNextStep("That is more than the $124.14 still outstanding.")).toBeNull();
    expect(errorNextStep("Customer not found.")).toBeNull();
    // A failure that might pass on a second go still gets the advice.
    expect(errorNextStep("Could not save")).toBe("Try again. If it keeps happening, reload the page.");
    expect(errorNextStep("Couldn't reach the server. Try again.")).toBe("If it keeps happening, reload the page.");
  });

  it("wraps toast.error once", () => {
    const original = vi.fn();
    const target = { error: original as never };
    makeErrorsSticky(target);
    makeErrorsSticky(target);
    (target.error as unknown as (m: string) => void)("Could not save");
    expect(original).toHaveBeenCalledOnce();
    expect(original.mock.calls[0][1]).toMatchObject({ duration: Number.POSITIVE_INFINITY });
  });

  it("clears the errors still showing once something succeeds", () => {
    let next = 0;
    const error = vi.fn(() => ++next);
    const success = vi.fn(() => ++next);
    const dismiss = vi.fn();
    const target = { error: error as never, success: success as never, dismiss };
    makeErrorsSticky(target);
    const show = target.error as unknown as (m: string) => number;
    const ok = target.success as unknown as (m: string) => number;
    const first = show("Enter a tax rate between 0 and 100%.");
    const second = show("Could not save");
    ok("Saved. Tax rate added.");
    expect(dismiss.mock.calls.map((call) => call[0])).toEqual([first, second]);
    expect(success).toHaveBeenCalledWith("Saved. Tax rate added.");
    // Already cleared: a second success dismisses nothing more.
    ok("Saved again.");
    expect(dismiss).toHaveBeenCalledTimes(2);
  });

  it("sits bottom-right (bottom-center on the till, clear of its Pay button), clear of headers, the tab bar and the Ask button", () => {
    const toaster = read("components/ui/toaster.tsx");
    expect(toaster).toContain('position={till ? "bottom-center" : "bottom-right"}');
    expect(toaster).toContain('const till = path === "/pos" || path === "/tickets/new";');
    expect(toaster).not.toContain("top-center");
    expect(toaster).toContain("var(--rf-dock-space");
    // Above the tab bar, and above a pinned button when the screen has one.
    expect(toaster).toContain("var(--rf-tabbar, 0px) + var(--rf-pinned, 0px)");
    expect(read("app/layout.tsx")).toContain("<AppToaster theme={prefs.theme} />");
    const css = read("app/globals.css");
    expect(css).toMatch(/\[data-close-button\] \{[^}]*width: 48px;[^}]*height: 48px;/);
  });
});

describe("tap feedback and the keyboard", () => {
  const click = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };
  const anchor = (href: string, target = "") => ({ href, target, hasAttribute: () => false });

  it("starts the top bar only for an in-app link to another screen", () => {
    const origin = "http://localhost:3020";
    expect(isInAppNavigation(click, anchor("/tickets"), `${origin}/counter`, origin)).toBe(true);
    expect(isInAppNavigation(click, anchor("/tickets?status=open"), `${origin}/tickets`, origin)).toBe(true);
    expect(isInAppNavigation(click, anchor("/tickets"), `${origin}/tickets`, origin)).toBe(false);
    expect(isInAppNavigation(click, anchor("https://example.com/"), `${origin}/counter`, origin)).toBe(false);
    expect(isInAppNavigation(click, anchor("/tickets", "_blank"), `${origin}/counter`, origin)).toBe(false);
    expect(isInAppNavigation({ ...click, metaKey: true }, anchor("/tickets"), `${origin}/counter`, origin)).toBe(false);
  });

  it("renders a tile's pending mark even where next/link is mocked without useLinkStatus", () => {
    expect(html(createElement(LinkPending))).toContain('aria-hidden="true"');
  });

  it("only auto-focuses with a mouse or trackpad (never on the server)", () => {
    expect(prefersFinePointer()).toBe(false);
    expect(SEARCH_INPUT_PROPS).toMatchObject({ type: "search", enterKeyHint: "search" });
  });

  it("lets fixed bars ride above the on-screen keyboard", () => {
    expect(read("app/layout.tsx")).toContain('interactiveWidget: "resizes-content"');
  });
});

describe("dead shell code is gone", () => {
  it.each(["components/shell/topbar.tsx", "components/shell/sidebar.tsx", "components/shell/nav-links.tsx", "components/shell/new-menu.tsx", "components/shell/nav-items.ts", "components/search/search-trigger.tsx", "components/counter/simple-mode-button.tsx"])("%s", (path) => {
    expect(() => read(path)).toThrow();
  });
});

describe("sidebar lights the screen you are on", () => {
  it("lights More on the More-hub tools (Shop overview, invoices, quotes), not Reports or POS", async () => {
    const { railCurrent } = await import("@/components/shell/app-rail");
    const { activeCoreHref, tillRail } = await import("@/components/shell/rail-items");
    const { items, settings } = tillRail("OWNER");
    const lit = (path: string) => railCurrent([...items, settings], path) ?? activeCoreHref(items, path);
    expect(lit("/dashboard")).toBe("/counter/tools");
    expect(lit("/invoices/i1")).toBe("/counter/tools");
    expect(lit("/estimates/e1")).toBe("/counter/tools");
    expect(lit("/pos")).toBe("/pos");
    expect(lit("/reports")).toBe("/reports");
    expect(lit("/tickets/t1")).toBe("/tickets");
    expect(lit("/appointments")).toBe("/tickets");
    expect(lit("/inventory/vendors")).toBe("/inventory");
    expect(lit("/settings")).toBe("/settings");
  });
});
