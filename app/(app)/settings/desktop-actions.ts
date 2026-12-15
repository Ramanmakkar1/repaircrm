"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { createPairCode, revokeDesktopDevice } from "@/lib/desktop/pairing";
import { attachDiagnostic, deleteUnlinkedDiagnostic, type DiagnosticFixResult } from "@/lib/diagnostics/store";

/**
 * Settings → PC app. Any signed-in person may connect a PC to their own
 * login (technicians are the ones at the bench); owners may disconnect any
 * PC of the shop, everyone else only their own (lib/desktop/pairing.ts).
 */

export async function createPairCodeAction(): Promise<
  { ok: true; code: string; expiresAt: string } | { ok: false; error: string }
> {
  const session = await requireUser();
  const result = await createPairCode({ shopId: session.shopId, userId: session.userId });
  if (!result.ok) return result;
  revalidatePath("/settings/desktop");
  return { ok: true, code: result.code, expiresAt: result.expiresAt.toISOString() };
}

export async function revokeDesktopAction(deviceId: string): Promise<{ ok: boolean; error?: string }> {
  const session = await requireUser();
  if (typeof deviceId !== "string" || !deviceId) return { ok: false, error: "That PC was not found." };
  const done = await revokeDesktopDevice(session, deviceId);
  if (!done) return { ok: false, error: "That PC was not found, or it is not yours to disconnect." };
  revalidatePath("/settings/desktop");
  return { ok: true };
}

/** "Attach to a repair" on a report the PC app saved with no repair. */
export async function attachDiagnosticAction(input: { id: string; ticketNumber: string }): Promise<DiagnosticFixResult> {
  const session = await requireUser();
  const number = Number.parseInt(String(input?.ticketNumber ?? "").replace(/[#\s]/g, ""), 10);
  const result = await attachDiagnostic(session.shopId, String(input?.id ?? ""), number);
  if (result.ok) {
    revalidatePath("/settings/desktop");
    revalidatePath("/tickets");
  }
  return result;
}

/** "Delete" on a report the PC app saved with no repair (asks first, in the UI). */
export async function deleteDiagnosticAction(id: string): Promise<DiagnosticFixResult> {
  const session = await requireUser();
  const result = await deleteUnlinkedDiagnostic(session, String(id ?? ""));
  if (result.ok) revalidatePath("/settings/desktop");
  return result;
}
