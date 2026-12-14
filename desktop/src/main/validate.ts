import type { DiagnosticPlatform, StaffCheck } from "../../../lib/diagnostics/types";
import type { NewTicketInput, UploadInput } from "../shared/ipc";
import { PRINT_KINDS, type PrintKind } from "../shared/settings";
import { validRecordId } from "./urls";

/**
 * Checks for everything that crosses from a screen into the main process.
 *
 * A screen is treated like a web client: whatever it sends is `unknown` until
 * one of these says otherwise. Each returns the cleaned value, or null when
 * the input is wrong, and the IPC handler refuses the call. Pure (no
 * Electron), so every rule is unit tested. The shop's server validates again
 * on its side; these stop junk before it reaches the USB tools or the network.
 */

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;

/** A trimmed string of at most `max` characters without control characters (newlines allowed when `multiline`). */
export function text(v: unknown, max: number, { multiline = false, allowEmpty = true } = {}): string | null {
  if (typeof v !== "string" || v.length > max * 4) return null;
  const s = v.trim();
  if (s.length > max || (!allowEmpty && !s) || CONTROL.test(s) || (!multiline && /[\r\n]/.test(s))) return null;
  return s;
}

/** Optional text: undefined/null/"" become null; anything invalid is `undefined` (refuse). */
function optionalText(v: unknown, max: number): string | null | undefined {
  if (v === undefined || v === null || v === "") return null;
  const s = text(v, max);
  return s === null ? undefined : s || null;
}

export function platform(v: unknown): DiagnosticPlatform | null {
  return v === "ios" || v === "android" ? v : null;
}

/** adb serials (incl. host:port for Wi-Fi debugging) and iPhone UDIDs. */
export function deviceId(v: unknown): string | null {
  return typeof v === "string" && /^[A-Za-z0-9._:-]{1,128}$/.test(v) ? v : null;
}

export function ticketId(v: unknown): string | null {
  return validRecordId(v) ? v : null;
}

export function printKind(v: unknown): PrintKind | null {
  return typeof v === "string" && (PRINT_KINDS as readonly string[]).includes(v) ? (v as PrintKind) : null;
}

export const NAV_ACTIONS = ["back", "forward", "reload", "stop", "home"] as const;
export type NavAction = (typeof NAV_ACTIONS)[number];
export function navAction(v: unknown): NavAction | null {
  return typeof v === "string" && (NAV_ACTIONS as readonly string[]).includes(v) ? (v as NavAction) : null;
}

export const OPEN_TARGETS = ["diagnostics", "settings", "pos", "new-repair", "counter"] as const;
export type OpenTarget = (typeof OPEN_TARGETS)[number];
export function openTarget(v: unknown): OpenTarget | null {
  return typeof v === "string" && (OPEN_TARGETS as readonly string[]).includes(v) ? (v as OpenTarget) : null;
}

/** A pairing code as typed: letters, digits, spaces and dashes, 4–16 characters. */
export function pairCode(v: unknown): string | null {
  return typeof v === "string" && /^[A-Za-z0-9 -]{4,16}$/.test(v) ? v : null;
}

/** Search boxes. */
export function query(v: unknown): string | null {
  if (v === undefined || v === null) return "";
  return text(v, 120);
}

export function newTicketInput(v: unknown): NewTicketInput | null {
  if (!isObject(v)) return null;
  const subject = text(v.subject, 200, { allowEmpty: false });
  if (!subject) return null;

  let customerId: string | null = null;
  if (v.customerId !== undefined && v.customerId !== null) {
    customerId = ticketId(v.customerId);
    if (!customerId) return null;
  }

  let customer: NewTicketInput["customer"] = null;
  if (v.customer !== undefined && v.customer !== null) {
    if (!isObject(v.customer)) return null;
    const firstName = text(v.customer.firstName, 80, { allowEmpty: false });
    const lastName = text(v.customer.lastName ?? "", 80);
    const phone = optionalText(v.customer.phone, 40);
    const email = optionalText(v.customer.email, 200);
    if (!firstName || lastName === null || phone === undefined || email === undefined) return null;
    customer = { firstName, lastName, phone, email };
  }
  if (!customerId && !customer) return null;

  let device: NewTicketInput["device"] = null;
  if (v.device !== undefined && v.device !== null) {
    if (!isObject(v.device)) return null;
    const make = optionalText(v.device.make, 60);
    const model = optionalText(v.device.model, 80);
    const serial = optionalText(v.device.serial, 64);
    if (make === undefined || model === undefined || serial === undefined) return null;
    device = { make, model, serial };
  }
  return { customerId, customer, subject, device };
}

const STAFF_RESULTS = new Set(["pass", "fail", "not_checked"]);
/** Upper bound on a report's JSON; a real one is a few KB. */
export const MAX_UPLOAD_BYTES = 256 * 1024;

export function uploadInput(v: unknown): UploadInput | null {
  if (!isObject(v)) return null;
  let size: number;
  try {
    size = JSON.stringify(v).length;
  } catch {
    return null;
  }
  if (size > MAX_UPLOAD_BYTES) return null;

  const ticket = v.ticketId === null || v.ticketId === undefined ? null : ticketId(v.ticketId);
  if (ticket === null && v.ticketId !== null && v.ticketId !== undefined) return null;
  const customer = v.customerId === null || v.customerId === undefined ? null : ticketId(v.customerId);
  if (customer === null && v.customerId !== null && v.customerId !== undefined) return null;

  const readings = v.readings;
  if (!isObject(readings) || !platform(readings.platform) || !isObject(readings.identity)) return null;

  if (!Array.isArray(v.staffChecks) || v.staffChecks.length > 40) return null;
  const staffChecks: StaffCheck[] = [];
  for (const c of v.staffChecks) {
    if (!isObject(c)) return null;
    const id = text(c.id, 60, { allowEmpty: false });
    const label = text(c.label, 120, { allowEmpty: false });
    const note = optionalText(c.note, 500);
    if (!id || !label || note === undefined || typeof c.result !== "string" || !STAFF_RESULTS.has(c.result)) return null;
    staffChecks.push({ id, label, result: c.result as StaffCheck["result"], note });
  }

  const notes = v.notes === null || v.notes === undefined ? null : text(v.notes, 2000, { multiline: true });
  if (notes === null && v.notes !== null && v.notes !== undefined) return null;

  return {
    ticketId: ticket,
    customerId: customer,
    readings: readings as unknown as UploadInput["readings"],
    staffChecks,
    notes: notes || null,
  };
}

/** The shop's web address, as typed on the Connect or Settings screen. */
export function serverUrl(v: unknown): string | null {
  if (typeof v !== "string" || v.length > 300) return null;
  try {
    const url = new URL(v.trim());
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (url.username || url.password) return null;
    if (url.protocol !== "https:" && !(local && url.protocol === "http:")) return null;
    return url.origin;
  } catch {
    return null;
  }
}
