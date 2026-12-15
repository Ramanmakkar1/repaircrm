import type { Prisma } from "@prisma/client";

import { db } from "@/lib/db";
import { customerMatchClauses } from "@/lib/customers/phone-search";
import { duplicateCheck, findDuplicateCustomers } from "@/lib/customers/duplicates";

/**
 * MERGING TWO CUSTOMER RECORDS (owner decision, 2026-12-14).
 *
 * The same person was added twice ("Elena Marquez" and "Elena M."). The
 * owner or front desk picks the duplicate from the record they keep, sees
 * what will move, and confirms. Then, in ONE transaction:
 *
 *   · every repair, invoice, quote, appointment, enquiry, diagnostic report,
 *     device, contact, file, message, deposit, recurring invoice, campaign
 *     send and store-credit entry moves to the kept customer;
 *   · the duplicate's notes are added under the kept notes, its store credit
 *     is added to the kept balance, and any contact detail the kept record is
 *     missing (email, phone, address) is filled in from the duplicate;
 *   · the duplicate's portal links are dropped (one-time sign-in links);
 *   · the duplicate is deleted, and one audit row says what happened.
 *
 * Nothing is half-done: if any step fails the whole merge rolls back.
 * Not moved: a saved card (it belongs to a Stripe customer, so it stays
 * with the record it was saved on, and goes with it).
 */

/** What moves, by name, in the order the preview lists it. */
export const MERGE_PARTS = [
  ["tickets", "repair", "repairs"],
  ["invoices", "invoice", "invoices"],
  ["estimates", "quote", "quotes"],
  ["appointments", "appointment", "appointments"],
  ["leads", "enquiry", "enquiries"],
  ["deviceDiagnostics", "diagnostic report", "diagnostic reports"],
  ["assets", "device", "devices"],
  ["contacts", "contact", "contacts"],
  ["attachments", "file", "files"],
  ["communicationLogs", "message", "messages"],
  ["deposits", "deposit", "deposits"],
  ["recurringInvoices", "recurring invoice", "recurring invoices"],
  ["creditAdjustments", "store credit entry", "store credit entries"],
] as const;

export type MergePart = (typeof MERGE_PARTS)[number][0];

const FILLABLE = ["email", "phone", "mobile", "businessName", "address1", "address2", "city", "state", "postalCode"] as const;
type Fillable = (typeof FILLABLE)[number];

export type MergeRecord = {
  id: string;
  firstName: string;
  lastName: string;
  businessName: string | null;
  email: string | null;
  phone: string | null;
  mobile: string | null;
  address1: string | null;
  address2: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  notes: string | null;
  creditBalanceCents: number;
  createdAt: Date;
  _count: Record<MergePart, number>;
};

export type MergePreview = {
  keep: MergeRecord;
  duplicate: MergeRecord;
  /** "3 repairs", "1 invoice": only the parts that have something. */
  moves: { part: MergePart; count: number; label: string }[];
  /** Contact details the kept record gains, e.g. ["email"]. */
  fills: Fillable[];
  notes: boolean;
  creditCents: number;
};

const recordSelect = {
  id: true,
  firstName: true,
  lastName: true,
  businessName: true,
  email: true,
  phone: true,
  mobile: true,
  address1: true,
  address2: true,
  city: true,
  state: true,
  postalCode: true,
  notes: true,
  creditBalanceCents: true,
  createdAt: true,
  _count: { select: Object.fromEntries(MERGE_PARTS.map(([part]) => [part, true])) as Record<MergePart, true> },
} satisfies Prisma.CustomerSelect;

const blank = (value: string | null | undefined) => !value || value.trim() === "";

/** Pure: what a merge of these two records does. */
export function planMerge(keep: MergeRecord, duplicate: MergeRecord): MergePreview {
  const moves = MERGE_PARTS.flatMap(([part, one, many]) => {
    const count = duplicate._count[part] ?? 0;
    return count > 0 ? [{ part, count, label: `${count} ${count === 1 ? one : many}` }] : [];
  });
  const fills = FILLABLE.filter((field) => blank(keep[field]) && !blank(duplicate[field]));
  return { keep, duplicate, moves, fills, notes: !blank(duplicate.notes), creditCents: Math.max(0, duplicate.creditBalanceCents) };
}

/** The kept record's notes after the merge: its own, then the duplicate's under a heading. */
export function mergedNotes(keep: string | null, duplicate: string | null, duplicateName: string): string | null {
  if (blank(duplicate)) return keep;
  const added = `From ${duplicateName} (merged):\n${duplicate!.trim()}`;
  return blank(keep) ? added : `${keep!.trimEnd()}\n\n${added}`;
}

