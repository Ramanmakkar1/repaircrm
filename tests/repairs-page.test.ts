import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { callsTo, calls, fakeClient, handlers, resetDb } from "./helpers/db-mock";

/**
 * The Repairs page as a whole, against the recording db fake: the board it
 * opens on, the Easy and Full lists behind ?view=list, and that every query
 * still carries the session's shopId whatever the URL says.
 */

const state = vi.hoisted(() => ({ simple: true, needsReply: ["t_3"] as string[], role: "OWNER" }));

vi.mock("@/lib/db", () => ({ db: fakeClient }));
vi.mock("@/lib/auth", () => ({ requireUser: async () => ({ shopId: "shop_1", userId: "u_1", role: state.role, name: "Owner" }) }));
vi.mock("@/lib/location", () => ({ locationWhere: async () => ({}) }));
vi.mock("@/lib/prefs", () => ({ readUiPrefs: async () => ({ simple: state.simple }) }));
vi.mock("@/lib/saved-views-query", () => ({ listSavedViews: async () => [] }));
vi.mock("@/lib/needs-reply", () => ({ needsReplyTicketIds: async () => state.needsReply }));
vi.mock("@/lib/customers/phone-search", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/customers/phone-search")>()),
  customerMatchClauses: async () => [],
}));
vi.mock("@/app/(app)/tickets/actions", () => ({}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/tickets",
  useSearchParams: () => new URLSearchParams(),
  redirect: (href: string) => {
    throw new Error(`REDIRECT ${href}`);
  },
}));

const { default: TicketsPage } = await import("@/app/(app)/tickets/page");

const DAY = 86_400_000;
const ticket = (id: string, number: number, status: string, extra: Record<string, unknown> = {}) => ({
  id,
  number,
  subject: `Subject ${number}`,
  status,
  priority: "NORMAL",
  problemType: "Screen",
  dueDate: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  customer: { firstName: "Owen", lastName: `Number${number}`, businessName: null },
  assignedTo: null,
  asset: null,
  attachments: [],
  checklist: null,
  depositCents: 0,
  pickedUpAt: null,
  partOrders: [],
  ...extra,
});

beforeEach(() => {
  resetDb();
  state.simple = true;
  state.needsReply = ["t_3"];
  state.role = "OWNER";
  handlers["shop.findUnique"] = () => ({ settings: null });
  handlers["user.findMany"] = () => [{ id: "u_1", name: "Owner" }];
  // The list total, the Overdue tab and the Needs reply tab are three different counts.
  handlers["ticket.count"] = (args) => {
    const where = args.where as Record<string, unknown>;
    if (where.dueDate) return 7;
    if (where.id) return 4;
    return 2;
  };
  handlers["ticket.groupBy"] = () => [
    { status: "New", _count: { _all: 1 } },
    { status: "In Progress", _count: { _all: 1 } },
    { status: "Ready for Pickup", _count: { _all: 1 } },
    { status: "Resolved", _count: { _all: 2 } },
  ];
  handlers["ticket.findMany"] = (args) =>
    "distinct" in args
      ? [{ problemType: "Screen" }]
      : [
          ticket("t_1", 1001, "New", { dueDate: new Date(Date.now() - 2 * DAY), assignedTo: { name: "Marcus Webb" }, asset: { type: "Phone", make: "Apple", model: "iPhone 14" } }),
          ticket("t_3", 1003, "Ready for Pickup"),
        ];
});

const render = async (params: Record<string, string> = {}) =>
  renderToStaticMarkup((await TicketsPage({ searchParams: Promise.resolve(params) })) as React.ReactElement);

const ticketQueries = () => calls.filter((call) => call.path.startsWith("ticket."));

