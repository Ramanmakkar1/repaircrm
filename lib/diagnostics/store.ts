import type { Prisma } from "@prisma/client";

import { db } from "@/lib/db";
import { emitCustomerEvent, emitTicketEvent } from "@/lib/events";
import { shopDefaultLocationId } from "@/lib/location";
import { withNextNumber } from "@/lib/sequence";
import { slaDueDate } from "@/lib/sla";
import { batteryHealthPct, evaluateReadings, summarize } from "./evaluate";
import type { DiagnosticUpload } from "./schema";
import type { CheckStatus, DiagnosticCheck, StaffCheck } from "./types";

/**
 * Database side of USB diagnostics. Every function takes the shopId from an
 * already-authenticated caller (a PC token or a web session) and threads it
 * into every where — see the tenancy rule in lib/db.ts.
 */

type Actor = { shopId: string; userId: string; deviceId?: string | null };

export type CreateDiagnosticResult =
  | { ok: true; id: string; ticketId: string | null; summary: ReturnType<typeof summarize> }
  | { ok: false; error: "ticket_not_found" | "customer_not_found" };

export async function createDiagnostic(
  actor: Actor,
  upload: DiagnosticUpload,
  now: Date = new Date(),
): Promise<CreateDiagnosticResult> {
  const { shopId } = actor;
  let ticketId: string | null = null;
  let customerId: string | null = null;

  if (upload.ticketId) {
    const ticket = await db.ticket.findFirst({
      where: { id: upload.ticketId, shopId },
      select: { id: true, customerId: true },
    });
    if (!ticket) return { ok: false, error: "ticket_not_found" };
    ticketId = ticket.id;
    customerId = ticket.customerId;
  } else if (upload.customerId) {
    const customer = await db.customer.findFirst({
      where: { id: upload.customerId, shopId },
      select: { id: true },
    });
    if (!customer) return { ok: false, error: "customer_not_found" };
    customerId = customer.id;
  }

  // The verdicts are the server's own, from the raw readings. Whatever
  // statuses a client might think it has are never accepted.
  const readings = upload.readings;
  const checks = evaluateReadings(readings, now);
  const staffChecks = upload.staffChecks;
  const summary = summarize(checks, staffChecks);
  const health = batteryHealthPct(readings);

  const row = await db.deviceDiagnostic.create({
    data: {
      shopId,
      ticketId,
      customerId,
      createdById: actor.userId,
      desktopDeviceId: actor.deviceId ?? null,
      platform: readings.platform,
      make: readings.identity.make,
      model: readings.identity.model,
      modelCode: readings.identity.modelCode,
      osVersion: readings.identity.osVersion,
      serial: readings.identity.serial,
      imei: readings.identity.imei,
      batteryHealthPct: health === null ? null : Math.min(health, 100),
      readings: readings as unknown as Prisma.InputJsonValue,
      checks: checks as unknown as Prisma.InputJsonValue,
      staffChecks: staffChecks as unknown as Prisma.InputJsonValue,
      passCount: summary.pass,
      warnCount: summary.warn,
      failCount: summary.fail,
      unknownCount: summary.unknown,
      notes: upload.notes ?? null,
      appVersion: upload.appVersion ?? null,
    },
    select: { id: true },
  });

  return { ok: true, id: row.id, ticketId, summary };
}

// ------------------------------------------------------------- reading ----

const CHECK_STATUSES = new Set<CheckStatus>(["pass", "warn", "fail", "unknown"]);

/** `checks` JSON -> typed checks, dropping anything malformed. */
export function readChecks(value: unknown): DiagnosticCheck[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (c): c is DiagnosticCheck =>
      Boolean(c) &&
      typeof c === "object" &&
      typeof (c as DiagnosticCheck).id === "string" &&
      typeof (c as DiagnosticCheck).label === "string" &&
      typeof (c as DiagnosticCheck).detail === "string" &&
      CHECK_STATUSES.has((c as DiagnosticCheck).status),
  );
}

