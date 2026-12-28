import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as XLSX from "xlsx";

import { calls, callsTo, handlers, resetDb } from "./helpers/db-mock";
import { autoMap, missingFields, REPAIR_FIELDS, SAMPLE_CSV } from "@/components/import/fields";
import { clearRateLimit } from "@/lib/rate-limit";
import {
  dropPasscodeColumns,
  guessStatus,
  isPasscodeHeader,
  phoneKey,
  readImportDate,
  statusChoices,
  type RepairImportOptions,
} from "@/components/import/repairs";
import { parseCsv } from "@/lib/csv";

/**
 * Import repairs: bringing another system's repair history in.
 *
 * What must hold: old work never looks like new work (no message, alert,
 * event, stock move or money), the same file twice adds nothing, and nothing is
 * read from or written to another shop.
 */

vi.mock("@/lib/db", async () => ({ db: (await import("./helpers/db-mock")).fakeClient }));
const auth = vi.hoisted(() => ({ session: { shopId: "shop_1", userId: "user_1", role: "OWNER" } }));
vi.mock("@/lib/auth", () => ({ requireUser: vi.fn(async () => auth.session), getSession: vi.fn(async () => auth.session) }));
const store = vi.hoisted(() => ({ batch: null as unknown, deleted: 0, saved: null as unknown }));
vi.mock("@/lib/import-store", () => ({
  readImportBatch: vi.fn(async (shopId: string) => ((store.batch as { shopId: string } | null)?.shopId === shopId ? store.batch : null)),
  deleteImportBatch: vi.fn(async () => { store.deleted += 1; }),
  saveImportBatch: vi.fn(async (input: unknown) => { store.saved = input; return "b".repeat(32); }),
}));
vi.mock("@/lib/location", () => ({ newRecordLocationId: vi.fn(async () => "loc_1") }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const comms = vi.hoisted(() => ({ sendEmail: vi.fn(), sendSms: vi.fn() }));
vi.mock("@/lib/comms", () => comms);

const { previewRepairImportAction, commitRepairImportAction } = await import("@/app/(app)/tickets/import/actions");
const { POST } = await import("@/app/(app)/tickets/import/upload/route");
const { syncCampaignSends } = await import("@/app/(app)/marketing/engine");
const { runDueReviewRequestsForShop } = await import("@/lib/jobs/reviews");
const { runSlaChecksForShop } = await import("@/lib/jobs/sla");

type Row = Record<string, unknown>;
const ZONE = "America/Edmonton";
const NOW = new Date("2026-06-01T12:00:00Z");
let world: { customers: Row[]; assets: Row[]; tickets: Row[]; notes: Row[]; audits: Row[] };

function installWorld() {
  resetDb();
  world = { customers: [], assets: [], tickets: [], notes: [], audits: [] };
  const mine = (rows: Row[]) => (args: Row) => rows.filter((row) => row.shopId === (args.where as Row).shopId);
  handlers["shop.findUnique"] = () => ({ timezone: ZONE, settings: null, name: "Shop" });
  handlers["customer.findMany"] = (args) => mine(world.customers)(args);
  handlers["asset.findMany"] = (args) => mine(world.assets)(args);
  handlers["ticket.findMany"] = (args) => mine(world.tickets)(args);
  handlers["ticket.aggregate"] = (args) => ({ _max: { number: Math.max(0, ...mine(world.tickets)(args).map((row) => Number(row.number))) || null } });
  const add = (rows: () => Row[]) => (args: Row) => { rows().push(...(args.data as Row[])); return { count: (args.data as Row[]).length }; };
  handlers["customer.createMany"] = add(() => world.customers);
  handlers["asset.createMany"] = add(() => world.assets);
  handlers["ticket.createMany"] = (args) => {
    const ids = new Set(world.tickets.map((row) => row.id));
    if ((args.data as Row[]).some((row) => ids.has(row.id))) throw Object.assign(new Error("unique"), { code: "P2002" });
    return add(() => world.tickets)(args);
  };
  handlers["ticketComment.createMany"] = add(() => world.notes);
  handlers["auditLog.create"] = (args) => world.audits.push(args.data as Row);
}

function loadFile(csv: string, shopId = "shop_1") {
  const table = parseCsv(csv);
  store.batch = { id: "b", shopId, kind: "repairs", fileName: "old.csv", createdAt: 0, headers: table.headers, rows: table.rows, headerRow: 1 };
  return autoMap(table.headers, REPAIR_FIELDS);
}
const opts = (patch: Partial<RepairImportOptions> = {}): RepairImportOptions => ({ statuses: {}, dateOrder: "", ...patch });
async function preview(csv: string, options?: RepairImportOptions) {
  const result = await previewRepairImportAction("b", loadFile(csv), options);
  if (!result.ok) throw new Error(result.error);
  return result.preview;
}
async function save(csv: string, options?: RepairImportOptions) {
  const result = await commitRepairImportAction("b", loadFile(csv), "skip", options);
  if (!result.ok) throw new Error(result.error);
  return result.summary;
}
const writes = () => calls.filter((call) => /\.(create|update|delete|upsert)/.test(call.path)).map((call) => call.path);

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  installWorld();
  auth.session = { shopId: "shop_1", userId: "user_1", role: "OWNER" };
  store.deleted = 0;
  comms.sendEmail.mockReset();
  comms.sendSms.mockReset();
  clearRateLimit("import-upload:shop_1:user_1");
});

