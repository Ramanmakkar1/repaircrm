"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { canSeeMoney, MONEY_REFUSED } from "@/lib/money-access";
import { withNextNumber } from "@/lib/sequence";
import { findSupplierPart, searchSupplierParts, type PartSearch } from "@/lib/suppliers/service";

/**
 * Find a part: search every connected supplier, then put what was found
 * somewhere useful.
 *
 * Money rules follow the rest of the app: a supplier price is a BUYING price,
 * which only the owner sees (as with Product.costCents), so search results are
 * stripped of it for anyone else, and stock / purchase-order actions are
 * owner-only. Anyone can put a needed part on a repair; adding a customer
 * charge or an estimate line needs a money role.
 *
 * Every id that arrives (part, ticket, estimate, product) is re-read with the
 * session's shopId before it is used.
 */

export type FindPartResult = { ok: true; message: string; href?: string } | { ok: false; error: string };

const OWNER_ONLY = "Only an owner can see supplier prices and order stock.";

export async function searchPartsAction(query: string): Promise<PartSearch & { showCost: boolean }> {
  const { shopId, role } = await requireUser();
  const search = await searchSupplierParts(shopId, String(query ?? "").slice(0, 120));
  const showCost = role === "OWNER";
  if (!showCost) {
    for (const result of search.results) result.offer = { ...result.offer, priceCents: null };
  }
  return { ...search, showCost };
}

const qty = z.coerce.number().int().min(1, "Quantity must be at least 1.").max(10_000);
const cents = z.coerce.number().int().min(0).max(100_000_000);

function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Check the form.";
}

// ---------------------------------------------------------------------------
// Add to stock
// ---------------------------------------------------------------------------

const stockSchema = z.object({
  partId: z.string().min(1),
  /** Link to this existing product instead of creating one. */
  productId: z.string().optional().default(""),
  sellPriceCents: cents.optional(),
});

/**
 * Makes the supplier part a product in this shop (or links an existing one):
 * supplier, supplier SKU and today's cost are written onto it, so reordering
 * knows where to buy it. Stock does not move: nothing has arrived yet.
 */
export async function addPartToStockAction(input: unknown): Promise<FindPartResult> {
  const { shopId, role } = await requireUser();
  if (role !== "OWNER") return { ok: false, error: OWNER_ONLY };
  const parsed = stockSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const part = await findSupplierPart(shopId, parsed.data.partId);
  if (!part) return { ok: false, error: "That part is no longer in the supplier list." };
  const vendorId = part.connection.vendorId;

  const existing = parsed.data.productId
    ? await db.product.findFirst({ where: { id: parsed.data.productId, shopId }, select: { id: true, name: true } })
    : await db.product.findFirst({
        where: { shopId, OR: [{ vendorId, vendorSku: part.supplierSku }, { sku: part.supplierSku }] },
        select: { id: true, name: true },
      });
  if (parsed.data.productId && !existing) return { ok: false, error: "That product no longer exists." };

  if (existing) {
    await db.product.updateMany({
      where: { id: existing.id, shopId },
      data: {
        vendorId,
        vendorSku: part.supplierSku,
        ...(part.priceCents !== null ? { costCents: part.priceCents } : {}),
        ...(part.upc ? { upc: part.upc } : {}),
      },
    });
    revalidatePath("/inventory");
    revalidatePath(`/inventory/${existing.id}`);
    return { ok: true, message: `${existing.name} now buys from ${part.connection.vendor.name}.`, href: `/inventory/${existing.id}` };
  }

  const product = await db.product.create({
    data: {
      shopId,
      name: part.name,
      upc: part.upc,
      category: part.category,
      vendorId,
      vendorSku: part.supplierSku,
      costCents: part.priceCents,
      priceCents: parsed.data.sellPriceCents ?? 0,
      stockQty: 0,
    },
    select: { id: true },
  });
  revalidatePath("/inventory");
  return { ok: true, message: `${part.name} added to stock.`, href: `/inventory/${product.id}` };
}

// ---------------------------------------------------------------------------
// Add to a purchase order
// ---------------------------------------------------------------------------

const poSchema = z.object({ partId: z.string().min(1), quantity: qty });

/**
 * Puts the part on the supplier's open DRAFT order (or starts one), the same
 * way ticket part orders and "Order all low items" collect onto one draft.
 */
export async function addPartToPoAction(input: unknown): Promise<FindPartResult> {
  const { shopId, userId, role } = await requireUser();
  if (role !== "OWNER") return { ok: false, error: OWNER_ONLY };
  const parsed = poSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const part = await findSupplierPart(shopId, parsed.data.partId);
  if (!part) return { ok: false, error: "That part is no longer in the supplier list." };
  if (!part.connection.vendor.active) return { ok: false, error: `${part.connection.vendor.name} is archived.` };

  const vendorId = part.connection.vendorId;
  const product = await db.product.findFirst({
    where: { shopId, OR: [{ vendorId, vendorSku: part.supplierSku }, { sku: part.supplierSku }] },
    select: { id: true },
  });

  const existing = await db.purchaseOrder.findFirst({
    where: { shopId, vendorId, status: "DRAFT" },
    orderBy: { createdAt: "desc" },
    select: { id: true, number: true, _count: { select: { lines: true } } },
  });
  const target =
    existing ??
    (await withNextNumber(shopId, "purchaseOrder", (number) =>
      db.purchaseOrder.create({
        data: { shopId, vendorId, number, status: "DRAFT", createdById: userId },
        select: { id: true, number: true, _count: { select: { lines: true } } },
      }),
    ));

  await db.purchaseOrderLine.create({
    data: {
      purchaseOrderId: target.id,
      productId: product?.id ?? null,
      description: part.name,
      quantity: parsed.data.quantity,
      unitCostCents: part.priceCents ?? 0,
      supplierSku: part.supplierSku,
      sortOrder: target._count.lines,
    },
  });

  revalidatePath("/inventory/purchase-orders");
  revalidatePath(`/inventory/purchase-orders/${target.id}`);
  return {
    ok: true,
    message: `Added to draft order #${target.number} for ${part.connection.vendor.name}.`,
    href: `/inventory/purchase-orders/${target.id}`,
  };
}