export async function loadMergePreview(shopId: string, keepId: string, duplicateId: string): Promise<MergePreview | null> {
  if (!keepId || !duplicateId || keepId === duplicateId) return null;
  const [keep, duplicate] = await Promise.all([
    db.customer.findFirst({ where: { id: keepId, shopId }, select: recordSelect }),
    db.customer.findFirst({ where: { id: duplicateId, shopId }, select: recordSelect }),
  ]);
  if (!keep || !duplicate) return null;
  return planMerge(keep as MergeRecord, duplicate as MergeRecord);
}

/**
 * Who might be the same person: a search when one is typed, otherwise the
 * customers sharing this one's surname, email or phone.
 */
export async function mergeCandidates(shopId: string, keep: { id: string; lastName: string; email: string | null; phone: string | null; mobile: string | null }, query: string) {
  const q = query.trim();
  // The same number however it was typed ("(512) 555-0100", "5125550100").
  const samePhone = q ? [] : (await findDuplicateCustomers(shopId, duplicateCheck(keep.phone, keep.mobile))).map((row) => row.id);
  const or: Prisma.CustomerWhereInput[] = q
    ? await customerMatchClauses(shopId, q)
    : [
        ...(keep.lastName.trim() ? [{ lastName: { equals: keep.lastName.trim(), mode: "insensitive" as const } }] : []),
        ...(keep.email?.trim() ? [{ email: { equals: keep.email.trim(), mode: "insensitive" as const } }] : []),
        ...(samePhone.length > 0 ? [{ id: { in: samePhone } }] : []),
      ];
  if (or.length === 0) return [];
  return db.customer.findMany({
    where: { shopId, id: { not: keep.id }, OR: or },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    take: 20,
    select: { id: true, firstName: true, lastName: true, businessName: true, email: true, phone: true, mobile: true, createdAt: true, _count: { select: { tickets: true, invoices: true } } },
  });
}

export type MergeResult = { ok: true; moved: number } | { ok: false; error: string };

export async function mergeCustomers(input: { shopId: string; userId: string; keepId: string; duplicateId: string }): Promise<MergeResult> {
  const { shopId, userId, keepId, duplicateId } = input;
  if (!keepId || !duplicateId || keepId === duplicateId) return { ok: false, error: "Pick a different customer to merge in." };

  return db.$transaction(async (tx) => {
    const [keep, duplicate] = await Promise.all([
      tx.customer.findFirst({ where: { id: keepId, shopId }, select: recordSelect }),
      tx.customer.findFirst({ where: { id: duplicateId, shopId }, select: recordSelect }),
    ]);
    if (!keep || !duplicate) return { ok: false, error: "One of those customers is no longer here. Refresh and try again." } as const;
    const plan = planMerge(keep as MergeRecord, duplicate as MergeRecord);
    const move = { where: { customerId: duplicateId }, data: { customerId: keepId } };

    // Every model that points at a customer. A where on the duplicate's id is
    // enough: it was just checked to be this shop's.
    await tx.ticket.updateMany(move);
    await tx.invoice.updateMany(move);
    await tx.estimate.updateMany(move);
    await tx.appointment.updateMany(move);
    await tx.lead.updateMany(move);
    await tx.deviceDiagnostic.updateMany(move);
    await tx.asset.updateMany(move);
    await tx.contact.updateMany(move);
    await tx.attachment.updateMany(move);
    await tx.communicationLog.updateMany(move);
    await tx.deposit.updateMany(move);
    await tx.recurringInvoice.updateMany(move);
    await tx.creditAdjustment.updateMany(move);
    await tx.campaignSend.updateMany(move);
    // One-time sign-in links to the duplicate's portal: not carried over.
    await tx.portalToken.deleteMany({ where: { customerId: duplicateId } });

    const duplicateName = `${duplicate.firstName} ${duplicate.lastName}`.trim() || "the duplicate";
    const fill: Partial<Record<Fillable, string | null>> = {};
    for (const field of plan.fills) fill[field] = duplicate[field];
    await tx.customer.update({
      where: { id: keepId },
      data: {
        ...fill,
        notes: mergedNotes(keep.notes, duplicate.notes, duplicateName),
        ...(plan.creditCents > 0 ? { creditBalanceCents: { increment: plan.creditCents } } : {}),
      },
    });
    await tx.customer.delete({ where: { id: duplicateId } });

    const moved = plan.moves.reduce((sum, row) => sum + row.count, 0);
    await tx.auditLog.create({
      data: {
        shopId,
        userId,
        action: "customer.merged",
        entity: "customer",
        entityId: keepId,
        summary: `Merged ${duplicateName} into ${keep.firstName} ${keep.lastName}`.slice(0, 300),
        meta: { duplicateId, moves: Object.fromEntries(plan.moves.map((row) => [row.part, row.count])), fills: plan.fills, creditCents: plan.creditCents },
      },
    });
    return { ok: true, moved } as const;
  });
}
