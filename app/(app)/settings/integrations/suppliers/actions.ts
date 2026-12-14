"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";
import * as XLSX from "xlsx";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { declaredUnzippedBytes } from "@/lib/spreadsheet-import";
import {
  CATALOGUE_MAX_ROWS,
  guessMapping,
  mapCatalogue,
  mappingProblem,
  readCatalogueText,
} from "@/lib/suppliers/catalogue";
import { driverFor } from "@/lib/suppliers/drivers";
import { feedUrlProblem, fetchFeedText } from "@/lib/suppliers/feed";
import { isDriverId, presetFor } from "@/lib/suppliers/registry";
import { cleanCredentials, openCredentials, sealCredentials } from "@/lib/suppliers/secrets";
import {
  driverContext,
  readSupplierSettings,
  replaceCatalogue,
  syncSupplier,
} from "@/lib/suppliers/service";
import { SupplierError, type CatalogueMapping, type SupplierCredentials } from "@/lib/suppliers/types";

/**
 * Settings → Integrations → Suppliers.
 *
 * OWNER only, like the rest of Integrations and purchasing (a supplier
 * account is buying prices and, with API keys, the power to order). The
 * shopId comes from the session and nothing else; every connection id that
 * arrives is re-read with `{ id, shopId }` before anything is done with it.
 */

export type SupplierActionResult = { ok: true; message?: string; id?: string } | { ok: false; error: string };

export type CataloguePreview =
  | {
      ok: true;
      headers: string[];
      sample: string[][];
      rows: number;
      guess: Partial<CatalogueMapping>;
    }
  | { ok: false; error: string };

const OWNER_ONLY = "Only an owner can manage suppliers.";
const UPLOAD_MAX_BYTES = 8 * 1024 * 1024;

async function owner() {
  const session = await requireUser();
  return session.role === "OWNER" ? session : null;
}

function revalidateSuppliers(id?: string) {
  revalidatePath("/settings/integrations/suppliers");
  if (id) revalidatePath(`/settings/integrations/suppliers/${id}`);
  revalidatePath("/inventory/find-part");
}

async function ownConnection(shopId: string, id: string) {
  if (!id) return null;
  return db.supplierConnection.findFirst({
    where: { id, shopId },
    select: {
      id: true,
      driver: true,
      status: true,
      credentials: true,
      settings: true,
      vendorId: true,
      vendor: { select: { name: true, email: true } },
    },
  });
}

function fail(error: unknown, fallback: string): { ok: false; error: string } {
  return { ok: false, error: error instanceof SupplierError ? error.message : fallback };
}

const emailSchema = z.union([z.literal(""), z.string().trim().email("Enter a valid order email.").max(200)]);

const connectSchema = z.object({
  driver: z.string().refine(isDriverId, "Choose a supplier."),
  vendorId: z.string().trim().max(60).optional().default(""),
  vendorName: z.string().trim().max(120).optional().default(""),
  orderEmail: emailSchema.optional().default(""),
  accountNumber: z.string().trim().max(80).optional().default(""),
  region: z.enum(["us", "ca"]).optional(),
  credentials: z.record(z.string(), z.unknown()).optional().default({}),
});

/**
 * Connects a supplier. A preset (MobileSentrix, Injured Gadgets) reuses the
 * shop's vendor of that name, or creates it; "any supplier" uses a vendor the
 * owner picks or names. A vendor that was connected before is reconnected,
 * not duplicated (one connection per vendor).
 */