describe("Repairs list, Easy mode", () => {
  it("keeps the Board/List switch with New repair in its title row on a phone only (wider, it is in the top bar), the day-to-day tabs with counts, one big search, and a card per repair", async () => {
    const html = await render({ view: "list" });
    expect(html.match(/<a[^>]*href="\/tickets\/new"[^>]*>/g)).toHaveLength(1);
    expect(html.match(/<a[^>]*href="\/tickets\/new"[^>]*>/)?.[0]).toContain("sm:hidden");
    expect(html).toContain('aria-label="Show repairs as"');
    expect(html).toMatch(/aria-current="page"[^>]*>(?:<svg.*?<\/svg>)?List</);
    for (const label of ["Open jobs", "Ready for pickup", "Needs reply", "Overdue", "All", "In Progress", "Waiting for Parts", "Resolved"]) {
      expect(html).toContain(label);
    }
    expect(html).toContain('aria-label="Search repairs"');
    expect(html).toContain("#1001 · Owen Number1001");
    expect(html).toContain("Overdue 2d");
    expect(html).toContain('href="/tickets/t_1"');
    // No bulk selection and no coloured edge stripe in Easy mode.
    expect(html).not.toContain("Select ticket");
    expect(html).not.toMatch(/border-l-(?:2|status-)/);
  });

  it("counts open as everything but Resolved and points each tab at its own URL", async () => {
    const html = await render({ view: "list" });
    const count = (label: string) => html.match(new RegExp(`${label}<span[^>]*>(\\d+)</span>`))?.[1];
    // 1 New + 1 In Progress + 1 Ready + 2 Resolved: 5 in all, 3 of them open.
    expect(count("Open jobs")).toBe("3");
    expect(count("All")).toBe("5");
    expect(count("Ready for pickup")).toBe("1");
    expect(count("Needs reply")).toBe("4");
    expect(count("Overdue")).toBe("7");
    expect(count("Resolved")).toBe("2");
    // A status lens opens the list by itself; Overdue rides on "open", which
    // would open the board, so it says list out loud.
    expect(html).toContain('href="/tickets?status=Ready+for+Pickup"');
    expect(html).toContain('href="/tickets?status=needs-reply"');
    expect(html).toContain('href="/tickets?due=overdue&amp;view=list"');
    expect(html).toContain('href="/tickets?status=all"');
  });

  it("lights Overdue, and only Overdue, on ?due=overdue", async () => {
    const html = await render({ view: "list", due: "overdue" });
    // The Board/List switch marks List; of the view tabs, only Overdue is lit.
    const current = [...html.matchAll(/aria-current="page"[^>]*>(?:<svg.*?<\/svg>)?([^<]*)/g)].map((match) => match[1]);
    expect(current).toEqual(["List", "Overdue"]);
  });

  it("names the next step on an empty view", async () => {
    handlers["ticket.findMany"] = (args) => ("distinct" in args ? [] : []);
    handlers["ticket.count"] = () => 0;
    handlers["ticket.groupBy"] = () => [];
    const html = await render({ status: "needs-reply" });
    expect(html).toContain("Nobody is waiting on you");
    expect(html).toContain("Show open repairs");
  });

  it("sends a page number past the end to the last page that exists", async () => {
    handlers["ticket.findMany"] = (args) => ("distinct" in args ? [] : []);
    handlers["ticket.count"] = () => 3;
    await expect(render({ view: "list", page: "9", q: "owen" })).rejects.toThrow("REDIRECT /tickets?q=owen&view=list");
  });

  it.each(["board", "list"])("filters every ticket query by the session's shop, whatever the URL says (%s)", async (view) => {
    await render({ view, shopId: "shop_evil", q: "owen", tech: "u_9" });
    const queries = ticketQueries();
    expect(queries.map((query) => query.path)).toEqual(expect.arrayContaining(["ticket.findMany", "ticket.count", "ticket.groupBy"]));
    for (const query of queries) {
      expect((query.args.where as { shopId?: string }).shopId, query.path).toBe("shop_1");
    }
    expect(JSON.stringify(queries)).not.toContain("shop_evil");
  });

  it("measures the tab counts over the search and filters, but not over the view", async () => {
    await render({ status: "Ready for Pickup", q: "owen", tech: "u_9" });
    const where = callsTo("ticket.groupBy")[0].args.where as Record<string, unknown>;
    expect(where.assignedToId).toBe("u_9");
    expect(where).not.toHaveProperty("status");
    expect(where).not.toHaveProperty("id");
  });
});