describe("matching the columns", () => {
  const matched = (headers: string[]) => {
    const mapping = autoMap(headers, REPAIR_FIELDS);
    return Object.fromEntries(Object.entries(mapping).filter(([, index]) => index >= 0).map(([key, index]) => [key, headers[index]]));
  };

  it("knows the usual header names", () => {
    expect(matched(["Ticket ID", "Customer", "Customer Phone", "Customer Email", "Device", "IMEI/Serial", "Issue", "Status", "Created Date", "Total"])).toEqual({
      oldNumber: "Ticket ID", customerName: "Customer", phone: "Customer Phone", email: "Customer Email", deviceModel: "Device",
      serial: "IMEI/Serial", problem: "Issue", status: "Status", createdDate: "Created Date", totalCharged: "Total",
    });
    expect(matched(["Number", "Customer Name", "Subject", "Status", "Created", "Resolved"])).toMatchObject({ oldNumber: "Number", problem: "Subject", createdDate: "Created", completedDate: "Resolved" });
    expect(matched(["Order #", "Client", "Client phone", "Brand", "Model", "Serial number", "Malfunction", "Created at", "Closed at"])).toMatchObject({ oldNumber: "Order #", customerName: "Client", problem: "Malfunction", completedDate: "Closed at" });
    expect(matched(["Job No", "Customer", "Mobile", "Brand", "Model", "Fault", "Job Status", "Date In", "Date Out"])).toMatchObject({ oldNumber: "Job No", phone: "Mobile", status: "Job Status", createdDate: "Date In", completedDate: "Date Out" });
  });

  it("never takes a phone or serial number for the ticket number, or a payment status for the status", () => {
    expect(matched(["Phone Number", "Serial Number", "Payment Status", "Subtotal"])).toEqual({ phone: "Phone Number", serial: "Serial Number" });
  });

  it("matches every column of its own example, which then checks clean", async () => {
    expect(Object.keys(matched(parseCsv(SAMPLE_CSV.repairs).headers))).toHaveLength(14);
    expect(await preview(SAMPLE_CSV.repairs)).toMatchObject({ valid: 2, invalid: 0 });
  });

  it("asks only for a customer and a problem or device", () => {
    expect(missingFields("repairs", () => false)).toEqual(["Customer name, phone or email", "Problem or device"]);
    expect(missingFields("repairs", (key) => key === "email" || key === "deviceModel")).toEqual([]);
  });
});