export async function connectSupplierAction(input: unknown): Promise<SupplierActionResult> {
  const session = await owner();
  if (!session) return { ok: false, error: OWNER_ONLY };
  const parsed = connectSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form." };
  const { shopId, userId } = session;
  const data = parsed.data;
  const preset = presetFor(data.driver);

  let vendor: { id: string; name: string; email: string | null } | null = null;
  if (data.vendorId) {
    vendor = await db.vendor.findFirst({ where: { id: data.vendorId, shopId }, select: { id: true, name: true, email: true } });
    if (!vendor) return { ok: false, error: "That vendor no longer exists." };
  } else {
    const name = preset.vendorName ?? data.vendorName;
    if (!name) return { ok: false, error: "Name the supplier." };
    vendor =
      (await db.vendor.findFirst({
        where: { shopId, name: { equals: name, mode: "insensitive" } },
        orderBy: { createdAt: "asc" },
        select: { id: true, name: true, email: true },
      })) ??
      (await db.vendor.create({
        data: { shopId, name, website: preset.website, email: data.orderEmail || null, accountNumber: data.accountNumber || null },
        select: { id: true, name: true, email: true },
      }));
  }

  const credentials = cleanCredentials(data.credentials) as SupplierCredentials;
  if (credentials.feedUrl) {
    const problem = feedUrlProblem(credentials.feedUrl);
    if (problem) return { ok: false, error: problem };
  }
  const sealed = await sealCredentials(credentials);
  const settings = {
    ...(data.orderEmail ? { orderEmail: data.orderEmail } : {}),
    ...(preset.hasApi ? { region: data.region ?? "us" } : {}),
  };

  const existing = await db.supplierConnection.findFirst({
    where: { shopId, vendorId: vendor.id },
    select: { id: true, settings: true },
  });
  const row = existing
    ? await db.supplierConnection.update({
        where: { id: existing.id },
        data: {
          driver: data.driver,
          status: "connected",
          credentials: sealed,
          lastError: null,
          settings: { ...readSupplierSettings(existing.settings), ...settings } as Prisma.InputJsonValue,
        },
        select: { id: true },
      })
    : await db.supplierConnection.create({
        data: { shopId, vendorId: vendor.id, driver: data.driver, credentials: sealed, settings },
        select: { id: true },
      });

  // The PO screen's "Email to supplier" shows only for a vendor with an email.
  if (!vendor.email && data.orderEmail) {
    await db.vendor.updateMany({ where: { id: vendor.id, shopId }, data: { email: data.orderEmail } });
  }
  if (data.accountNumber) {
    await db.vendor.updateMany({ where: { id: vendor.id, shopId }, data: { accountNumber: data.accountNumber } });
  }

  await audit({
    shopId,
    userId,
    action: "settings.updated",
    entity: "settings",
    entityId: row.id,
    summary: `Connected supplier ${vendor.name} (${preset.label})`,
  });
  revalidateSuppliers(row.id);
  return { ok: true, id: row.id };
}

const updateSchema = z.object({
  orderEmail: emailSchema.optional(),
  accountNumber: z.string().trim().max(80).optional(),
  region: z.enum(["us", "ca"]).optional(),
  /** Blank fields keep the saved value; `clear` removes named ones. */
  credentials: z.record(z.string(), z.unknown()).optional().default({}),
  clear: z.array(z.string()).optional().default([]),
});

export async function updateSupplierAction(id: string, input: unknown): Promise<SupplierActionResult> {
  const session = await owner();
  if (!session) return { ok: false, error: OWNER_ONLY };
  const connection = await ownConnection(session.shopId, id);
  if (!connection) return { ok: false, error: "That supplier is not connected." };
  const parsed = updateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form." };

  const saved = (await openCredentials(connection.credentials)) ?? {};
  const next: SupplierCredentials = { ...saved, ...cleanCredentials(parsed.data.credentials) };
  for (const key of parsed.data.clear) delete next[key as keyof SupplierCredentials];
  if (next.feedUrl && next.feedUrl !== saved.feedUrl) {
    const problem = feedUrlProblem(next.feedUrl);
    if (problem) return { ok: false, error: problem };
  }

  const settings = readSupplierSettings(connection.settings);
  if (parsed.data.orderEmail !== undefined) settings.orderEmail = parsed.data.orderEmail || undefined;
  if (parsed.data.region) settings.region = parsed.data.region;

  await db.supplierConnection.update({
    where: { id: connection.id },
    data: {
      credentials: await sealCredentials(next),
      settings: settings as Prisma.InputJsonValue,
    },
  });
  if (parsed.data.accountNumber !== undefined) {
    await db.vendor.updateMany({
      where: { id: connection.vendorId, shopId: session.shopId },
      data: { accountNumber: parsed.data.accountNumber || null },
    });
  }
  if (parsed.data.orderEmail && !connection.vendor.email) {
    await db.vendor.updateMany({
      where: { id: connection.vendorId, shopId: session.shopId },
      data: { email: parsed.data.orderEmail },
    });
  }
  revalidateSuppliers(connection.id);
  return { ok: true, message: "Saved." };
}

