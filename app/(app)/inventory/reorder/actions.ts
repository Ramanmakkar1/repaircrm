"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { withNextNumber } from "@/lib/sequence";
import { groupReorder } from "@/lib/suppliers/reorder";
import { loadReorderPlan } from "@/lib/suppliers/reorder-data";

/**
 * Reorder by supplier: the owner's choices on the Reorder screen become one
 * DRAFT purchase order per supplier. The plan is re-read here rather than
 * trusted from the form: the client only says WHICH of a product's own options
 * to use and how many, so a posted vendor id that is not one of them, or a
 * product that is no longer low, is simply left out. A supplier's existing
 * draft is added to, as "Order all low items" does. Nothing is placed.
 */

export type ReorderResult =
  | { ok: true; orders: { id: string; number: number; vendorName: string; lines: number }[] }
  | { ok: false; error: string };

const choicesSchema = z
  .array(
    z.object({
      productId: z.string().min(1),
      vendorId: z.string().nullable(),
      quantity: z.coerce.number().int(),
    }),
  )
  .max(500);

export async function createReorderDraftsAction(input: unknown): Promise<ReorderResult> {
  const { shopId, userId, role } = await requireUser();
  if (role !== "OWNER") return { ok: false, error: "Only an owner can order stock." };
  const parsed = choicesSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Could not read the order choices." };

  const plan = await loadReorderPlan(shopId);
  const groups = groupReorder(
    plan.items,
    new Map(parsed.data.map((choice) => [choice.productId, { vendorId: choice.vendorId, quantity: choice.quantity }])),
  );
  if (groups.length === 0) return { ok: false, error: "Choose a supplier for at least one part." };

  const drafts = await db.purchaseOrder.findMany({
    where: { shopId, status: "DRAFT", vendorId: { in: groups.map((group) => group.vendorId) } },
    orderBy: { createdAt: "desc" },
    select: { id: true, number: true, vendorId: true, _count: { select: { lines: true } } },
  });

  const orders: Extract<ReorderResult, { ok: true }>["orders"] = [];
  for (const group of groups) {
    const target =
      drafts.find((draft) => draft.vendorId === group.vendorId) ??
      (await withNextNumber(shopId, "purchaseOrder", (number) =>
        db.purchaseOrder.create({
          data: { shopId, vendorId: group.vendorId, number, status: "DRAFT", createdById: userId },
          select: { id: true, number: true, vendorId: true, _count: { select: { lines: true } } },
        }),
      ));
    await db.purchaseOrderLine.createMany({
      data: group.lines.map((line, index) => ({
        purchaseOrderId: target.id,
        productId: line.productId,
        description: line.description,
        quantity: line.quantity,
        unitCostCents: line.unitCostCents,
        supplierSku: line.supplierSku,
        sortOrder: target._count.lines + index,
      })),
    });
    orders.push({ id: target.id, number: target.number, vendorName: group.vendorName, lines: group.lines.length });
  }

  revalidatePath("/inventory");
  revalidatePath("/inventory/purchase-orders");
  revalidatePath("/inventory/reorder");
  return { ok: true, orders };
}