describe("old statuses", () => {
  const choices = statusChoices(["New", "In Progress", "Waiting for Parts", "Waiting on Customer", "Ready for Pickup", "Resolved"]);
  it.each([
    ["Completed", "Resolved"], ["Repaired & Collected", "Resolved"], ["Cancelled", "Resolved"], ["", "Resolved"],
    ["Ready for collection", "Ready for Pickup"], ["Repaired - awaiting pickup", "Ready for Pickup"],
    ["Awaiting parts", "Waiting for Parts"], ["Pending customer approval", "Waiting on Customer"],
    ["in progress", "In Progress"], ["Checked in", "New"], ["Not completed", ""], ["Special", ""],
  ])("%s -> %s", (old, wanted) => expect(guessStatus(old, choices)).toBe(wanted));

  it("shows the guess, takes the owner's correction, and holds a row back until its status is chosen", async () => {
    const csv = "Customer,Problem,Status\nAna Lopez,Screen,Completed\nBo Li,Battery,Special";
    const first = await preview(csv);
    expect(first.repairs!.statuses).toEqual([
      { key: "completed", label: "Completed", count: 1, to: "Resolved" },
      { key: "special", label: "Special", count: 1, to: "" },
    ]);
    expect(first).toMatchObject({ valid: 1, invalid: 1 });
    expect(first.repairs!.problems[0].message).toContain("Choose what the status “Special” means here");
    await save(csv, opts({ statuses: { special: "In Progress" } }));
    expect(world.tickets.map((ticket) => ticket.status)).toEqual(["Resolved", "In Progress"]);
  });

  it("ignores a status that is not this shop's", async () => {
    await save("Customer,Problem,Status\nAna,Screen,Completed", opts({ statuses: { completed: "Hacked" } }));
    expect(world.tickets[0].status).toBe("Resolved");
  });
});

describe("dates, on the shop's clock", () => {
  const read = (text: string, order: "" | "mdy" | "dmy" = "") => {
    const result = readImportDate(text, ZONE, order, NOW);
    return "at" in result ? result.at.toISOString() : result.error;
  };

  it("reads clear dates in the shop's time zone", () => {
    expect(read("2024-01-15")).toBe("2024-01-15T07:00:00.000Z");
    expect(read("2024-07-15 14:30")).toBe("2024-07-15T20:30:00.000Z");
    expect(read("15/07/2024 2:30 PM")).toBe("2024-07-15T20:30:00.000Z");
    expect(read("07/15/24")).toBe("2024-07-15T06:00:00.000Z");
    expect(read("Mon, Jul 15, 2024 9:00")).toBe("2024-07-15T15:00:00.000Z");
    expect(read("15 July 2024")).toBe("2024-07-15T06:00:00.000Z");
    expect(read("2024-07-15T14:30:00Z")).toBe("2024-07-15T14:30:00.000Z");
    expect(read("2024-07-15T14:30:00-0500")).toBe("2024-07-15T19:30:00.000Z");
  });

  it("refuses a date with two readings until the owner says which", () => {
    expect(read("03/04/2024")).toContain("could be two different days");
    expect(read("03/04/2024", "mdy")).toBe("2024-03-04T07:00:00.000Z");
    expect(read("03/04/2024", "dmy")).toBe("2024-04-03T06:00:00.000Z");
    expect(read("04/04/2024")).toBe("2024-04-04T06:00:00.000Z");
    expect(read("15/07/2024", "mdy")).toContain("doesn't fit month-first");
  });

  it.each(["2024-02-30", "yesterday", "45321", "2024-07-15 25:00", "2024-07-15 14:75", "31/31/2024"])("refuses %s", (text) => {
    expect(read(text)).toContain("isn't a date we can read");
  });

  it("refuses the future, the far past, and completed before created, row by row", async () => {
    expect(read("2027-01-01")).toContain("in the future");
    expect(read("1924-01-01")).toContain("Check the year");
    const csv = "Customer,Problem,Created Date,Completed Date\nAna,Screen,2024-05-02,2024-05-01\nBo,Screen,03/04/2024,\nCy,Screen,2024-05-02 15:00,2024-05-02";
    const result = await preview(csv);
    expect(result).toMatchObject({ valid: 1, invalid: 2 });
    expect(result.repairs).toMatchObject({ askDateOrder: true });
    expect(result.repairs!.problems.map((problem) => problem.row)).toEqual([2, 3]);
    expect(await save(csv, opts({ dateOrder: "mdy" }))).toMatchObject({ created: 2 });
  });

  it("reads a real Excel date and a long IMEI number exactly", async () => {
    const sheet = XLSX.utils.aoa_to_sheet([["Ticket ID", "Customer", "IMEI", "Problem", "Created Date"], [7, "Ana", 356789012345678, "Screen", 45355]]);
    sheet.E2.z = "m/d/yy";
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "Tickets");
    const form = new FormData();
    form.append("file", new File([new Uint8Array(XLSX.write(book, { type: "buffer", bookType: "xlsx" }))], "old.xlsx"));
    expect((await POST(new Request("http://localhost/x", { method: "POST", body: form }))).status).toBe(200);
    expect((store.saved as { rows: string[][] }).rows).toEqual([["7", "Ana", "356789012345678", "Screen", "2024-03-04"]]);
  });
});

