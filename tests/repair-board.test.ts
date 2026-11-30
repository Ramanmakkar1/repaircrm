import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { callsTo, calls, fakeClient, handlers, resetDb } from "./helpers/db-mock";

vi.mock("@/lib/db", () => ({ db: fakeClient }));

const {
  BOARD_COLUMNS,
  boardColumnOf,
  boardNextStep,
  boardStatusNote,
  boardSummary,
  groupBoard,
  sortBoardCards,
} = await import("@/components/tickets/repair-board-logic");
const { defaultRepairsView, parseRepairsView, ticketsHref, withOpen } = await import("@/components/tickets/tickets-href");
const { jobActionContext } = await import("@/components/tickets/job-action-context");
const { loadRepairPanel } = await import("@/components/tickets/repair-panel-data");
const { DEFAULT_TICKET_STATUSES } = await import("@/components/tickets/ticket-meta");

const STATUSES = [...DEFAULT_TICKET_STATUSES];
const DAY = 86_400_000;

describe("which column a repair sits in", () => {
  it("puts each built-in status in its stage", () => {
    expect(boardColumnOf("New")).toBe("checked-in");
    expect(boardColumnOf("In Progress")).toBe("in-progress");
    expect(boardColumnOf("Waiting for Parts")).toBe("waiting");
    expect(boardColumnOf("Waiting on Customer")).toBe("waiting");
    expect(boardColumnOf("Ready for Pickup")).toBe("ready");
  });

  it("puts a status the app does not know in Checked in", () => {
    expect(boardColumnOf("Diagnosing")).toBe("checked-in");
    expect(boardColumnOf("Quote sent")).toBe("checked-in");
    expect(boardColumnOf("")).toBe("checked-in");
  });

  it("never shows finished work, whatever the shop calls it", () => {
    for (const status of ["Resolved", "resolved", "Closed", "Picked up", "Done", "Completed"]) {
      expect(boardColumnOf(status), status).toBeNull();
    }
  });

  it("draws the four columns in a fixed order, empty ones included, finished work dropped", () => {
    const columns = groupBoard([
      { id: "a", status: "Ready for Pickup" },
      { id: "b", status: "Diagnosing" },
      { id: "c", status: "Resolved" },
      { id: "d", status: "New" },
      { id: "e", status: "Waiting on Customer" },
    ]);
    expect(columns.map((column) => column.label)).toEqual(BOARD_COLUMNS.map((column) => column.label));
    expect(columns.map((column) => column.cards.map((card) => card.id))).toEqual([["b", "d"], [], ["e"], ["a"]]);
  });
});

describe("the small line on a card", () => {
  it("says which kind of waiting it is", () => {
    expect(boardStatusNote("Waiting for Parts")).toBe("Waiting for parts");
    expect(boardStatusNote("Waiting on Customer")).toBe("Waiting on customer");
    expect(boardStatusNote("On hold")).toBe("On hold");
  });

  it("is quiet when the column already says it, and names a shop's own status", () => {
    expect(boardStatusNote("New")).toBeNull();
    expect(boardStatusNote("In Progress")).toBeNull();
    expect(boardStatusNote("Ready for Pickup")).toBeNull();
    expect(boardStatusNote("Diagnosing")).toBe("Diagnosing");
  });
});

describe("the one button on a card", () => {
  it("starts a new repair and resumes a waiting one, both to the shop's In Progress", () => {
    expect(boardNextStep("New", STATUSES)).toEqual({ kind: "start", label: "Start", target: "In Progress" });
    expect(boardNextStep("Waiting for Parts", STATUSES)).toEqual({ kind: "resume", label: "Resume", target: "In Progress" });
    expect(boardNextStep("Waiting on Customer", STATUSES)).toEqual({ kind: "resume", label: "Resume", target: "In Progress" });
  });

  it("leaves every other card to its panel", () => {
    for (const status of ["In Progress", "Ready for Pickup", "Diagnosing", "On hold", "Resolved"]) {
      expect(boardNextStep(status, STATUSES), status).toBeNull();
    }
  });

  it("moves to the shop's first working step when it has no In Progress", () => {
    const pipeline = ["New", "Diagnosing", "Ready for Pickup", "Resolved"];
    expect(boardNextStep("New", pipeline)?.target).toBe("Diagnosing");
  });
});

