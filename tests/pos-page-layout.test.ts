import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { callsTo, handlers, resetDb, whereOf } from "./helpers/db-mock";

/**
 * The /pos page, called as the async function it is and rendered to markup.
 *
 *  - /pos is one till in Easy and Full mode alike: the products (or the repairs
 *    ready for pickup) on the left, the bill with Pay on the right. No page
 *    header, no drawer strip and no "Everyday tools" row.
 *  - The drawer light lives in the app's top bar (the layout loads it), so the
 *    register draws no drawer of its own.
 *  - Every query is still scoped to the session's shop (the till, and the
 *    repairs waiting for pickup, to this branch too), whichever mode is on.
 */

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});

const session = { shopId: "shop_1", userId: "user_1", role: "OWNER", name: "Ada" };
vi.mock("@/lib/auth", () => ({
  requireUser: vi.fn(async () => session),
  requireRole: vi.fn(async () => session),
}));

const prefs = { simple: true, density: "comfortable", theme: "light", railCollapsed: false };
vi.mock("@/lib/prefs", () => ({ readUiPrefs: vi.fn(async () => prefs) }));
/** The branch on screen: one branch, or {} for the combined "All shops" view. */
const branch = vi.hoisted(() => ({ where: { locationId: "loc_1" } as { locationId?: string } }));
vi.mock("@/lib/location", () => ({
  newRecordLocationId: vi.fn(async () => "loc_1"),
  locationWhere: vi.fn(async () => branch.where),
}));
vi.mock("@/lib/payments", () => ({
  paymentsLive: () => false,
  readTerminalLocationId: () => null,
  stripeTestMode: () => true,
}));
vi.mock("@/lib/payments/square", () => ({
  squareConnectionStatus: vi.fn(async () => ({ connected: false })),
  listSquareDevices: vi.fn(async () => []),
}));
vi.mock("@/components/billing/queries", () => ({
  customerLabel: (customer: { firstName: string; lastName: string }) => `${customer.firstName} ${customer.lastName}`,
}));
vi.mock("@/app/(app)/pos/actions", () => ({
  checkoutAction: vi.fn(),
  posSquareTerminalCheckoutAction: vi.fn(),
  posTerminalIntentAction: vi.fn(),
}));
vi.mock("@/app/(app)/pos/drawers/actions", () => ({
  openDrawerAction: vi.fn(),
  closeDrawerAction: vi.fn(),
  getDrawerSummaryAction: vi.fn(),
}));
vi.mock("@/app/(app)/scan/actions", () => ({ resolveScanAction: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/pos",
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) =>
    createElement("a", { href, ...rest }, children),
}));
vi.mock("next/image", () => ({
  default: (props: { alt: string }) => createElement("img", { alt: props.alt }),
}));

const { default: PosPage } = await import("@/app/(app)/pos/page");

type PageProps = { searchParams: Promise<Record<string, string>> };
// Next always hands a page its searchParams, so the helper does too (an empty query by default).
const render = async (props: PageProps = { searchParams: Promise.resolve({}) }) =>
  renderToStaticMarkup(await (PosPage as (props: PageProps) => Promise<React.ReactElement>)(props));

function seed(drawer: unknown = null) {
  handlers["product.findMany"] = () => [
    {
      id: "p1",
      name: "Tempered Glass Protector",
      priceCents: 2499,
      taxable: true,
      stockQty: 12,
      sku: "ACC-TG",
      upc: null,
      category: "Screen guards",
      lowStockAt: 3,
      serialized: false,
      attachments: [],
      serials: [],
    },
  ];
  handlers["customer.findMany"] = () => [];
  handlers["ticket.findMany"] = () => [];
  handlers["shop.findUnique"] = () => ({ taxRateBps: 825, settings: {} });
  handlers["taxRate.findMany"] = () => [];
  handlers["cashDrawerSession.findFirst"] = () => drawer;
}

