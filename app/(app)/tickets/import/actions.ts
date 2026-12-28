"use server";

import { revalidatePath } from "next/cache";

import type { DuplicateMode } from "@/components/import/commit";
import type { Mapping } from "@/components/import/fields";
import type { CommitResult, PreviewResult } from "@/components/import/import-wizard";
import type { RepairImportOptions } from "@/components/import/repairs";
import { commitRepairImport, previewRepairImport } from "@/components/import/repairs-commit";
import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/auth";
import { deleteImportBatch, readImportBatch } from "@/lib/import-store";
import { newRecordLocationId } from "@/lib/location";

/**
 * Steps 2–4 of the repair history importer. Same contract as the customer
 * importer (app/(app)/customers/import/actions.ts): only a batch id crosses the
 * wire, and it is read back against the session's own shop.
 */

const DENIED = "Only the owner can import repairs.";
const GONE =
  "That upload has expired — imports are held for an hour. Upload the file again.";

export async function previewRepairImportAction(
  batchId: string,
  mapping: Mapping,
  options?: RepairImportOptions,
): Promise<PreviewResult> {
  const { shopId, userId, role } = await requireUser();
  if (role !== "OWNER") return { ok: false, error: DENIED };

  const batch = await readImportBatch(shopId, batchId);
  if (!batch || batch.kind !== "repairs") return { ok: false, error: GONE };

  return previewRepairImport({ shopId, userId }, batch, mapping, options);
}

export async function commitRepairImportAction(
  batchId: string,
  mapping: Mapping,
  _mode: DuplicateMode,
  options?: RepairImportOptions,
): Promise<CommitResult> {
  const { shopId, userId, role } = await requireUser();
  if (role !== "OWNER") return { ok: false, error: DENIED };

  const batch = await readImportBatch(shopId, batchId);
  if (!batch || batch.kind !== "repairs") return { ok: false, error: GONE };

  const locationId = await newRecordLocationId(shopId, userId);
  const result = await commitRepairImport({ shopId, userId, locationId }, batch, mapping, options);
  // Nothing was saved: keep the upload so the same button can be pressed again.
  if (!result.ok) return result;

  await deleteImportBatch(batchId);
  const { created, skipped, errors, newCustomers } = result.summary;
  await audit({
    shopId,
    userId,
    action: "ticket.imported",
    entity: "ticket",
    summary: `Imported ${created} ${created === 1 ? "repair" : "repairs"} from “${batch.fileName.slice(0, 120)}”`,
    meta: { created, newCustomers: newCustomers ?? 0, alreadyHere: skipped - errors.length, leftOut: errors.length },
  });

  revalidatePath("/tickets");
  revalidatePath("/customers");
  return result;
}