describe("the order inside a column", () => {
  const now = Date.now();
  const rows = [
    { id: "undated-old", status: "New", priority: "NORMAL", dueDate: null, createdAt: new Date(now - 5 * DAY) },
    { id: "late", status: "New", priority: "NORMAL", dueDate: new Date(now - DAY), createdAt: new Date(now - 3 * DAY) },
    { id: "soon", status: "New", priority: "NORMAL", dueDate: new Date(now + DAY), createdAt: new Date(now - DAY) },
    { id: "undated-urgent", status: "New", priority: "URGENT", dueDate: null, createdAt: new Date(now - 2 * DAY) },
  ];

  it("is most urgent first by default: late, then due soonest, then priority", () => {
    expect(sortBoardCards(rows, "urgent").map((row) => row.id)).toEqual(["late", "soon", "undated-urgent", "undated-old"]);
  });

  it("follows the list's own sort when one is chosen", () => {
    expect(sortBoardCards(rows, "created").map((row) => row.id)).toEqual(["soon", "undated-urgent", "late", "undated-old"]);
    expect(sortBoardCards(rows, "due").map((row) => row.id)).toEqual(["late", "soon", "undated-urgent", "undated-old"]);
  });
});

describe("the line under the title", () => {
  it("names late work only when there is some", () => {
    expect(boardSummary({ open: 11, ready: 2, late: 1 })).toBe("11 open · 2 ready · 1 late");
    expect(boardSummary({ open: 4, ready: 0, late: 0 })).toBe("4 open · 0 ready");
  });
});

describe("Repairs links", () => {
  const values = { q: "", status: "open", tech: "all", problemType: "all", sort: "urgent", due: "all", customerId: "" };

  it("opens the board by default and the list for a status lens", () => {
    expect(defaultRepairsView("open")).toBe("board");
    expect(defaultRepairsView("Ready for Pickup")).toBe("list");
    expect(parseRepairsView(undefined, "open")).toBe("board");
    expect(parseRepairsView("list", "open")).toBe("list");
    expect(parseRepairsView("nonsense", "needs-reply")).toBe("list");
  });

  it("writes the view only when it is not the default for the status", () => {
    expect(ticketsHref({ ...values, view: "board" })).toBe("/tickets");
    expect(ticketsHref({ ...values, view: "list" })).toBe("/tickets?view=list");
    expect(ticketsHref({ ...values, status: "Ready for Pickup", view: "list" })).toBe("/tickets?status=Ready+for+Pickup");
    expect(ticketsHref({ ...values, status: "all", view: "board" })).toBe("/tickets?status=all&view=board");
  });

  it("adds the panel to a board URL, and the URL without it is the board with its filters", () => {
    const board = ticketsHref({ ...values, q: "owen", tech: "u_9", view: "board" });
    expect(board).toBe("/tickets?q=owen&tech=u_9");
    expect(withOpen(board, "t_1")).toBe("/tickets?q=owen&tech=u_9&open=t_1");
    expect(withOpen("/tickets", "t_2")).toBe("/tickets?open=t_2");
    expect(withOpen("/tickets?open=t_1", "t_2")).toBe("/tickets?open=t_2");
    expect(ticketsHref({ ...values, q: "owen", view: "board" }, 1, { open: "t_1" })).toBe("/tickets?q=owen&open=t_1");
  });
});

// ---------------------------------------------------------------------------

const customer = { firstName: "Owen", lastName: "Fitzgerald", businessName: null, email: "owen@example.com", phone: null, mobile: "780-555-0142", smsOptIn: true, emailOptIn: true };
const owingInvoice = {
  id: "inv_1",
  number: 42,
  status: "SENT",
  taxRateBps: 0,
  lines: [{ quantity: 1, unitPriceCents: 12_000, taxable: false }],
  payments: [],
  refunds: [],
};

describe("the next step of a repair (shared by the repair page and the panel)", () => {
  const ticket = {
    id: "t_1",
    status: "Ready for Pickup",
    pickedUpAt: null,
    isWarranty: false,
    customer,
    invoices: [owingInvoice],
    charges: [],
    timeEntries: [],
  };

  it("takes the payment first when money is owed", () => {
    const job = jobActionContext({ ticket, settings: null, cannedResponses: [], showMoney: true, sending: { sms: true, email: true } });
    expect(job.actionPair).toEqual({ primary: "payment", secondary: "handover-anyway" });
    expect(job.invoice).toEqual({ id: "inv_1", number: 42, status: "SENT" });
    expect(job.provider.handoverWarning).toBe("They still owe $120.00.");
    expect(job.provider.reach).toEqual({ kind: "message", channel: "text", to: "780-555-0142" });
  });

  it("puts no invoice, balance or warning in a technician's props, even if one slipped into the row", () => {
    const job = jobActionContext({ ticket, settings: null, cannedResponses: [], showMoney: false, sending: { sms: true, email: true } });
    expect(job.invoice).toBeNull();
    expect(job.money).toBeNull();
    expect(job.primary.money).toBeNull();
    expect(job.provider.handoverWarning).toBeNull();
    expect(job.actionPair.primary).toBeNull();
    expect(JSON.stringify(job)).not.toMatch(/\$\s?\d/);
  });
});