describe("customers and devices", () => {
  const ana = { id: "ana", shopId: "shop_1", firstName: "Ana", lastName: "Lopez", phone: "(512) 555-0178", mobile: null, email: "ana@example.com", createdAt: NOW };

  it("matches by phone however it is written, then by email, and never changes them", async () => {
    world.customers.push({ ...ana });
    world.assets.push({ id: "phone_1", shopId: "shop_1", customerId: "ana", serial: "35-6789 012345678" });
    await save("Customer,Phone,Email,IMEI,Problem\nAnna L,+1 512 555 0178,new@example.com,356789012345678,Screen\nSomebody,,ANA@example.com,,Battery\nNew Person,512 555 9999,,,Port");
    expect(world.customers).toHaveLength(2);
    expect(world.customers[0]).toEqual(ana);
    expect(world.tickets.slice(0, 2).map((ticket) => ticket.customerId)).toEqual(["ana", "ana"]);
    expect(world.tickets[0].assetId).toBe("phone_1");
    expect(world.assets).toHaveLength(1);
    expect(writes().filter((path) => path.includes("update"))).toEqual([]);
  });

  it("adds a person once however many repairs they had, and dates them from the first", async () => {
    await save("Customer,Phone,Email,Problem,Created Date\nBo Li,5125550001,,Screen,2024-05-02\nBo Li,512-555-0001,bo@example.com,Battery,2023-05-02\nBo Li,,bo@example.com,Port,2024-06-02");
    expect(world.customers).toHaveLength(1);
    expect(world.customers[0]).toMatchObject({ firstName: "Bo", lastName: "Li", email: "bo@example.com", createdAt: new Date("2023-05-02T06:00:00.000Z") });
    // No consent is invented for anybody.
    expect(world.customers[0]).not.toHaveProperty("smsOptIn");
  });

  it("does not move a device to another customer just because the serial matches", async () => {
    world.customers.push({ ...ana });
    world.assets.push({ id: "phone_1", shopId: "shop_1", customerId: "ana", serial: "356789012345678" });
    await save("Customer,Phone,IMEI,Problem\nBo Li,5125550001,356789012345678,Screen");
    expect(world.tickets[0].assetId).not.toBe("phone_1");
    expect(world.assets[0]).toMatchObject({ customerId: "ana" });
  });

  it("does not take different area codes, or too few digits, for the same phone", () => {
    expect(phoneKey("512 555 0178")).not.toBe(phoneKey("412 555 0178"));
    expect(phoneKey("+44 7946 0958 12")).toBe(phoneKey("7946095812"));
    expect(phoneKey("5550178 ext 12")).toBe("5550178");
    expect(phoneKey("12")).toBe("");
  });
});

