import { createHash, randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";

import { problemTypes, ticketStatuses } from "@/components/tickets/ticket-meta";
import { db } from "@/lib/db";
import { IMPORT_NOTE, IMPORT_TOTAL_NOTE, IMPORTED_FINISHED, IMPORTED_OPEN, IMPORTED_SOURCES, OLD_NUMBER_FIELD } from "@/lib/imported-repairs";
import type { ImportBatch } from "@/lib/import-store";
import { repairSubject, splitCustomerName } from "@/lib/intake";
import { nextNumber } from "@/lib/sequence";
import { dayKeyIn, safeTimeZone } from "@/lib/dashboard/zone";
import { RESOLVED_STATUS } from "@/components/tickets/ticket-meta";
import type { ImportPreview, ImportSummary, PreviewRow } from "./commit";
import type { Mapping } from "./fields";
import {
  guessStatus,
  phoneKey,
  problemTypeFor,
  readRepairRow,
  serialKey,
  statusChoices,
  statusKey,
  type DateOrder,
  type RepairImportOptions,
  type RepairRow,
} from "./repairs";

/**
 * Bringing in repair history from another system.
 *
 * Server-only but NOT "use server": app/(app)/tickets/import/actions.ts is the
 * endpoint and passes the session's shopId in (see commit.ts).
 *
 * ONE PLAN, USED TWICE. `planImport` decides everything in memory; the check
 * step describes the plan and the save step writes the same plan, so what was
 * shown is what is saved.
 *
 * ALL OR NOTHING. Rows with a problem are left out up front and listed. The
 * rest of the file is one transaction: either every one of them is saved or
 * none is.
 *
 * NO SIDE EFFECTS. This is history, not something that happened today:
 *   - rows are written straight to the four tables below. Nothing here emits
 *     an event, sends a message, or touches stock, charges, invoices, payments;
 *   - `dueDate`, `pickedUpAt` and `lastInboundAt` stay empty, which is what the
 *     late alerts, the review requests and "Needs reply" look for;
 *   - `source` marks the repair, and the campaign engine skips it;
 *   - the total charged is text in an internal note, never an amount.
 *
 * SAFE TO REPEAT. A repair's id is made from the shop and what identifies the
 * repair in the old system, so the same row always has the same id and the
 * database itself refuses a second copy, even from two tabs at once.
 */

const PREVIEW_ROWS = 20;
const PROBLEM_ROWS = 50;
/** More different statuses than this and the wrong column was picked. */
const MAX_STATUSES = 60;
const CHUNK = 500;
const MAX_ATTEMPTS = 4;

/** The part of the check step only this importer has. */
export type RepairPreview = {
  statuses: { key: string; label: string; count: number; to: string }[];
  statusChoices: string[];
  dateOrder: DateOrder;
  /** Some date could be read two ways, so the question has to be asked. */
  askDateOrder: boolean;
  /** Every row with a problem (the first 50), not only those among the sample rows. */
  problems: { row: number; message: string }[];
  newCustomers: number;
  /** Repairs with no created date: they are dated the day of the import. */
  undated: number;
};

type Shop = { timezone: string; settings: unknown };
type KnownCustomer = { id: string; name: string; phones: string[]; email: string };

/** Everything already in the shop that a row can match. Every read is scoped to it. */
async function loadShop(shopId: string) {
  const [shop, customers, assets, imported] = await Promise.all([
    db.shop.findUnique({ where: { id: shopId }, select: { timezone: true, settings: true } }),
    db.customer.findMany({
      where: { shopId },
      orderBy: { createdAt: "asc" },
      select: { id: true, firstName: true, lastName: true, phone: true, mobile: true, email: true },
    }),
    db.asset.findMany({ where: { shopId, serial: { not: null } }, select: { id: true, customerId: true, serial: true } }),
    db.ticket.findMany({
      where: { shopId, source: { in: IMPORTED_SOURCES } },
      select: { id: true, createdAt: true, customFields: true },
    }),
  ]);
  return { shop: shop as Shop | null, customers, assets, imported };
}

type Loaded = Awaited<ReturnType<typeof loadShop>>;

type PlannedRow = {
  row: number;
  read: RepairRow;
  duplicate: string | null;
  /** The name on file, when the repair goes to a customer already here. */
  existingCustomer: string | null;
  willSave: boolean;
};

export type ImportPlan = {
  rows: PlannedRow[];
  choices: string[];
  dateOrder: DateOrder;
  customers: Prisma.CustomerCreateManyInput[];
  assets: Prisma.AssetCreateManyInput[];
  /** Without their number, which is only known inside the transaction. */
  tickets: Omit<Prisma.TicketCreateManyInput, "number">[];
  notes: Prisma.TicketCommentCreateManyInput[];
};

/** Several problems in one row, as sentences. */
const oneMessage = (errors: string[]) => errors.map((error) => `${error.replace(/\.$/, "")}.`).join(" ");

const nameKey = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");

/** The same row always gets the same id, in this shop only. */
export function importedTicketId(shopId: string, read: RepairRow): string {
  const device = [read.type, read.brand, read.model, serialKey(read.serial)];
  // One old ticket can hold two devices or two jobs, exported as two rows with the same number.
  const identity = read.oldNumber
    ? ["number", read.oldNumber, ...device, read.problem]
    : ["row", phoneKey(read.phone) || read.email || read.name, ...device, read.problem, read.createdAt?.toISOString() ?? "", read.completedAt?.toISOString() ?? ""];
  const hash = createHash("sha256").update(JSON.stringify([shopId, ...identity.map(nameKey)])).digest("hex");
  return `imp${hash.slice(0, 29)}`;
}

function oldNumberOf(customFields: unknown): string {
  if (!customFields || typeof customFields !== "object" || Array.isArray(customFields)) return "";
  const value = (customFields as Record<string, unknown>)[OLD_NUMBER_FIELD];
  return typeof value === "string" ? nameKey(value) : "";
}

/** Only this shop's own statuses, whatever the browser sent. */
function cleanOptions(options: RepairImportOptions | undefined, choices: readonly string[]) {
  const statuses = new Map<string, string>();
  for (const [from, to] of Object.entries(options?.statuses ?? {})) {
    if (typeof to === "string" && (to === "" || choices.includes(to))) statuses.set(statusKey(from), to);
  }
  const dateOrder: DateOrder = options?.dateOrder === "mdy" || options?.dateOrder === "dmy" ? options.dateOrder : "";
  return { statuses, dateOrder };
}

export function planImport(input: {
  shopId: string;
  userId: string;
  locationId: string | null;
  batch: Pick<ImportBatch, "rows" | "headerRow">;
  mapping: Mapping;
  options?: RepairImportOptions;
  loaded: Loaded;
  now: Date;
}): ImportPlan {
  const { shopId, userId, locationId, batch, mapping, loaded, now } = input;
  const zone = safeTimeZone(loaded.shop?.timezone);
  const choices = statusChoices(ticketStatuses(loaded.shop?.settings));
  const types = problemTypes(loaded.shop?.settings);
  const { statuses, dateOrder } = cleanOptions(input.options, choices);

  // ---- customers already here, by phone then email
  const byPhone = new Map<string, KnownCustomer[]>();
  const byEmail = new Map<string, KnownCustomer>();
  const register = (customer: KnownCustomer) => {
    for (const phone of customer.phones) {
      const people = byPhone.get(phone) ?? [];
      if (!people.includes(customer)) byPhone.set(phone, [...people, customer]);
    }
    if (customer.email && !byEmail.has(customer.email)) byEmail.set(customer.email, customer);
  };
  for (const row of loaded.customers) {
    register({
      id: row.id,
      name: `${row.firstName} ${row.lastName}`.trim(),
      phones: [phoneKey(row.phone), phoneKey(row.mobile)].filter(Boolean),
      email: (row.email ?? "").trim().toLowerCase(),
    });
  }
  const existingIds = new Set(loaded.customers.map((row) => row.id));
  const byNameOnly = new Map<string, KnownCustomer>();

  // ---- devices already here
  const deviceIds = new Map<string, string>();
  for (const asset of loaded.assets) {
    const key = serialKey(asset.serial);
    if (key) deviceIds.set(`${asset.customerId}|${key}`, asset.id);
  }

  // ---- repairs brought in earlier
  const importedIds = new Set(loaded.imported.map((ticket) => ticket.id));
  const importedDays = new Map<string, Set<string>>();
  for (const ticket of loaded.imported) {
    const number = oldNumberOf(ticket.customFields);
    if (!number) continue;
    const days = importedDays.get(number) ?? new Set<string>();
    importedDays.set(number, days.add(dayKeyIn(ticket.createdAt.getTime(), zone)));
  }

  const plan: ImportPlan = { rows: [], choices, dateOrder, customers: [], assets: [], tickets: [], notes: [] };
  const newCustomers = new Map<string, Prisma.CustomerCreateManyInput>();
  const planned = new Set<string>();

  batch.rows.forEach((cells, index) => {
    const read = readRepairRow(cells, mapping, { statuses, choices, dateOrder, zone, now });
    const entry: PlannedRow = { row: index + (batch.headerRow ?? 1) + 1, read, duplicate: null, existingCustomer: null, willSave: false };
    plan.rows.push(entry);
    if (cells.every((cell) => !cell.trim())) read.errors = ["This row is blank"];
    if (read.errors.length > 0) return;

    const id = importedTicketId(shopId, read);
    // The same old number AND day is the same repair even if its wording was edited
    // since; the same number on another day came from a different system.
    const days = read.oldNumber ? importedDays.get(nameKey(read.oldNumber)) : undefined;
    if (importedIds.has(id) || (days && (!read.createdAt || days.has(dayKeyIn(read.createdAt.getTime(), zone))))) {
      entry.duplicate = read.oldNumber ? `old ticket ${read.oldNumber}, already brought in` : "a repair already brought in";
      return;
    }
    if (planned.has(id)) {
      entry.duplicate = "an earlier row in this file";
      return;
    }
    planned.add(id);
    entry.willSave = true;

    // ---- whose repair it is
    const phone = phoneKey(read.phone);
    const people = phone ? (byPhone.get(phone) ?? []) : [];
    // A family can share one number: the same name wins, else whoever was here first.
    let customer: KnownCustomer | undefined = people.find((person) => nameKey(person.name) === nameKey(read.name)) ?? people[0] ?? (read.email ? byEmail.get(read.email) : undefined);
    const nameOnly = !read.phone && !read.email;
    if (!customer && nameOnly) customer = byNameOnly.get(nameKey(read.name));
    if (!customer) {
      const names = splitCustomerName(read.name, read.phone || read.email);
      const added: KnownCustomer = { id: randomUUID(), name: `${names.firstName} ${names.lastName}`.trim(), phones: phone ? [phone] : [], email: read.email };
      customer = added;
      newCustomers.set(customer.id, {
        id: customer.id,
        shopId,
        ...names,
        phone: read.phone || null,
        email: read.email || null,
        createdAt: read.createdAt ?? now,
      });
      if (nameOnly) byNameOnly.set(nameKey(read.name), customer);
      register(customer);
    } else if (existingIds.has(customer.id)) {
      // Somebody already on file: matched, never changed.
      entry.existingCustomer = customer.name;
    } else {
      // Somebody this same file is adding: a later row may know more about them.
      const draft = newCustomers.get(customer.id)!;
      if (!draft.email && read.email) draft.email = customer.email = read.email;
      if (!draft.phone && read.phone) {
        draft.phone = read.phone;
        customer.phones = phone ? [phone] : [];
      }
      if (read.createdAt && read.createdAt < (draft.createdAt as Date)) draft.createdAt = read.createdAt;
      register(customer);
    }

    // ---- the device
    let assetId: string | null = null;
    if (read.type || read.brand || read.model || read.serial) {
      const serial = serialKey(read.serial);
      // Without a serial only the very same words, in this same file, are taken to be one device.
      const key = `${customer.id}|${serial || JSON.stringify([read.type, read.brand, read.model].map(nameKey))}`;
      assetId = deviceIds.get(key) ?? null;
      if (!assetId) {
        assetId = randomUUID();
        deviceIds.set(key, assetId);
        plan.assets.push({
          id: assetId,
          shopId,
          customerId: customer.id,
          type: read.type || "Device",
          make: read.brand || null,
          model: read.model || null,
          serial: read.serial || null,
        });
      }
    }

    // ---- the repair
    const finished = read.status === RESOLVED_STATUS;
    const createdAt = read.createdAt ?? read.completedAt ?? now;
    const resolvedAt = finished ? read.completedAt : null;
    const suffix = read.oldNumber ? ` (old #${read.oldNumber})` : "";
    plan.tickets.push({
      id,
      shopId,
      customerId: customer.id,
      assetId,
      locationId,
      subject: subjectFor(read).slice(0, 200 - suffix.length).trimEnd() + suffix,
      problemType: problemTypeFor(read.problem, types),
      status: read.status,
      source: finished ? IMPORTED_FINISHED : IMPORTED_OPEN,
      customFields: read.oldNumber ? { [OLD_NUMBER_FIELD]: read.oldNumber } : undefined,
      resolvedAt,
      createdAt,
      // Old work must not crowd "recently touched" lists; open work was touched just now.
      updatedAt: finished ? (resolvedAt ?? createdAt) : now,
    });
    const note = (updateType: string, body: string): Prisma.TicketCommentCreateManyInput => ({
      shopId, ticketId: id, authorId: userId, isPublic: false, channel: "NOTE", updateType, body, createdAt: now,
    });
    plan.notes.push(note(IMPORT_NOTE, historyNote(read)));
    if (read.total) plan.notes.push(note(IMPORT_TOTAL_NOTE, `Total charged in the old system: ${read.total}. For reference only; it is not in your takings or reports.`));
  });

  plan.customers = [...newCustomers.values()];
  return plan;
}

function subjectFor(read: RepairRow): string {
  const device = [read.brand, read.model].filter(Boolean).join(" ") || read.type || read.serial;
  if (!read.problem) return `${device} — Repair`;
  // RepairShopr-style subjects already name the device.
  const named = read.model && read.problem.toLowerCase().includes(read.model.toLowerCase());
  return named ? read.problem : repairSubject(device, read.problem);
}

function historyNote(read: RepairRow): string {
  return [
    "Brought in from your old system.",
    read.oldNumber && `Old ticket number: ${read.oldNumber}`,
    read.oldStatus && `Old status: ${read.oldStatus}`,
    read.problem.length > 100 && `Problem: ${read.problem}`,
    read.notes && `Notes: ${read.notes}`,
  ].filter(Boolean).join("\n");
}

// ---------------------------------------------------------------------------
// Check
// ---------------------------------------------------------------------------

export async function previewRepairImport(
  scope: { shopId: string; userId: string },
  batch: ImportBatch,
  mapping: Mapping,
  options?: RepairImportOptions,
): Promise<{ ok: true; preview: ImportPreview } | { ok: false; error: string }> {
  const loaded = await loadShop(scope.shopId);
  const plan = planImport({ ...scope, locationId: null, batch, mapping, options, loaded, now: new Date() });

  const statuses = new Map<string, RepairPreview["statuses"][number]>();
  const chosen = cleanOptions(options, plan.choices).statuses;
  for (const { read } of plan.rows) {
    const key = statusKey(read.oldStatus);
    const seen = statuses.get(key);
    if (seen) seen.count += 1;
    else statuses.set(key, { key, label: read.oldStatus, count: 1, to: chosen.get(key) ?? guessStatus(read.oldStatus, plan.choices) });
  }
  if (statuses.size > MAX_STATUSES) {
    return { ok: false, error: `The status column has ${statuses.size} different values, so it is probably the wrong column. Go back and change it.` };
  }

  const bad = plan.rows.filter((row) => row.read.errors.length > 0);
  const rows: PreviewRow[] = plan.rows.slice(0, PREVIEW_ROWS).map(({ row, read, duplicate, existingCustomer }) => ({
    row,
    values: {
      oldNumber: read.oldNumber,
      customerName: read.name || read.phone || read.email,
      problem: read.problem || [read.brand, read.model].filter(Boolean).join(" ") || read.type,
      status: read.status,
    },
    errors: read.errors,
    duplicate,
    note: existingCustomer ? `Goes to ${existingCustomer}, already a customer here` : null,
  }));

  return {
    ok: true,
    preview: {
      rows,
      total: plan.rows.length,
      valid: plan.tickets.length,
      invalid: bad.length,
      duplicates: plan.rows.filter((row) => row.duplicate).length,
      repairs: {
        statuses: [...statuses.values()],
        statusChoices: plan.choices,
        dateOrder: plan.dateOrder,
        askDateOrder: plan.dateOrder !== "" || plan.rows.some((row) => row.read.ambiguousDate),
        problems: bad.slice(0, PROBLEM_ROWS).map((row) => ({ row: row.row, message: oneMessage(row.read.errors) })),
        newCustomers: plan.customers.length,
        undated: plan.rows.filter((row) => row.willSave && !row.read.createdAt && !row.read.completedAt).length,
      },
    },
  };
}

// ---------------------------------------------------------------------------
// Save
// ---------------------------------------------------------------------------

export async function commitRepairImport(
  scope: { shopId: string; userId: string; locationId: string | null },
  batch: ImportBatch,
  mapping: Mapping,
  options?: RepairImportOptions,
): Promise<{ ok: true; summary: ImportSummary } | { ok: false; error: string }> {
  for (let attempt = 1; ; attempt++) {
    const loaded = await loadShop(scope.shopId);
    const plan = planImport({ ...scope, batch, mapping, options, loaded, now: new Date() });
    try {
      if (plan.tickets.length > 0) await write(scope.shopId, plan);
      return {
        ok: true,
        summary: {
          created: plan.tickets.length,
          updated: 0,
          skipped: plan.rows.length - plan.tickets.length,
          errors: plan.rows.filter((row) => row.read.errors.length > 0).map((row) => ({ row: row.row, message: oneMessage(row.read.errors) })),
          newCustomers: plan.customers.length,
        },
      };
    } catch (error) {
      const code = typeof error === "object" && error !== null ? (error as { code?: unknown }).code : undefined;
      // A repair checked in, or the same file saved in another tab, at the same moment took a
      // number or an id: nothing was saved, so look again and plan afresh.
      if (attempt < MAX_ATTEMPTS && (code === "P2002" || code === "P2003" || code === "P2034")) continue;
      console.warn(`[import] repairs not saved: ${error instanceof Error ? error.message.split("\n").at(-1)?.slice(0, 200) : "unknown error"}`);
      return { ok: false, error: "The repairs could not be saved, so none of them were added. Try again in a minute." };
    }
  }
}

async function write(shopId: string, plan: ImportPlan): Promise<void> {
  await db.$transaction(
    async (tx) => {
      const first = await nextNumber(shopId, "ticket", tx);
      // Oldest first, so the new numbers run in the order the work came in.
      const tickets = [...plan.tickets]
        .sort((a, b) => (a.createdAt as Date).getTime() - (b.createdAt as Date).getTime())
        .map((ticket, index) => ({ ...ticket, number: first + index }));
      for (const data of chunks(plan.customers)) await tx.customer.createMany({ data });
      for (const data of chunks(plan.assets)) await tx.asset.createMany({ data });
      for (const data of chunks(tickets)) await tx.ticket.createMany({ data });
      for (const data of chunks(plan.notes)) await tx.ticketComment.createMany({ data });
    },
    { maxWait: 10_000, timeout: 60_000 },
  );
}

function* chunks<T>(items: T[]): Generator<T[]> {
  for (let start = 0; start < items.length; start += CHUNK) yield items.slice(start, start + CHUNK);
}