describe("loading the side panel", () => {
  beforeEach(() => {
    resetDb();
    handlers["ticket.findFirst"] = () => ({
      id: "t_1",
      number: 1001,
      subject: "Cracked screen",
      status: "In Progress",
      dueDate: null,
      diagnosticNotes: "  ",
      pickedUpAt: null,
      isWarranty: false,
      customer: { id: "c_1", ...customer },
      asset: null,
      assignedTo: null,
      invoices: [],
      charges: [],
      timeEntries: [],
    });
    handlers["shop.findUnique"] = () => ({ settings: null, taxRateBps: 0, timezone: "UTC" });
    handlers["cannedResponse.findMany"] = () => [];
  });

  it("asks nothing of the database without an id", async () => {
    expect(await loadRepairPanel({ shopId: "shop_1", role: "OWNER", ticketId: "", now: Date.now() })).toBeNull();
    expect(calls).toHaveLength(0);
  });

  it("reads the repair through the session's shop", async () => {
    await loadRepairPanel({ shopId: "shop_1", role: "OWNER", ticketId: "t_1", now: Date.now() });
    expect(callsTo("ticket.findFirst")[0].args.where).toEqual({ id: "t_1", shopId: "shop_1" });
    expect(callsTo("shop.findUnique")[0].args.where).toEqual({ id: "shop_1" });
    expect(callsTo("cannedResponse.findMany")[0].args.where).toEqual({ shopId: "shop_1" });
  });

  it("never loads the bill for a technician", async () => {
    const panel = await loadRepairPanel({ shopId: "shop_1", role: "TECH", ticketId: "t_1", now: Date.now() });
    const select = callsTo("ticket.findFirst")[0].args.select as Record<string, { take?: number }>;
    expect(select.charges.take).toBe(0);
    expect(select.invoices.take).toBe(0);
    expect(panel?.bill).toBeNull();
  });

  it("loads the bill for the front desk, and falls back to the problem when no device is recorded", async () => {
    const panel = await loadRepairPanel({ shopId: "shop_1", role: "FRONT_DESK", ticketId: "t_1", now: Date.now() });
    const select = callsTo("ticket.findFirst")[0].args.select as Record<string, { take?: number }>;
    expect(select.charges.take).toBeUndefined();
    expect(panel?.bill).toEqual({ lines: [], taxCents: 0, totalCents: 0 });
    expect(panel?.title).toBe("Cracked screen");
    expect(panel?.subtitle).toBe("#1001 · Owen Fitzgerald");
    expect(panel?.notes).toBeNull();
  });

  it("opens nothing for a repair the shop does not have", async () => {
    handlers["ticket.findFirst"] = () => null;
    expect(await loadRepairPanel({ shopId: "shop_1", role: "OWNER", ticketId: "t_9", now: Date.now() })).toBeNull();
  });
});

describe("opening a shared ?open= repair link without a hydration mismatch", () => {
  it("keeps the NavigationProgress Suspense boundary inside the shell wrapper so Radix aria-hidden cannot stamp it before hydration", () => {
    const shell = readFileSync(new URL("../components/shell/app-shell.tsx", import.meta.url), "utf8");
    const navPos = shell.indexOf("<NavigationProgress");
    const assistantPos = shell.indexOf("<AssistantLauncher");
    expect(navPos).toBeGreaterThan(0);
    expect(assistantPos).toBeGreaterThan(navPos);
  });

  it("skips client automatic photo lookups for services so POS never fires background lookups for labour items", () => {
    const img = readFileSync(new URL("../components/inventory/product-image.tsx", import.meta.url), "utf8");
    expect(img).toContain('source.kind === "service"');
  });

  it("hides the secondary Make invoice item in the repair page More menu when counter POS is off", () => {
    const page = readFileSync(new URL("../app/(app)/tickets/[id]/page.tsx", import.meta.url), "utf8");
    expect(page).toContain('hideWhenPosOff={actionPair.primary === "till"}');
  });
});