describe("the repairs it writes", () => {
  it("numbers them from the shop's own sequence, oldest first, and keeps the old number searchable", async () => {
    world.tickets.push({ id: "t", shopId: "shop_1", number: 1200, source: "staff", createdAt: NOW });
    await save("Ticket Number,Customer,Model,Problem,Created Date\n#77,Ana,iPhone 13,Cracked screen,2024-05-02\n12,Bo,Pixel 8,Battery,2023-01-02");
    const [newer, older] = [77, 12].map((old) => world.tickets.find((ticket) => String(ticket.subject).includes(`(old #${old})`))!);
    expect([older.number, newer.number]).toEqual([1201, 1202]);
    expect(newer).toMatchObject({ subject: "iPhone 13 — Cracked screen (old #77)", customFields: { "Old ticket number": "77" }, locationId: "loc_1" });
  });

  it("keeps the total charged as words in an internal note, never as money", async () => {
    await save("Customer,Problem,Total,Notes\nAna,Screen,$189.00,Fitted new screen");
    expect(world.notes.map((note) => [note.updateType, note.isPublic])).toEqual([["Imported", false], ["Old total", false]]);
    expect(world.notes[0].body).not.toContain("189");
    expect(world.notes[1].body).toContain("$189.00");
    expect(JSON.stringify(world.tickets)).not.toContain("189");
  });

  it("never lets a passcode in", async () => {
    for (const header of ["Passcode", "Device Password", "PIN", "Unlock Code", "Pattern Lock", "pwd"]) expect(isPasscodeHeader(header)).toBe(true);
    for (const header of ["Shipping", "Problem", "Repair pattern notes", "Serial"]) expect(isPasscodeHeader(header)).toBe(false);
    expect(dropPasscodeColumns({ headers: ["Customer", "Passcode"], rows: [["Ana", "4821"]] })).toEqual({ table: { headers: ["Customer"], rows: [["Ana"]] }, ignored: ["Passcode"] });

    const form = new FormData();
    form.append("file", new File(["Customer,Problem,Device Passcode\nAna,Screen,4821"], "old.csv"));
    const answer = await (await POST(new Request("http://localhost/x", { method: "POST", body: form }))).json();
    expect(answer.ignored).toEqual(["Device Passcode"]);
    expect(JSON.stringify([answer, store.saved])).not.toContain("4821");

    await save("Customer,Problem,Notes\nAna,Screen,Passcode: 4821 and call first");
    expect(JSON.stringify(world.notes)).not.toContain("4821");
    expect(JSON.stringify(world.notes)).toContain("call first");
  });
});

describe("bringing the same file in again", () => {
  const csv = "Ticket Number,Customer,Phone,Problem,Created Date\n1,Ana,5125550001,Screen,2024-05-02\n1,Ana,5125550001,Battery,2024-05-02\n,Bo,5125550002,Port,2024-05-02\n,Bo,5125550002,Port,2024-05-02";

  it("adds nothing the second time", async () => {
    expect(await save(csv)).toMatchObject({ created: 3, skipped: 1, errors: [], newCustomers: 2 });
    expect(await preview(csv)).toMatchObject({ valid: 0, duplicates: 4, invalid: 0 });
    expect(await save(csv)).toMatchObject({ created: 0, skipped: 4, newCustomers: 0 });
    expect([world.tickets.length, world.customers.length]).toEqual([3, 2]);
  });

  it("knows an old ticket whose wording changed since, but not the same number from another system", async () => {
    await save(csv);
    const again = "Ticket Number,Customer,Phone,Problem,Created Date\n1,Ana,5125550001,Screen and glass,2024-05-02\n1,Zed,5125550009,Port,2019-01-09";
    expect(await save(again)).toMatchObject({ created: 1, skipped: 1 });
  });

  it("plans again when another tab saved the file first, and adds nothing", async () => {
    await save(csv);
    const saved = world.tickets.slice();
    let raced = false;
    const read = handlers["ticket.findMany"];
    handlers["ticket.findMany"] = (args) => (raced ? read(args) : ((raced = true), []));
    expect(await save(csv)).toMatchObject({ created: 0 });
    expect(world.tickets).toEqual(saved);
  });

  it("saves nothing, says so, and keeps the upload when the database refuses", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    handlers["ticketComment.createMany"] = () => { throw new Error("down"); };
    const result = await commitRepairImportAction("b", loadFile(csv), "skip");
    expect(result).toMatchObject({ ok: false, error: expect.stringContaining("none of them were added") });
    expect(callsTo("$transaction")).toHaveLength(1);
    expect(store.deleted).toBe(0);
    expect(world.audits).toEqual([]);
  });
});