describe("Repairs list, Full mode", () => {
  beforeEach(() => {
    state.simple = false;
  });

  it("keeps the dense board with its bulk selection and its own words", async () => {
    const html = await render({ view: "list" });
    expect(html).toContain('aria-label="Search tickets"');
    expect(html).toContain("Select ticket #1001");
    expect(html).toContain("Needs reply");
    expect(html).not.toContain("Overdue</a>");
  });

  it("carries the same counts on its tabs", async () => {
    const html = await render({ view: "list" });
    expect(callsTo("ticket.groupBy")).toHaveLength(1);
    const count = (label: string) => html.match(new RegExp(`${label}<span[^>]*>(\\d+)</span>`))?.[1];
    expect(count("Open jobs")).toBe("3");
    expect(count("All")).toBe("5");
    expect(count("Needs reply")).toBe("4");
    expect(count("Resolved")).toBe("2");
    expect(count("Waiting for Parts")).toBe("0");
  });

  it("drops the tab counts under a due filter, which overrides the tab's status", async () => {
    const html = await render({ view: "list", due: "overdue" });
    expect(html).toContain("Open jobs");
    expect(html).not.toMatch(/Open jobs<span[^>]*>\d+<\/span>/);
  });
});

// ---------------------------------------------------------------------------

const { RepairSheet } = await import("@/components/tickets/repair-sheet");

/** The first element of `type` in a rendered tree, walking children only. */
function findElement(node: unknown, type: unknown): React.ReactElement<Record<string, unknown>> | null {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findElement(child, type);
      if (found) return found;
    }
    return null;
  }
  const element = node as React.ReactElement<{ children?: unknown }>;
  if (element.type === type) return element as React.ReactElement<Record<string, unknown>>;
  return findElement(element.props?.children, type);
}

/** The repair the side panel loads (?open=t_1). */
const panelTicket = (extra: Record<string, unknown> = {}) => ({
  id: "t_1",
  number: 1001,
  subject: "Cracked screen, touch not working",
  status: "Ready for Pickup",
  dueDate: null,
  diagnosticNotes: null,
  pickedUpAt: null,
  isWarranty: false,
  customer: { id: "c_1", firstName: "Owen", lastName: "Fitzgerald", businessName: null, email: null, phone: null, mobile: "780-555-0142", smsOptIn: false, emailOptIn: false },
  asset: { type: "Phone", make: "Apple", model: "iPhone 14" },
  assignedTo: { name: "Marcus Webb" },
  invoices: [],
  charges: [{ id: "ch_1", description: "Screen replacement", quantity: 1, unitPriceCents: 18_900, taxable: true, invoiceId: null, product: null }],
  timeEntries: [],
  ...extra,
});

const MONEY = /\$\s?\d/;
const boardQuery = () => callsTo("ticket.findMany").filter((call) => !("distinct" in call.args));