/** Checks the saved keys or feed link against the supplier. */
export async function testSupplierAction(id: string): Promise<SupplierActionResult> {
  const session = await owner();
  if (!session) return { ok: false, error: OWNER_ONLY };
  const connection = await ownConnection(session.shopId, id);
  if (!connection) return { ok: false, error: "That supplier is not connected." };
  try {
    const ctx = await driverContext(session.shopId, connection);
    await driverFor(connection.driver).testConnection(ctx);
    await db.supplierConnection.updateMany({
      where: { id: connection.id, shopId: session.shopId },
      data: { status: "connected", lastError: null },
    });
    revalidateSuppliers(connection.id);
    return { ok: true, message: `${connection.vendor.name} answered.` };
  } catch (error) {
    const result = fail(error, "The supplier could not be reached.");
    await db.supplierConnection.updateMany({
      where: { id: connection.id, shopId: session.shopId },
      data: { status: "error", lastError: result.error.slice(0, 300) },
    });
    revalidateSuppliers(connection.id);
    return result;
  }
}

async function readUpload(formData: FormData): Promise<{ text: string } | { error: string }> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a price list file." };
  if (file.size > UPLOAD_MAX_BYTES) return { error: "That file is over 8 MB. Save it as CSV, or use a price list link." };
  const name = file.name.toLowerCase();
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (/\.(csv|tsv|txt)$/.test(name)) return { text: new TextDecoder().decode(bytes) };
  if (/\.(xlsx|xls|ods)$/.test(name)) {
    if (declaredUnzippedBytes(bytes) > 80 * 1024 * 1024) {
      return { error: "That workbook unpacks to far more than a price list should. Save it as CSV instead." };
    }
    try {
      // Values only: formulas and macros are never run.
      const workbook = XLSX.read(bytes, { type: "array", cellFormula: false, cellHTML: false, sheetRows: CATALOGUE_MAX_ROWS + 1 });
      const sheet = workbook.Sheets[workbook.SheetNames[0] ?? ""];
      if (!sheet) return { error: "That workbook has no sheets." };
      return { text: XLSX.utils.sheet_to_csv(sheet, { blankrows: false }) };
    } catch {
      return { error: "That spreadsheet could not be opened. Save it as CSV and try again." };
    }
  }
  return { error: "Choose a CSV, TSV or Excel price list." };
}

/**
 * First half of an import: the columns and a few rows, with a guess at which
 * column is which. Takes an uploaded file, or the feed link in `feedUrl`
 * (or the saved one when that is blank). Nothing is saved.
 */
export async function previewCatalogueAction(id: string, formData: FormData): Promise<CataloguePreview> {
  const session = await owner();
  if (!session) return { ok: false, error: OWNER_ONLY };
  const connection = await ownConnection(session.shopId, id);
  if (!connection) return { ok: false, error: "That supplier is not connected." };

  let text: string;
  try {
    if (formData.get("source") === "url") {
      const typed = String(formData.get("feedUrl") ?? "").trim();
      const url = typed || (await openCredentials(connection.credentials))?.feedUrl;
      if (!url) return { ok: false, error: "Paste the price list link." };
      text = await fetchFeedText(fetch, url);
    } else {
      const upload = await readUpload(formData);
      if ("error" in upload) return { ok: false, error: upload.error };
      text = upload.text;
    }
  } catch (error) {
    return fail(error, "That price list could not be read.");
  }

  const table = readCatalogueText(text);
  if (table.headers.length === 0 || table.rows.length === 0) {
    return { ok: false, error: "That price list is empty." };
  }
  const saved = readSupplierSettings(connection.settings).mapping;
  const guess = saved && !mappingProblem(saved, table.headers) ? saved : guessMapping(table.headers);
  return {
    ok: true,
    headers: table.headers,
    sample: table.rows.slice(0, 5).map((row) => row.slice(0, table.headers.length)),
    rows: table.rows.length,
    guess,
  };
}

const mappingSchema = z.object({
  sku: z.string().min(1, "Choose the column with the part number."),
  name: z.string().min(1, "Choose the column with the part name."),
  price: z.string().optional(),
  stock: z.string().optional(),
  brand: z.string().optional(),
  category: z.string().optional(),
  upc: z.string().optional(),
  url: z.string().optional(),
  image: z.string().optional(),
});

function readMapping(formData: FormData): CatalogueMapping | { error: string } {
  let json: unknown;
  try {
    json = JSON.parse(String(formData.get("mapping") ?? "{}"));
  } catch {
    return { error: "Could not read the column choices." };
  }
  const parsed = mappingSchema.safeParse(json);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Choose the columns." };
  const mapping = Object.fromEntries(
    Object.entries(parsed.data).filter(([, value]) => typeof value === "string" && value !== ""),
  ) as CatalogueMapping;
  return mapping;
}

