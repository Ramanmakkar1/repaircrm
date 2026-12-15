import { formatInZone } from "@/lib/shop-time";
import { nameInitials } from "@/lib/initials";

/**
 * Presentation helpers shared by every customer view.
 *
 * Kept here (not in lib/) because the Customers module owns them; other modules
 * are welcome to import `fullName` / `customerLabel` for pickers and headers.
 */

export const EM_DASH = "—";

export type CustomerNameParts = {
  firstName: string;
  lastName: string;
  businessName?: string | null;
};

/** "Elena Marquez" */
export function fullName(c: CustomerNameParts): string {
  return [c.firstName, c.lastName].filter(Boolean).join(" ").trim();
}

/** Business name when the customer is a company, otherwise the person's name. */
export function customerLabel(c: CustomerNameParts): string {
  const business = c.businessName?.trim();
  return business || fullName(c);
}

/**
 * Up to two uppercase initials.
 *
 * Mirrors `getInitials` from components/ui/avatar.tsx, which lives in a
 * `"use client"` module and therefore cannot be *called* during a server
 * render — only rendered as a component. Server pages use this instead.
 */
export function initials(name: string): string {
  return nameInitials(name);
}

/**
 * "Oct 4, 2026", on the shop's calendar. `zone` is Shop.timezone: a server
 * render must pass it, or the date is read on the server's clock (UTC on the
 * live server). Without one the runtime's zone is used, as before.
 */
export function formatDate(value: Date | string | null | undefined, zone?: string | null): string {
  const d = toDate(value);
  return d ? formatInZone(d, "MMM d, yyyy", zone) : EM_DASH;
}

/** "Oct 4, 2026 · 7:30 PM", on the shop's clock (see `formatDate`). */
export function formatDateTime(value: Date | string | null | undefined, zone?: string | null): string {
  const d = toDate(value);
  return d ? formatInZone(d, "MMM d, yyyy · h:mm a", zone) : EM_DASH;
}

function toDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const d = typeof value === "string" ? new Date(value) : value;
  return Number.isNaN(d.getTime()) ? null : d;
}

export type AddressParts = {
  address1?: string | null;
  address2?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  country?: string | null;
};

/** Address as display lines; empty array when nothing was captured. */
export function addressLines(a: AddressParts): string[] {
  const cityLine = [a.city, [a.state, a.postalCode].filter(Boolean).join(" ")]
    .filter((part) => part && part.trim())
    .join(", ");

  return [
    a.address1,
    a.address2,
    cityLine,
    a.country && a.country !== "US" ? a.country : null,
  ]
    .map((line) => (line ?? "").trim())
    .filter(Boolean);
}

/** "iPhone 14 Pro" from make + model, falling back to the device type. */
export function assetLabel(a: {
  type: string;
  make?: string | null;
  model?: string | null;
}): string {
  const parts = [a.make, a.model].filter(Boolean).join(" ").trim();
  return parts || a.type;
}

/** Title-cases an enum value: PARTIAL -> "Partial", WAITING_ON -> "Waiting On". */
export function humanizeEnum(value: string): string {
  return value
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/**
 * Why a customer can't be deleted, or null when deletion is allowed.
 * Lives here rather than in actions.ts because a `"use server"` module may only
 * export async functions — and both the page and the action need this rule.
 */
export function deleteBlockedReason(counts: {
  tickets: number;
  invoices: number;
  estimates: number;
}): string | null {
  const parts: string[] = [];
  if (counts.tickets) parts.push(plural(counts.tickets, "repair"));
  if (counts.invoices) parts.push(plural(counts.invoices, "invoice"));
  // "quote": the word the Quotes list uses. Records cannot be moved to another
  // customer, so the old "delete or reassign those records first" was a dead end.
  if (counts.estimates) parts.push(plural(counts.estimates, "quote"));
  if (parts.length === 0) return null;
  return `This customer has ${listOut(parts)}, which stay on file, so they can't be deleted. You can still edit their details.`;
}

export function plural(n: number, noun: string): string {
  return `${n} ${noun}${n === 1 ? "" : "s"}`;
}

function listOut(parts: string[]): string {
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/** First `max` characters of a body, single-spaced, with an ellipsis. */
export function preview(body: string, max = 120): string {
  const flat = body.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}