export function readStaffChecks(value: unknown): StaffCheck[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (c): c is StaffCheck =>
      Boolean(c) &&
      typeof c === "object" &&
      typeof (c as StaffCheck).label === "string" &&
      ["pass", "fail", "not_checked"].includes((c as StaffCheck).result),
  );
}

/** The rows the ticket's Diagnostics panel lists, newest first. */
export function listTicketDiagnostics(shopId: string, ticketId: string) {
  return db.deviceDiagnostic.findMany({
    where: { shopId, ticketId },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: {
      id: true,
      platform: true,
      make: true,
      model: true,
      batteryHealthPct: true,
      passCount: true,
      warnCount: true,
      failCount: true,
      unknownCount: true,
      createdAt: true,
      createdBy: { select: { name: true } },
    },
  });
}

/** One full report for staff (print page). Null for another shop's id. */
export function loadDiagnostic(shopId: string, id: string) {
  return db.deviceDiagnostic.findFirst({
    where: { id, shopId },
    select: {
      id: true,
      platform: true,
      make: true,
      model: true,
      modelCode: true,
      osVersion: true,
      serial: true,
      imei: true,
      batteryHealthPct: true,
      readings: true,
      checks: true,
      staffChecks: true,
      passCount: true,
      warnCount: true,
      failCount: true,
      unknownCount: true,
      notes: true,
      createdAt: true,
      createdBy: { select: { name: true } },
      ticket: { select: { id: true, number: true } },
      customer: { select: { firstName: true, lastName: true, businessName: true, phone: true, mobile: true, email: true } },
    },
  });
}

/**
 * The customer's view: reports on one of THEIR tickets. The caller has
 * already scoped the ticket to the portal cookie's customer; the shop and
 * customer are filtered again here so this function is safe on its own.
 * Notes (staff-written) and raw readings are not selected.
 */
export function loadPortalDiagnostics(scope: { shopId: string; customerId: string }, ticketId: string) {
  return db.deviceDiagnostic.findMany({
    where: { shopId: scope.shopId, customerId: scope.customerId, ticketId },
    orderBy: { createdAt: "desc" },
    take: 10,
    select: {
      id: true,
      platform: true,
      make: true,
      model: true,
      osVersion: true,
      serial: true,
      imei: true,
      batteryHealthPct: true,
      checks: true,
      staffChecks: true,
      passCount: true,
      warnCount: true,
      failCount: true,
      unknownCount: true,
      createdAt: true,
    },
  });
}

// ----------------------------------------------- picking a ticket (PC) ---

export type TicketPick = {
  id: string;
  number: number;
  subject: string;
  status: string;
  customerName: string;
  device: string | null;
  updatedAt: string;
};

const PICK_SELECT = {
  id: true,
  number: true,
  subject: true,
  status: true,
  updatedAt: true,
  customer: { select: { firstName: true, lastName: true, businessName: true } },
  asset: { select: { make: true, model: true, type: true } },
} satisfies Prisma.TicketSelect;