// ---------------------------------------------------------------------------
// Add to a repair
// ---------------------------------------------------------------------------

const ticketSchema = z.object({
  partId: z.string().min(1),
  ticketId: z.string().min(1),
  quantity: qty,
  /** What the customer pays each; adds a charge line when given. */
  chargeCents: cents.optional(),
});

/**
 * Puts the part on the repair as a part order (NEEDED, from this supplier, at
 * today's cost), and optionally charges the customer for it. The charge is a
 * free-text line (no product), so it does not take anything off the shelf:
 * the part has not arrived yet.
 */
export async function addPartToTicketAction(input: unknown): Promise<FindPartResult> {
  const { shopId, role } = await requireUser();
  const parsed = ticketSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  if (parsed.data.chargeCents !== undefined && !canSeeMoney(role)) return { ok: false, error: MONEY_REFUSED };

  const [part, ticket] = await Promise.all([
    findSupplierPart(shopId, parsed.data.partId),
    db.ticket.findFirst({ where: { id: parsed.data.ticketId, shopId }, select: { id: true, number: true } }),
  ]);
  if (!part) return { ok: false, error: "That part is no longer in the supplier list." };
  if (!ticket) return { ok: false, error: "Repair not found." };

  const product = await db.product.findFirst({
    where: { shopId, OR: [{ vendorId: part.connection.vendorId, vendorSku: part.supplierSku }, { sku: part.supplierSku }] },
    select: { id: true },
  });

  await db.$transaction(async (tx) => {
    await tx.partOrder.create({
      data: {
        shopId,
        ticketId: ticket.id,
        productId: product?.id ?? null,
        vendorId: part.connection.vendorId,
        description: part.name,
        supplier: part.connection.vendor.name,
        quantity: parsed.data.quantity,
        costCents: part.priceCents && part.priceCents > 0 ? part.priceCents : null,
        status: "NEEDED",
        notes: `Supplier SKU ${part.supplierSku}`,
      },
    });
    if (parsed.data.chargeCents !== undefined) {
      await tx.ticketCharge.create({
        data: {
          shopId,
          ticketId: ticket.id,
          productId: null,
          description: part.name,
          quantity: parsed.data.quantity,
          unitPriceCents: parsed.data.chargeCents,
          taxable: true,
        },
      });
    }
  });

  revalidatePath(`/tickets/${ticket.id}`);
  return {
    ok: true,
    message: `Added to repair #${ticket.number}${parsed.data.chargeCents !== undefined ? " with a charge" : ""}.`,
    href: `/tickets/${ticket.id}`,
  };
}

// ---------------------------------------------------------------------------
// Add to an estimate
// ---------------------------------------------------------------------------

const estimateSchema = z.object({
  partId: z.string().min(1),
  estimateId: z.string().min(1),
  quantity: qty,
  unitPriceCents: cents,
});

/** Appends a line at the price the customer will pay. A converted estimate is closed. */
export async function addPartToEstimateAction(input: unknown): Promise<FindPartResult> {
  const { shopId, role } = await requireUser();
  if (!canSeeMoney(role)) return { ok: false, error: MONEY_REFUSED };
  const parsed = estimateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };

  const [part, estimate] = await Promise.all([
    findSupplierPart(shopId, parsed.data.partId),
    db.estimate.findFirst({
      where: { id: parsed.data.estimateId, shopId },
      select: { id: true, number: true, status: true, _count: { select: { lines: true } } },
    }),
  ]);
  if (!part) return { ok: false, error: "That part is no longer in the supplier list." };
  if (!estimate) return { ok: false, error: "Estimate not found." };
  if (estimate.status === "CONVERTED") {
    return { ok: false, error: "This estimate is already an invoice. Add the part to the invoice instead." };
  }
  const product = await db.product.findFirst({
    where: { shopId, OR: [{ vendorId: part.connection.vendorId, vendorSku: part.supplierSku }, { sku: part.supplierSku }] },
    select: { id: true, taxable: true },
  });

  // EstimateLine has no shopId: it is written only under the estimate just
  // read with the session's shopId (lib/db.ts).
  await db.estimateLine.create({
    data: {
      estimateId: estimate.id,
      productId: product?.id ?? null,
      description: part.name,
      quantity: parsed.data.quantity,
      unitPriceCents: parsed.data.unitPriceCents,
      taxable: product?.taxable ?? true,
      sortOrder: estimate._count.lines,
    },
  });

  revalidatePath(`/estimates/${estimate.id}`);
  revalidatePath("/estimates");
  return { ok: true, message: `Added to estimate #${estimate.number}.`, href: `/estimates/${estimate.id}` };
}