describe("no side effects", () => {
  // Finished three days ago: inside every window the jobs look at.
  const recent = "Customer,Email,Problem,Status,Created Date,Completed Date,Total\nAna,ana@example.com,Screen,Completed,2026-05-20,2026-05-29,99\nBo,bo@example.com,Battery,In progress,2026-05-28,,";

  it("writes customers, devices, repairs, notes and one audit row, and nothing else", async () => {
    await save(recent);
    expect([...new Set(writes())].sort()).toEqual(["auditLog.create", "customer.createMany", "ticket.createMany", "ticketComment.createMany"]);
    expect(callsTo("webhook.findFirst")).toEqual([]);
    expect(comms.sendEmail).not.toHaveBeenCalled();
    expect(world.audits).toMatchObject([{ action: "ticket.imported", shopId: "shop_1", userId: "user_1", summary: "Imported 2 repairs from “old.csv”" }]);
    for (const ticket of world.tickets) {
      for (const key of ["dueDate", "pickedUpAt", "lastInboundAt", "charges", "depositCents"]) expect(ticket).not.toHaveProperty(key);
    }
  });

  /** Just enough of Prisma's `where` to run the jobs' real filters over the rows the import wrote. */
  function matches(row: Row, where: Row): boolean {
    return Object.entries(where).every(([key, want]) => {
      const have = row[key] ?? null;
      if (key === "customer") return true; // reachable: the strictest case for these tests
      if (key === "tickets") {
        const none = (want as { none: Row }).none;
        return !world.tickets.some((ticket) => ticket.customerId === row.id && matches(ticket, none));
      }
      if (want === null || typeof want !== "object") return have === want;
      return Object.entries(want as Row).every(([op, value]) => {
        if (op === "not") return have !== value;
        if (op === "in") return (value as unknown[]).includes(have);
        if (op === "notIn") return !(value as unknown[]).includes(have);
        if (have === null) return false;
        const [a, b] = [Number(have), Number(value)];
        if (op === "gte") return a >= b;
        if (op === "lte") return a <= b;
        if (op === "lt") return a < b;
        throw new Error(`where operator ${op} is not modelled`);
      });
    });
  }

  function runJobsOverWorld() {
    handlers["ticket.findMany"] = (args) => world.tickets.filter((row) => matches(row, args.where as Row));
    handlers["customer.findMany"] = (args) => world.customers.filter((row) => matches(row, args.where as Row));
    handlers["campaign.findMany"] = () => [
      { id: "c1", trigger: "TICKET_RESOLVED", delayDays: 0 },
      { id: "c2", trigger: "CUSTOMER_CREATED", delayDays: 0 },
    ];
    handlers["campaignSend.findMany"] = () => [];
    handlers["communicationLog.findMany"] = () => [];
    handlers["$executeRaw"] = () => 1;
    vi.stubEnv("EMAIL_DRIVER", "smtp");
    handlers["campaignSend.createMany"] = (args) => ({ count: (args.data as Row[]).length });
    handlers["shop.findUnique"] = () => ({ name: "Shop", timezone: ZONE, settings: { messagingOnSince: { EMAIL: "2020-01-01T00:00:00Z", SMS: null }, reviews: { enabled: true, url: "https://example.com/review", delayHours: 0 } } });
  }

  it("campaigns, review requests and late alerts find nothing in it", async () => {
    await save(recent);
    runJobsOverWorld();
    expect(await syncCampaignSends("shop_1")).toEqual({ scheduled: 0, skipped: 0 });
    expect(await runDueReviewRequestsForShop("shop_1")).toEqual({ sent: 0, errors: [] });
    expect(await runSlaChecksForShop("shop_1")).toEqual({ breached: 0, notified: 0, errors: [] });
    expect(comms.sendEmail).not.toHaveBeenCalled();
    expect(comms.sendSms).not.toHaveBeenCalled();
  });

  it("the same campaign check does find an ordinary repair, and an imported open one once it is finished here", async () => {
    await save(recent);
    runJobsOverWorld();
    world.customers.push({ id: "walkin", shopId: "shop_1", createdAt: NOW });
    world.tickets.push({ id: "t9", shopId: "shop_1", customerId: "walkin", source: "staff", resolvedAt: NOW });
    expect(await syncCampaignSends("shop_1")).toEqual({ scheduled: 2, skipped: 0 });
    world.tickets.find((ticket) => ticket.source === "import_open")!.resolvedAt = NOW;
    expect(await syncCampaignSends("shop_1")).toEqual({ scheduled: 3, skipped: 0 });
  });

  it("the jobs that read a repair's dates still filter on the ones an import leaves empty", () => {
    const source = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    expect(source("lib/jobs/reviews.ts")).toContain("pickedUpAt: { not: null");
    expect(source("lib/jobs/sla.ts")).toContain("dueDate: { lt: now }");
    expect(source("lib/needs-reply.ts")).toContain(`t."lastInboundAt" IS NOT NULL`);
  });
});