describe("Repairs board (the default view)", () => {
  beforeEach(() => {
    handlers["ticket.findMany"] = (args) =>
      "distinct" in args
        ? [{ problemType: "Screen" }]
        : [
            ticket("t_4", 1004, "Diagnosing"),
            ticket("t_1", 1001, "New", { dueDate: new Date(Date.now() - 2 * DAY), assignedTo: { name: "Marcus Webb" }, asset: { type: "Phone", make: "Apple", model: "iPhone 14" } }),
            ticket("t_2", 1002, "Waiting for Parts"),
            ticket("t_5", 1005, "In Progress", { dueDate: new Date(Date.now() + 3 * DAY) }),
            ticket("t_3", 1003, "Ready for Pickup"),
            // A shop's own finished status: never on the board.
            ticket("t_6", 1006, "Closed"),
          ];
    handlers["ticket.findFirst"] = () => panelTicket();
    handlers["shop.findUnique"] = () => ({ settings: null, taxRateBps: 500, timezone: "UTC" });
    handlers["cannedResponse.findMany"] = () => [];
  });

  it("opens on four fixed columns, each counted once in its header, with no list tabs, and New repair in the title row on a phone only", async () => {
    const html = await render();
    const columns = [...html.matchAll(/<h2 id="board-[a-z-]+"[^>]*><span[^>]*><span aria-hidden="true"[^>]*><\/span><span[^>]*>([^<]+)<\/span><\/span><span[^>]*>(\d+)<\/span><\/h2>/g)].map((match) => [match[1], match[2]]);
    expect(columns).toEqual([
      ["Checked in", "2"],
      ["In progress", "1"],
      ["Waiting", "1"],
      ["Ready for pickup", "1"],
    ]);
    expect(html).not.toContain("Open jobs");
    expect(html).not.toContain("#1006");
    // From a tablet up New repair lives in the top bar; a phone has it beside the Board/List switch.
    expect(html.match(/<a[^>]*href="\/tickets\/new"[^>]*>/g)).toHaveLength(1);
    expect(html.match(/<a[^>]*href="\/tickets\/new"[^>]*>/)?.[0]).toContain("sm:hidden");
    expect(html).toContain('aria-label="Show repairs as"');
    expect(html).toMatch(/aria-current="page"[^>]*>(?:<svg.*?<\/svg>)?Board</);
    expect(html).toContain('aria-label="Search repairs"');
  });

  it("welcomes a brand-new shop with one big first step instead of four empty columns", async () => {
    handlers["ticket.findMany"] = (args) => ("distinct" in args ? [] : []);
    handlers["ticket.groupBy"] = () => [];
    handlers["ticket.count"] = () => 0;
    const html = await render();
    expect(html).toContain("No repairs yet");
    expect(html).toContain('href="/tickets/new">Check in your first repair</a>');
    expect(html).not.toContain("Nothing here");
    expect(html).not.toContain('aria-label="Repairs board"');
    // One primary: the welcome's button is the page's only way to /tickets/new (New repair is in the top bar).
    expect(html.match(/href="\/tickets\/new"/g)).toHaveLength(1);
    expect(html).not.toContain("New repair");
  });

  it("names a search that finds no open repair, with a way to clear it", async () => {
    handlers["ticket.findMany"] = (args) => ("distinct" in args ? [] : []);
    const html = await render({ q: "pixel" });
    expect(html).toContain("No open repairs match “pixel”");
    expect(html).toContain(">Clear search</a>");
    expect(html).not.toContain("Check in your first repair");
  });

  it("says the open work in one plain line", async () => {
    const html = await render();
    // groupBy: 1 New + 1 In Progress + 1 Ready + 2 Resolved; the late count is 7.
    expect(html).toContain("3 open · 1 ready · 7 late");
  });

  it("draws each card: device, problem, number and customer, the date red only once it is late, and the tech", async () => {
    const html = await render();
    expect(html).toContain("Apple iPhone 14");
    expect(html).toContain("Subject 1001");
    expect(html).toMatch(/#1001<\/span> · Owen Number1001/);
    expect(html).toMatch(/text-destructive">Overdue 2d</);
    expect(html).toMatch(/text-muted-foreground">Due [^<]+</);
    expect(html).toContain("Assigned to Marcus Webb");
    expect(html).toContain("Waiting for parts");
    // A status the app does not know sits in Checked in, under its own name.
    expect(html).toContain("Diagnosing");
  });

  it("puts the most urgent repair at the top of its column", async () => {
    const html = await render();
    expect(html.indexOf("#1001")).toBeLessThan(html.indexOf("#1004"));
  });

  it("gives Start to a new repair and Resume to a waiting one, and no button to the rest", async () => {
    const html = await render();
    expect(html).toContain('aria-label="Start repair #1001"');
    expect(html).toContain('aria-label="Resume repair #1002"');
    for (const number of [1003, 1004, 1005]) {
      expect(html).not.toMatch(new RegExp(`(Start|Resume) repair #${number}`));
    }
  });

  it("loads the open repairs in one light query: the page's filters, never Resolved, capped, nothing about money", async () => {
    await render({ q: "owen", tech: "u_9", problemType: "Screen", customerId: "c_1" });
    expect(boardQuery()).toHaveLength(1);
    const { where, take, select } = boardQuery()[0].args as { where: Record<string, unknown>; take: number; select: Record<string, unknown> };
    expect(where).toMatchObject({ shopId: "shop_1", assignedToId: "u_9", problemType: "Screen", customerId: "c_1", status: { not: "Resolved" } });
    expect(where.OR).toBeDefined();
    expect(take).toBe(301);
    for (const field of ["depositCents", "charges", "invoices", "deposits", "partOrders", "attachments"]) {
      expect(select, field).not.toHaveProperty(field);
    }
  });

  it("switches to the list with every filter kept, and back to the board without a status lens", async () => {
    const board = await render({ q: "owen" });
    expect(board).toContain('href="/tickets?q=owen&amp;view=list"');
    const list = await render({ status: "In Progress", q: "owen" });
    expect(list).toContain('href="/tickets?q=owen"');
    expect(list).toContain("data-record-list");
  });

  it("links each card to its panel on the same URL, and closing the panel comes back to it, filters and all", async () => {
    const element = await TicketsPage({ searchParams: Promise.resolve({ q: "owen", tech: "u_9", open: "t_1" }) });
    const html = renderToStaticMarkup(element as React.ReactElement);
    expect(html).toContain('href="/tickets?q=owen&amp;tech=u_9&amp;open=t_4"');
    expect(html).toMatch(/href="\/tickets\?q=owen&amp;tech=u_9&amp;open=t_1"[^>]*aria-current="true"|aria-current="true"[^>]*href="\/tickets\?q=owen&amp;tech=u_9&amp;open=t_1"/);
    const sheet = findElement(element, RepairSheet);
    expect(sheet?.props.closeHref).toBe("/tickets?q=owen&tech=u_9");
    expect(sheet?.props.title).toBe("Apple iPhone 14");
    expect(callsTo("ticket.findFirst")[0].args.where).toEqual({ id: "t_1", shopId: "shop_1" });
  });

  it("opens no panel for a repair from another shop", async () => {
    handlers["ticket.findFirst"] = () => null;
    const element = await TicketsPage({ searchParams: Promise.resolve({ open: "t_other" }) });
    expect(findElement(element, RepairSheet)).toBeNull();
  });

  it("shows the front desk the bill and the money step in the panel: the till, with this repair on the bill", async () => {
    const element = await TicketsPage({ searchParams: Promise.resolve({ open: "t_1" }) });
    const panel = renderToStaticMarkup(findElement(element, RepairSheet)?.props.children as React.ReactElement);
    expect(panel).toContain("Screen replacement");
    expect(panel).toContain("$189.00");
    // 5% tax on the taxable line.
    expect(panel).toContain("$198.45");
    // Ready for pickup with unbilled work: the money step is the till, not an invoice.
    expect(panel).toContain("Take payment at the till");
    expect(panel).toContain('href="/pos?ticket=t_1"');
    expect(panel).toContain('href="tel:7805550142"');
    expect(panel).toContain('href="sms:7805550142"');
    expect(panel).toContain('href="/tickets/t_1"');
  });

  it("gives a technician a board and a panel with no money in them, never loaded", async () => {
    state.role = "TECH";
    handlers["ticket.findFirst"] = () => panelTicket({ charges: [], invoices: [] });
    const element = await TicketsPage({ searchParams: Promise.resolve({ open: "t_1" }) });
    const html = renderToStaticMarkup(element as React.ReactElement);
    expect(html).not.toMatch(MONEY);
    const select = callsTo("ticket.findFirst")[0].args.select as Record<string, { take?: number }>;
    expect(select.charges.take).toBe(0);
    expect(select.invoices.take).toBe(0);
    const panel = renderToStaticMarkup(findElement(element, RepairSheet)?.props.children as React.ReactElement);
    expect(panel).not.toMatch(MONEY);
    expect(panel).not.toContain(">Bill<");
    expect(panel).not.toContain("Take payment");
    expect(panel).not.toContain("Make invoice");
    expect(panel).toContain("The front desk hands it over and takes the payment.");
  });
});
