import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { NeedsYouRow } from "@/lib/dashboard/logic";
import type { ShopOverview } from "@/lib/dashboard/overview";
import { getShopTypePreset } from "@/lib/shop-profile-ui";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/counter",
  useSearchParams: () => new URLSearchParams(),
}));

const { TodayHome } = await import("@/components/counter/today-home");
const { buildTodayHome, secondaryActionFor } = await import("@/components/counter/today-data");
const { ShopProfileProvider } = await import("@/components/shop-profile/shop-profile-provider");

/**
 * Home (the Today page), drawn from a plain overview: every number once and a
 * link, nothing drawn for an empty section, and no money for a technician.
 *
 * The figures are all different on purpose (open 18, late 4, ready 3, in
 * progress 6, due today 8, owed $1,234.56, low stock 7), and nothing else on
 * the page carries those digits, so "appears once" can be counted in the text.
 */

// Tags become spaces, then a space before a full stop goes ("18 open repairs." is a link and a full stop).
const text = (markup: string) =>
  markup.replace(/<[^>]*>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").replace(/ ([.,])/g, "$1").trim();
const links = (markup: string) => [...markup.matchAll(/<a [^>]*href="([^"]+)"/g)].map((match) => match[1].replace(/&amp;/g, "&"));
const times = (haystack: string, needle: string) => haystack.split(needle).length - 1;
/** How often a whole number stands on its own in the text ("3", not the 3 in "$1,234.56"). */
const standalone = (haystack: string, value: string) => (haystack.match(new RegExp(`(?<![\\d.,$])${value.replace(/[$.]/g, "\\$&")}(?![\\d.,])`, "g")) ?? []).length;

const phone = { type: "Phone", make: "Apple", model: "iPhone" };

const ROWS: NeedsYouRow[] = [
  {
    key: "late-t1",
    kind: "overdue-repair",
    ticketId: "t1",
    tag: "Overdue",
    score: 90,
    sentence: "Elena Marquez's iPhone was due yesterday.",
    visual: { kind: "device", device: phone, label: "iPhone" },
    action: { label: "Open", href: "/tickets/t1" },
  },
  {
    key: "ready-t2",
    kind: "ready-waiting",
    ticketId: "t2",
    tag: "Ready",
    score: 60,
    sentence: "Sam Lee's iPad is ready to collect.",
    visual: { kind: "device", device: { type: "Tablet", make: "Apple", model: "iPad" }, label: "iPad" },
    action: { label: "Call", href: "tel:+15125550111", call: true },
  },
  {
    key: "reply-t4",
    kind: "reply",
    ticketId: "t4",
    tag: "Reply",
    score: 50,
    sentence: "Noor Haddad wrote in and is waiting for an answer.",
    visual: { kind: "person", name: "Noor Haddad" },
    action: { label: "Reply", href: "/tickets/t4" },
  },
];

function overview(over: Partial<ShopOverview> = {}): ShopOverview {
  return {
    generatedAt: Date.UTC(2026, 9, 10, 15),
    showMoney: true,
    canOrder: true,
    isTech: false,
    shopName: "Demo Repair Shop",
    branchName: null,
    greeting: "Good morning",
    firstName: "Dana",
    dateLabel: "Saturday, October 10",
    timezone: "America/Edmonton",
    today: null,
    owed: { totalCents: 123_456, count: 2, overdueCount: 0, customers: [], lateInvoices: [], truncated: false },
    bench: {
      tiles: [
        { status: "New", count: 9, overdue: 1, href: "/tickets?status=New", devices: [] },
        { status: "In Progress", count: 6, overdue: 3, href: "/tickets?status=In%20Progress", devices: [] },
        { status: "Ready for Pickup", count: 3, overdue: 0, href: "/tickets?status=Ready%20for%20Pickup", devices: [] },
      ],
      open: 18,
      late: 4,
      dueToday: 8,
      needsReply: 1,
      sentence: "18 open repairs. 4 are late.",
      finish: null,
    },
    needsYou: { rows: ROWS, candidates: ROWS.length },
    workload: { rows: [], hidden: 0 },
    selling: null,
    popular: [],
    appointments: [
      { id: "a1", title: "Screen fitting", customerName: "Ana Ruiz", startsAt: Date.UTC(2026, 9, 10, 17), day: "Today", time: "11:15 AM", href: "/appointments?view=day&date=2026-10-10" },
      { id: "a2", title: "Battery check", customerName: null, startsAt: Date.UTC(2026, 9, 11, 17), day: "Tomorrow", time: "11:45 AM", href: "/appointments?view=day&date=2026-10-11" },
    ],
    stockWatch: { total: 7, items: [] },
    myQueue: null,
    ...over,
  };
}

const TECH_OVERVIEW: Partial<ShopOverview> = { showMoney: false, canOrder: false, isTech: true, owed: null, today: null, selling: null };

const SERVER_SHOP = {
  shopId: "shop_1",
  shopSlug: "demo-repair",
  shopName: "Demo Repair Shop",
  shopPhone: "",
  shopAddress: "",
  shopTaxRate: "0",
  shopTaxRateBps: 0,
  hasLogo: false,
  isDemoShop: false,
  hasExistingSetup: true,
};

/** Home as the app draws it: inside the shop profile (a phone & tablet shop, the default before the browser loads). */
function render(data: ReturnType<typeof buildTodayHome>) {
  return renderToStaticMarkup(
    React.createElement(
      ShopProfileProvider,
      // `children` is the third argument; the cast only tells the types so.
      { serverShop: SERVER_SHOP, userRole: data.role, userEmail: "owner@example.test" } as React.ComponentProps<typeof ShopProfileProvider>,
      React.createElement(TodayHome, { data }),
    ),
  );
}

describe("Home says every number once, and each one is a link", () => {
  const markup = render(buildTodayHome(overview(), "OWNER"));
  const readable = text(markup);

  it("draws one strip of four plain numbers, each opening its list", () => {
    expect(times(markup, "data-today-numbers")).toBe(1);
    const strip = [...markup.matchAll(/<a [^>]*data-number="[^>]*>/g)].map(([tag]) => [/data-number="(\w+)"/.exec(tag)?.[1], /href="([^"]+)"/.exec(tag)?.[1].replace(/&amp;/g, "&")]);
    expect(strip).toEqual([
      ["ready", "/tickets?status=Ready%20for%20Pickup"],
      ["inProgress", "/tickets?status=In%20Progress"],
      ["dueToday", "/tickets?due=today"],
      ["owed", "/invoices?status=unpaid"],
    ]);
    expect(readable).toContain("Ready for pickup 3");
    expect(readable).toContain("In progress 6");
    expect(readable).toContain("Due today 8");
    expect(readable).toContain("Owed to you $1,234.56");
  });

  it("never repeats a figure anywhere on the page", () => {
    for (const value of ["18", "4", "3", "6", "8", "7", "$1,234.56"]) expect(standalone(readable, value), value).toBe(1);
  });

  it("links the numbers in the line under the greeting too", () => {
    expect(readable).toContain("Good morning, Dana");
    expect(readable).toContain("Saturday, October 10 · 18 open repairs. 4 are late.");
    expect(links(markup)).toEqual(expect.arrayContaining(["/tickets", "/tickets?due=overdue", "/inventory?filter=low"]));
  });

  it("has no red count badges and no coloured dots outside a status word", () => {
    expect(markup).not.toMatch(/bg-destructive\b|data-status-strip/);
    // The only status colours are the soft pills on the rows: one per row, a tint and its dot.
    expect(times(markup, "bg-status-")).toBe(ROWS.length * 2);
  });

  it("shows the first thing to do as Up next and the rest under Needs attention", () => {
    expect(times(markup, "data-up-next")).toBe(1);
    expect(times(markup, "data-needs-attention")).toBe(1);
    expect(readable).toContain("Up next Overdue Elena Marquez's iPhone was due yesterday. Open");
    expect(readable).toContain("Needs attention Ready Sam Lee's iPad is ready to collect. Call");
    expect(readable).toContain("Reply Noor Haddad wrote in and is waiting for an answer. Reply");
    expect(links(markup)).toEqual(expect.arrayContaining(["/tickets/t1", "tel:+15125550111", "/tickets/t4"]));
    expect(readable).not.toContain("all caught up");
  });

  it("lists only today's visits in the Today column, with the way to every other tool", () => {
    expect(readable).toContain("11:15 AM Ana Ruiz Screen fitting");
    expect(readable).not.toContain("Battery check");
    expect(readable).toContain("7 items are running low");
    expect(links(markup)).toEqual(expect.arrayContaining(["/counter/tools", "/appointments?view=day&date=2026-10-10"]));
  });

  it("keeps the shop type's two start buttons", () => {
    expect(links(markup)).toEqual(expect.arrayContaining(["/tickets/new", "/pos"]));
    expect(readable).toContain("New repair");
    expect(readable).toContain("New sale");
  });

  it("has none of the old Home: no tabs, no card grid, no Settings tile", () => {
    expect(markup).not.toMatch(/role="tab"|Stock &amp; purchasing|Shop management|Waiting-room TV/);
    expect(links(markup)).not.toContain("/settings");
  });
});

describe("Home hides what is empty", () => {
  it("shows a calm all-caught-up card, and no Up next or Needs attention, when nothing needs anyone", () => {
    const markup = render(buildTodayHome(overview({ needsYou: { rows: [], candidates: 0 }, stockWatch: { total: 0, items: [] }, appointments: [] }), "OWNER"));
    const readable = text(markup);
    expect(markup).not.toContain("data-up-next");
    expect(markup).not.toContain("data-needs-attention");
    expect(readable).toContain("You're all caught up");
    expect(links(markup).filter((href) => href === "/tickets/new")).toHaveLength(2);
    // No low stock line at all, and a quiet line instead of a list of visits.
    expect(markup).not.toContain("data-low-stock");
    expect(readable).not.toContain("running low");
    expect(readable).toContain("Nothing booked today");
    // A phone shop has appointments switched off by default, so it is not nudged to book one...
    expect(links(markup)).not.toContain("/appointments?new=1");
    // ...and a shop that uses them gets the Book link (no profile loaded: nothing is switched off).
    const booking = renderToStaticMarkup(
      React.createElement(TodayHome, { data: buildTodayHome(overview({ needsYou: { rows: [], candidates: 0 }, appointments: [] }), "OWNER") }),
    );
    expect(links(booking)).toContain("/appointments?new=1");
  });

  it("drops the Needs attention card when only one thing needs doing", () => {
    const markup = render(buildTodayHome(overview({ needsYou: { rows: ROWS.slice(0, 1), candidates: 1 } }), "OWNER"));
    expect(markup).toContain("data-up-next");
    expect(markup).not.toContain("data-needs-attention");
    expect(markup).not.toContain("data-caught-up");
  });

  it("says nothing is on the bench, with no number, when the shop is empty", () => {
    const empty = overview({ bench: { ...overview().bench, tiles: [], open: 0, late: 0, dueToday: 0 } });
    expect(text(render(buildTodayHome(empty, "OWNER")))).toContain("Saturday, October 10 · Nothing is on the bench.");
  });
});

describe("a technician's Home has no money", () => {
  const markup = render(buildTodayHome(overview(TECH_OVERVIEW), "TECH"));
  const readable = text(markup);

  it("shows Late where Owed would be, and says it only there", () => {
    expect(readable).toContain("Late 4");
    expect(readable).not.toMatch(/Owed|owed/);
    expect(readable).toContain("Saturday, October 10 · 18 open repairs.");
    expect(standalone(readable, "4")).toBe(1);
  });

  it("carries no amount, no money screen and no sale button", () => {
    expect(readable).not.toMatch(/\$\s?\d/);
    for (const href of links(markup)) expect(href, href).not.toMatch(/^\/(invoices|pos|estimates|reports|register)/);
    // The phone shop's second button is a sale, so a technician gets its money-free fallback.
    expect(readable).toContain("Pickup queue");
    expect(readable).not.toContain("New sale");
  });

  it("stays money-free even if an overview ever arrived with money in it", () => {
    const leaked = buildTodayHome(overview({ ...TECH_OVERVIEW, showMoney: true, owed: overview().owed }), "TECH");
    expect(leaked.numbers.map((number) => number.key)).toEqual(["ready", "inProgress", "dueToday", "late"]);
    expect(JSON.stringify(leaked)).not.toMatch(/\$|cents|owed/i);
  });
});

describe("the second start button follows role and modules", () => {
  it("falls back when the shop switched the module off or the role may not see money", () => {
    const phoneShop = getShopTypePreset("phone_tablet");
    expect(secondaryActionFor(phoneShop, true, null)?.label).toBe("New sale");
    expect(secondaryActionFor(phoneShop, false, null)?.label).toBe("Pickup queue");
    expect(secondaryActionFor(phoneShop, true, { counter_pos: false })?.label).toBe("Pickup queue");

    const tvShop = getShopTypePreset("tv_electronics");
    // Appointments off, and the fallback is an estimate (money): a technician gets no second button.
    expect(secondaryActionFor(tvShop, false, { appointments: false })).toBeNull();
    expect(secondaryActionFor(tvShop, true, { appointments: false })?.label).toBe("New estimate");
  });
});