/**
 * Second half: imports with the confirmed columns, replacing the supplier's
 * catalogue. An upload is read again from the same file; a link is saved
 * (sealed) with the mapping so "Sync now" can repeat it.
 */
export async function importCatalogueAction(id: string, formData: FormData): Promise<SupplierActionResult> {
  const session = await owner();
  if (!session) return { ok: false, error: OWNER_ONLY };
  const connection = await ownConnection(session.shopId, id);
  if (!connection) return { ok: false, error: "That supplier is not connected." };
  const mapping = readMapping(formData);
  if ("error" in mapping) return { ok: false, error: mapping.error };

  const settings = readSupplierSettings(connection.settings);
  const fromUrl = formData.get("source") === "url";
  try {
    if (fromUrl) {
      const saved = (await openCredentials(connection.credentials)) ?? {};
      const url = String(formData.get("feedUrl") ?? "").trim() || saved.feedUrl;
      if (!url) return { ok: false, error: "Paste the price list link." };
      const problem = feedUrlProblem(url);
      if (problem) return { ok: false, error: problem };
      await db.supplierConnection.update({
        where: { id: connection.id },
        data: {
          credentials: await sealCredentials({ ...saved, feedUrl: url }),
          settings: { ...settings, mapping } as Prisma.InputJsonValue,
        },
      });
      const result = await syncSupplier(session.shopId, connection.id);
      revalidateSuppliers(connection.id);
      return { ok: true, message: importWords(result) };
    }

    const upload = await readUpload(formData);
    if ("error" in upload) return { ok: false, error: upload.error };
    const table = readCatalogueText(upload.text);
    const problem = mappingProblem(mapping, table.headers);
    if (problem) return { ok: false, error: problem };
    await db.supplierConnection.update({
      where: { id: connection.id },
      data: { settings: { ...settings, mapping } as Prisma.InputJsonValue },
    });
    const result = await replaceCatalogue(session.shopId, connection.id, mapCatalogue(table, mapping), "upload");
    revalidateSuppliers(connection.id);
    return { ok: true, message: importWords(result) };
  } catch (error) {
    revalidateSuppliers(connection.id);
    return fail(error, "The price list could not be imported.");
  }
}

function importWords(result: { imported: number; skipped: number }): string {
  const parts = `${result.imported.toLocaleString("en-US")} part${result.imported === 1 ? "" : "s"} imported`;
  return result.skipped ? `${parts}, ${result.skipped} row${result.skipped === 1 ? "" : "s"} skipped.` : `${parts}.`;
}

export async function syncSupplierAction(id: string): Promise<SupplierActionResult> {
  const session = await owner();
  if (!session) return { ok: false, error: OWNER_ONLY };
  const connection = await ownConnection(session.shopId, id);
  if (!connection) return { ok: false, error: "That supplier is not connected." };
  try {
    const result = await syncSupplier(session.shopId, connection.id);
    revalidateSuppliers(connection.id);
    return { ok: true, message: importWords(result) };
  } catch (error) {
    revalidateSuppliers(connection.id);
    return fail(error, "The price list could not be read.");
  }
}

/**
 * Disconnects: the keys are erased and the imported catalogue removed (it is
 * the supplier's data, and stale prices are worse than none). The vendor,
 * its products and its purchase orders are untouched.
 */
export async function disconnectSupplierAction(id: string): Promise<SupplierActionResult> {
  const session = await owner();
  if (!session) return { ok: false, error: OWNER_ONLY };
  const connection = await ownConnection(session.shopId, id);
  if (!connection) return { ok: false, error: "That supplier is not connected." };

  await db.$transaction([
    db.supplierPart.deleteMany({ where: { shopId: session.shopId, connectionId: connection.id } }),
    db.supplierConnection.update({
      where: { id: connection.id },
      data: { status: "disconnected", credentials: null, partCount: 0, lastError: null },
    }),
  ]);
  await audit({
    shopId: session.shopId,
    userId: session.userId,
    action: "settings.updated",
    entity: "settings",
    entityId: connection.id,
    summary: `Disconnected supplier ${connection.vendor.name}`,
  });
  revalidateSuppliers(connection.id);
  return { ok: true };
}