function toPick(row: Prisma.TicketGetPayload<{ select: typeof PICK_SELECT }>): TicketPick {
  const person = `${row.customer.firstName} ${row.customer.lastName}`.trim();
  return {
    id: row.id,
    number: row.number,
    subject: row.subject,
    status: row.status,
    customerName: row.customer.businessName ? `${person} (${row.customer.businessName})`.trim() : person,
    device: row.asset ? [row.asset.make, row.asset.model].filter(Boolean).join(" ") || row.asset.type : null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * Ticket search for the PC app: "#1042" or "1042" finds that repair number;
 * anything else matches the customer's name, business, phone or email, or the
 * repair's title. Empty: the most recently touched repairs.
 */
export async function searchTickets(shopId: string, query: string): Promise<TicketPick[]> {
  const q = query.trim().slice(0, 80);
  const number = /^#?\s*(\d{1,9})$/.exec(q);
  const contains = { contains: q, mode: "insensitive" as const };
  const digits = q.replace(/\D/g, "");

  const where: Prisma.TicketWhereInput = !q
    ? { shopId }
    : number
      ? { shopId, OR: [{ number: Number(number[1]) }, { customer: { phone: { contains: digits } } }, { customer: { mobile: { contains: digits } } }] }
      : {
          shopId,
          OR: [
            { subject: contains },
            { customer: { firstName: contains } },
            { customer: { lastName: contains } },
            { customer: { businessName: contains } },
            { customer: { email: contains } },
            ...(digits.length >= 4
              ? [{ customer: { phone: { contains: digits } } }, { customer: { mobile: { contains: digits } } }]
              : []),
          ],
        };

  const rows = await db.ticket.findMany({
    where,
    orderBy: { updatedAt: "desc" },
    take: 15,
    select: PICK_SELECT,
  });
  return rows.map(toPick);
}

/**
 * One repair by id, for the PC app opening diagnostics straight from a repair
 * page (/tickets/[id]). Shop-scoped: another shop's id reads as not found.
 */
export async function ticketPickById(shopId: string, id: string): Promise<TicketPick | null> {
  const row = await db.ticket.findFirst({ where: { id, shopId }, select: PICK_SELECT });
  return row ? toPick(row) : null;
}

export type CustomerPick = { id: string; name: string; phone: string | null; email: string | null };

export async function searchCustomers(shopId: string, query: string): Promise<CustomerPick[]> {
  const q = query.trim().slice(0, 80);
  if (!q) return [];
  const contains = { contains: q, mode: "insensitive" as const };
  const digits = q.replace(/\D/g, "");
  const rows = await db.customer.findMany({
    where: {
      shopId,
      OR: [
        { firstName: contains },
        { lastName: contains },
        { businessName: contains },
        { email: contains },
        ...(digits.length >= 4 ? [{ phone: { contains: digits } }, { mobile: { contains: digits } }] : []),
      ],
    },
    orderBy: { updatedAt: "desc" },
    take: 10,
    select: { id: true, firstName: true, lastName: true, phone: true, mobile: true, email: true },
  });
  return rows.map((c) => ({
    id: c.id,
    name: `${c.firstName} ${c.lastName}`.trim(),
    phone: c.mobile ?? c.phone,
    email: c.email,
  }));
}

export type NewTicketInput = {
  customerId?: string | null;
  customer?: { firstName: string; lastName: string; phone?: string | null; email?: string | null } | null;
  subject: string;
  device?: { make?: string | null; model?: string | null; serial?: string | null } | null;
};

/**
 * A new repair started from the PC app: an existing customer or a new one,
 * the phone recorded as their device, the next repair number. Same shape of
 * write as POST /api/v1/tickets, but as the signed-in person (source "staff").
 */
export async function createTicketFromDesktop(
  actor: Actor,
  input: NewTicketInput,
): Promise<{ ok: true; ticket: TicketPick } | { ok: false; error: "customer_not_found" | "customer_required" }> {
  const { shopId } = actor;
  let customerId: string;
  let createdCustomer = false;

  if (input.customerId) {
    const found = await db.customer.findFirst({ where: { id: input.customerId, shopId }, select: { id: true } });
    if (!found) return { ok: false, error: "customer_not_found" };
    customerId = found.id;
  } else if (input.customer) {
    const created = await db.customer.create({
      data: {
        shopId,
        firstName: input.customer.firstName,
        lastName: input.customer.lastName,
        phone: input.customer.phone || null,
        email: input.customer.email || null,
      },
      select: { id: true },
    });
    customerId = created.id;
    createdCustomer = true;
  } else {
    return { ok: false, error: "customer_required" };
  }

  let assetId: string | null = null;
  if (input.device && (input.device.make || input.device.model)) {
    const asset = await db.asset.create({
      data: {
        shopId,
        customerId,
        type: "Phone",
        make: input.device.make || null,
        model: input.device.model || null,
        serial: input.device.serial || null,
      },
      select: { id: true },
    });
    assetId = asset.id;
  }

  const [shop, locationId] = await Promise.all([
    db.shop.findUnique({ where: { id: shopId }, select: { settings: true } }),
    shopDefaultLocationId(shopId),
  ]);

  const ticket = await withNextNumber(shopId, "ticket", (number) =>
    db.ticket.create({
      data: {
        shopId,
        customerId,
        assetId,
        number,
        locationId,
        subject: input.subject,
        problemType: "Diagnostics",
        priority: "NORMAL",
        status: "New",
        dueDate: slaDueDate(shop?.settings, "NORMAL"),
        source: "staff",
      },
      select: PICK_SELECT,
    }),
  );

  if (createdCustomer) await emitCustomerEvent(shopId, "customer.created", customerId);
  await emitTicketEvent(shopId, "ticket.created", ticket.id);
  return { ok: true, ticket: toPick(ticket) };
}

// ---------------------------------------------------------------------------
// Reports on no repair and no customer (QA 9.10, owner decision 2026-12-14)
// ---------------------------------------------------------------------------

/**
 * Reports the PC app saved without a repair or a customer: Diagnose pressed
 * before anyone picked the job. Listed on Settings > PC app with "Attach to a
 * repair" and "Delete", so none are lost and none linger.
 */
export function listUnlinkedDiagnostics(shopId: string) {
  return db.deviceDiagnostic.findMany({
    where: { shopId, ticketId: null, customerId: null },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      platform: true,
      make: true,
      model: true,
      serial: true,
      imei: true,
      passCount: true,
      warnCount: true,
      failCount: true,
      createdAt: true,
      createdById: true,
      createdBy: { select: { name: true } },
    },
  });
}

/** Repairs to offer when attaching: the most recent ones, newest first. */
export function recentTicketsForAttach(shopId: string) {
  return db.ticket.findMany({
    where: { shopId },
    orderBy: { createdAt: "desc" },
    take: 30,
    select: { number: true, subject: true, customer: { select: { firstName: true, lastName: true, businessName: true } } },
  });
}

export type DiagnosticFixResult = { ok: true; message: string } | { ok: false; error: string };

/**
 * Puts an unlinked report on a repair (by its number), and on that repair's
 * customer. Only a report that is still unlinked moves, so a second tap or a
 * stale screen cannot move a report someone already filed.
 */
export async function attachDiagnostic(shopId: string, id: string, ticketNumber: number): Promise<DiagnosticFixResult> {
  if (!Number.isInteger(ticketNumber) || ticketNumber <= 0) return { ok: false, error: "Type the repair number, like 1017." };
  const ticket = await db.ticket.findFirst({ where: { shopId, number: ticketNumber }, select: { id: true, number: true, customerId: true } });
  if (!ticket) return { ok: false, error: `There is no repair #${ticketNumber}.` };
  const moved = await db.deviceDiagnostic.updateMany({
    where: { id, shopId, ticketId: null, customerId: null },
    data: { ticketId: ticket.id, customerId: ticket.customerId },
  });
  if (moved.count === 0) return { ok: false, error: "That report is already on a repair, or it was deleted." };
  return { ok: true, message: `Report attached to repair #${ticket.number}.` };
}

/** Deletes an unlinked report. The owner may delete any; others only their own. */
export async function deleteUnlinkedDiagnostic(session: { shopId: string; userId: string; role: string }, id: string): Promise<DiagnosticFixResult> {
  const removed = await db.deviceDiagnostic.deleteMany({
    where: {
      id,
      shopId: session.shopId,
      ticketId: null,
      customerId: null,
      ...(session.role === "OWNER" ? {} : { createdById: session.userId }),
    },
  });
  if (removed.count === 0) return { ok: false, error: "That report was not found, or it is not yours to delete." };
  return { ok: true, message: "Report deleted." };
}