/** A repair waiting at the counter with nothing left to bill. */
const readyTicket = {
  id: "t9",
  number: 1042,
  subject: "iPhone 13 screen",
  updatedAt: new Date("2026-10-03T15:00:00Z"),
  customFields: null,
  customerId: "c9",
  customer: { firstName: "Sam", lastName: "Carter", businessName: null },
  charges: [],
  deposits: [],
};

/** One repair ready for pickup: the ready-list query returns it, the cards' detail query its (empty) money. */
function seedReady() {
  handlers["ticket.findMany"] = (args) => {
    const where = args.where as { status?: unknown; id?: unknown };
    if (where.status === "Ready for Pickup") return [readyTicket];
    if (where.id) return [{ id: "t9", customer: { phone: null, mobile: null }, comments: [], invoices: [], _count: { charges: 0 } }];
    return [];
  };
}

/** Every ticket.findMany `where`, in order. */
const ticketWheres = () => callsTo("ticket.findMany").map((call) => call.args.where as Record<string, unknown>);

const openSession = {
  id: "d1",
  openedAt: new Date("2026-10-03T16:14:00Z"),
  openingCents: 15000,
  openedBy: { name: "Ada Lovelace" },
};

beforeEach(() => {
  resetDb();
  prefs.simple = true;
  session.role = "OWNER";
  branch.where = { locationId: "loc_1" };
});

describe("/pos is one till in Easy and Full mode", () => {
  it("draws the till: tabs and products on the left, the bill with Pay on the right, and no page header or tools row", async () => {
    seed();
    const easy = await render();

    expect(easy).toContain("md:grid-cols-[minmax(0,1fr)_minmax(0,340px)]");
    expect(easy).toContain("lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]");
    expect(easy).toMatch(/<button[^>]*role="tab" aria-selected="true"[^>]*>(?:(?!<\/button>).)*Products<\/button>/);
    expect(easy).toMatch(/<button[^>]*role="tab" aria-selected="false"[^>]*>(?:(?!<\/button>).)*Ready for pickup<\/span><\/button>/);
    expect(easy).toContain("Use my phone as a scanner");
    expect(easy).toContain('aria-label="Current sale"');
    expect(easy).toMatch(/<span>Pay<\/span><span[^>]*>\$0\.00<\/span>/);
    // The clutter the till removed: the page title, the drawer strip, the tools row.
    // (a screen reader still gets one heading).
    expect(easy.match(/<h1[^>]*>/g)).toEqual(['<h1 class="sr-only">']);
    expect(easy).not.toContain("Open it with the float in the till before taking cash.");
    expect(easy).not.toContain('aria-label="Everyday tools"');
    expect(easy).not.toContain("Ask your shop assistant");

    // Full mode is the same till.
    resetDb();
    prefs.simple = false;
    seed();
    expect(await render()).toBe(easy);
  });

  it("draws no cash drawer, open or closed (drawers live in More, not on the till)", async () => {
    for (const drawer of [null, openSession]) {
      for (const simple of [true, false]) {
        resetDb();
        prefs.simple = simple;
        seed(drawer);
        const html = await render();
        const at = `simple=${simple}, drawer=${drawer ? "open" : "closed"}`;
        expect(html, at).not.toContain("Drawer open");
        expect(html, at).not.toContain("Drawer closed");
        expect(html, at).not.toContain("Since ");
        expect(html, at).not.toContain("Ada Lovelace");
      }
    }
  });

  it("shows the search, a shelf picker on All products, Custom item beside the tabs, the products and the bill's prompt on first paint", async () => {
    seed();
    const html = await render();

    expect(html).toContain('aria-label="Scan a barcode or search products"');
    expect(html).toMatch(/<select[^>]*><option value="all" selected="">All products<\/option>/);
    expect(html).toContain(">Screen guards</option>");
    const custom = html.indexOf("Custom item");
    expect(custom).toBeGreaterThan(-1);
    expect(custom).toBeLessThan(html.indexOf('aria-label="Add Tempered Glass Protector to sale"'));
    expect(html).toContain("Nothing on the bill yet");
    expect(html).toContain("Tap a product or scan a barcode.");
    // No "What are you selling?" boxes: the till opens on every product.
    expect(html).not.toContain("What are you selling?");
  });

  it("counts the repairs waiting for pickup on their tab", async () => {
    seed();
    seedReady();
    const html = await render();
    expect(html).toMatch(/Ready for pickup<\/span><span[^>]*>1<\/span><\/button>/);
  });

  it("opens with a repair (?ticket=) only when it is one of this shop's billable repairs", async () => {
    const selected = (html: string, tab: string) =>
      new RegExp(`<button[^>]*role="tab" aria-selected="true"[^>]*>(?:(?!</button>).)*${tab}(?:</span>)?</button>`).test(html);
    seed();
    const billable = {
      id: "t1",
      number: 1014,
      subject: "Galaxy Tab A8",
      customerId: "c1",
      customer: { firstName: "Tomas", lastName: "Rivera", businessName: null },
      charges: [{ id: "ch1", description: "Digitizer", quantity: 1, unitPriceCents: 11900, taxable: true }],
      deposits: [],
    };
    handlers["ticket.findMany"] = (args) => ((args.where as { status?: unknown }).status === "Ready for Pickup" ? [] : [billable]);
    // One of this shop's repairs: the till opens on the repairs side, ready to bill it.
    expect(selected(await render({ searchParams: Promise.resolve({ ticket: "t1" }) }), "Ready for pickup")).toBe(true);
    // An id that is not in the shop-scoped list is ignored: the till opens on Products, nothing on the bill.
    const html = await render({ searchParams: Promise.resolve({ ticket: "t_other_shop" }) });
    expect(selected(html, "Products")).toBe(true);
    expect(html).toContain("Nothing on the bill yet");
  });
});