describe("who may do it, and whose rows it touches", () => {
  it("is for the owner only, at every step", async () => {
    for (const role of ["FRONT_DESK", "TECH"]) {
      auth.session = { shopId: "shop_1", userId: "user_1", role };
      const mapping = loadFile("Customer,Problem\nAna,Screen");
      expect(await previewRepairImportAction("b", mapping)).toEqual({ ok: false, error: "Only the owner can import repairs." });
      expect(await commitRepairImportAction("b", mapping, "skip")).toEqual({ ok: false, error: "Only the owner can import repairs." });
      expect((await POST(new Request("http://localhost/x", { method: "POST" }))).status).toBe(403);
    }
    expect(calls).toEqual([]);
  });

  it("cannot open another shop's upload", async () => {
    const mapping = loadFile("Customer,Problem\nAna,Screen", "shop_2");
    expect(await commitRepairImportAction("b", mapping, "skip")).toMatchObject({ ok: false, error: expect.stringContaining("expired") });
    expect(calls).toEqual([]);
  });

  it("reads and writes this shop only, and gives another shop's same ticket its own id", async () => {
    world.customers.push({ id: "theirs", shopId: "shop_2", firstName: "Ana", lastName: "", phone: "5125550001", mobile: null, email: null });
    const csv = "Ticket Number,Customer,Phone,Problem\n1,Ana,5125550001,Screen";
    await save(csv);
    for (const call of calls) {
      if (/find(Many|First)|aggregate/.test(call.path)) expect((call.args.where as Row).shopId, call.path).toBe("shop_1");
      if (/createMany/.test(call.path)) for (const row of call.args.data as Row[]) expect(row.shopId, call.path).toBe("shop_1");
    }
    expect(world.tickets[0].customerId).not.toBe("theirs");
    auth.session = { shopId: "shop_2", userId: "user_2", role: "OWNER" };
    store.batch = { ...(store.batch as Row), shopId: "shop_2" };
    await commitRepairImportAction("b", autoMap(parseCsv(csv).headers, REPAIR_FIELDS), "skip");
    expect(world.tickets).toHaveLength(2);
    expect(world.tickets[1].id).not.toBe(world.tickets[0].id);
    expect(world.tickets[1].customerId).toBe("theirs");
  });
});