describe("/pos queries", () => {
  it("stay scoped to this shop, and the till and the pickup list to this branch, in either mode", async () => {
    for (const simple of [true, false]) {
      resetDb();
      prefs.simple = simple;
      seed();
      await render();

      expect(whereOf("product.findMany")).toMatchObject({ shopId: "shop_1", active: true });
      expect(whereOf("customer.findMany")).toMatchObject({ shopId: "shop_1" });
      expect(whereOf("ticket.findMany")).toMatchObject({ shopId: "shop_1" });
      // The till no longer reads a cash drawer at all.
      expect(callsTo("cashDrawerSession.findFirst")).toHaveLength(0);
      expect(callsTo("taxRate.findMany")[0].args.where).toMatchObject({ shopId: "shop_1" });
      // The "Ready for pickup" tab: this shop, the branch on screen, not yet collected.
      const ready = ticketWheres().find((where) => where.status === "Ready for Pickup");
      expect(ready).toMatchObject({ shopId: "shop_1", locationId: "loc_1", status: "Ready for Pickup", pickedUpAt: null });
      // Every ticket query carries the shop.
      for (const where of ticketWheres()) expect(where).toMatchObject({ shopId: "shop_1" });
    }
  });

  it("the pickup list spans every branch only in the combined view, and stays in this shop", async () => {
    branch.where = {};
    seed();
    await render();
    const ready = ticketWheres().find((where) => where.status === "Ready for Pickup");
    expect(ready).toMatchObject({ shopId: "shop_1", pickedUpAt: null });
    expect(ready).not.toHaveProperty("locationId");
  });

  it("the pickup cards' money and contact query is scoped to this shop and the ready repairs' ids", async () => {
    seed();
    seedReady();
    await render();
    const details = ticketWheres().find((where) => where.id);
    expect(details).toMatchObject({ shopId: "shop_1", id: { in: ["t9"] } });
  });
});
