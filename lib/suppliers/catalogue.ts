/**
 * Supplier price lists: from a spreadsheet's columns to SupplierOffers.
 *
 * Pure (no db, no next/*), so the Settings preview and the importer agree on
 * every row. Every supplier exports something different (MobileSentrix calls
 * it "SKU", another "Item #", a third "Part Number"), so the columns are
 * guessed from the headers and then confirmed by the owner, never assumed.
 */

import { parseCsvRows } from "@/lib/csv";

import type {
  CatalogueField,
  CatalogueMapping,
  CatalogueRead,
  SupplierOffer,
} from "./types";

/** A big supplier list is tens of thousands of lines; anything past this is not a price list. */
export const CATALOGUE_MAX_ROWS = 60_000;

export const CATALOGUE_FIELDS: readonly {
  field: CatalogueField;
  label: string;
  required: boolean;
  /** Header words that mean this column, most specific first. */
  aliases: string[];
}[] = [
  { field: "sku", label: "Part number (SKU)", required: true, aliases: ["sku", "supplier sku", "vendor sku", "item #", "item number", "item no", "item code", "part number", "part #", "part no", "product code", "product id", "mpn", "code", "id"] },
  { field: "name", label: "Part name", required: true, aliases: ["name", "product name", "item name", "title", "product", "description", "item description", "item"] },
  { field: "price", label: "Your price", required: false, aliases: ["your price", "wholesale price", "dealer price", "net price", "unit price", "cost", "price", "wholesale", "amount"] },
  { field: "stock", label: "Stock", required: false, aliases: ["qty available", "quantity available", "available", "stock qty", "stock", "in stock", "inventory", "qty", "quantity", "availability", "stock status"] },
  { field: "brand", label: "Brand", required: false, aliases: ["brand", "manufacturer", "make"] },
  { field: "category", label: "Category", required: false, aliases: ["category", "categories", "type", "group", "model", "device"] },
  { field: "upc", label: "Barcode (UPC/EAN)", required: false, aliases: ["upc", "ean", "gtin", "barcode", "upc code"] },
  { field: "url", label: "Product link", required: false, aliases: ["url", "link", "product url", "product link", "web link"] },
  { field: "image", label: "Picture link", required: false, aliases: ["image", "image url", "image link", "picture", "photo", "thumbnail"] },
];

function normalizeHeader(header: string): string {
  return header
    .toLowerCase()
    .replace(/[_\-.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Best guess at which header is which field. Exact alias matches win over
 * "the header contains the alias"; a header is used for one field at most;
 * aliases are tried most specific first so "Your price" beats "Price".
 */
export function guessMapping(headers: readonly string[]): Partial<CatalogueMapping> {
  const normalized = headers.map(normalizeHeader);
  const used = new Set<number>();
  const out: Partial<CatalogueMapping> = {};

  for (const pass of ["exact", "contains"] as const) {
    for (const { field, aliases } of CATALOGUE_FIELDS) {
      if (out[field]) continue;
      for (const alias of aliases) {
        const index = normalized.findIndex(
          (header, i) =>
            !used.has(i) &&
            (pass === "exact" ? header === alias : alias.length >= 3 && header.includes(alias)),
        );
        if (index >= 0) {
          out[field] = headers[index];
          used.add(index);
          break;
        }
      }
    }
  }
  return out;
}

/** The mapping is usable: both required columns are chosen and exist. */
export function mappingProblem(
  mapping: Partial<CatalogueMapping> | undefined,
  headers: readonly string[],
): string | null {
  if (!mapping?.sku) return "Choose the column with the part number.";
  if (!mapping.name) return "Choose the column with the part name.";
  for (const [field, header] of Object.entries(mapping)) {
    if (header && !headers.includes(header)) {
      return `The column "${header}" (${field}) is not in this price list.`;
    }
  }
  return null;
}

/**
 * "$1,234.50" → 123450, "12,50 €" → 1250, "" → null, "call" → null.
 * A lone comma followed by one or two digits is a decimal comma.
 */
export function parsePriceCents(raw: string | undefined): number | null {
  if (!raw) return null;
  let text = raw.replace(/[^0-9.,-]/g, "");
  if (!/\d/.test(text)) return null;
  if (/^-?\d+,\d{1,2}$/.test(text)) text = text.replace(",", ".");
  else if (/^-?\d{1,3}(\.\d{3})+,\d{1,2}$/.test(text)) text = text.replace(/\./g, "").replace(",", ".");
  else text = text.replace(/,/g, "");
  const value = Number(text);
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 100);
}

/**
 * Stock as suppliers write it: a count ("12", "12+", ">50"), or words
 * ("In stock", "Out of stock", "Yes", "Backorder").
 */
export function parseStock(raw: string | undefined): { stockQty: number | null; inStock: boolean | null } {
  const text = (raw ?? "").trim().toLowerCase();
  if (!text) return { stockQty: null, inStock: null };
  const count = text.match(/^[<>~]?\s*(\d[\d,]*)\s*\+?$/);
  if (count) {
    const qty = Number(count[1].replace(/,/g, ""));
    return { stockQty: qty, inStock: qty > 0 };
  }
  if (/\b(out|no|sold out|unavailable|backorder|back order|discontinued|false)\b/.test(text) || text === "0" || text === "n") {
    return { stockQty: null, inStock: false };
  }
  if (/\b(in stock|yes|available|true|instock|y)\b/.test(text)) {
    return { stockQty: null, inStock: true };
  }
  return { stockQty: null, inStock: null };
}

/** Only http(s) links reach a page; anything else in a link column is dropped. */
function safeLink(raw: string | undefined): string | null {
  const text = raw?.trim();
  if (!text) return null;
  try {
    const url = new URL(text);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString().slice(0, 1000) : null;
  } catch {
    return null;
  }
}

function clip(raw: string | undefined, max: number): string | null {
  const text = raw?.replace(/\s+/g, " ").trim();
  return text ? text.slice(0, max) : null;
}

/** Splits a CSV or TSV text into header + rows, guessing the delimiter from the first line. */
export function readCatalogueText(text: string): { headers: string[]; rows: string[][] } {
  const firstLine = text.replace(/^﻿/, "").split(/\r?\n/, 1)[0] ?? "";
  const counts = { ",": 0, ";": 0, "\t": 0 } as Record<string, number>;
  for (const char of firstLine) if (char in counts) counts[char]++;
  const [best, hits] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  const delimiter = hits > 0 ? best : ",";
  const raw = parseCsvRows(text, delimiter).filter((row) => row.some((cell) => cell.trim() !== ""));
  if (raw.length === 0) return { headers: [], rows: [] };
  const seen = new Map<string, number>();
  const headers = raw[0].map((cell, index) => {
    const base = cell.trim() || `Column ${index + 1}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base} (${n})`;
  });
  return { headers, rows: raw.slice(1, CATALOGUE_MAX_ROWS + 1) };
}

/**
 * Rows → offers with the owner's mapping. A row without a part number or a
 * name is skipped and reported; a repeated part number keeps its last row
 * (suppliers append corrections at the bottom).
 */
export function mapCatalogue(
  table: { headers: readonly string[]; rows: readonly (readonly string[])[] },
  mapping: CatalogueMapping,
): CatalogueRead {
  const index = (header: string | undefined) => (header ? table.headers.indexOf(header) : -1);
  const at = Object.fromEntries(
    CATALOGUE_FIELDS.map(({ field }) => [field, index(mapping[field])]),
  ) as Record<CatalogueField, number>;
  const cell = (row: readonly string[], field: CatalogueField) =>
    at[field] >= 0 ? (row[at[field]] ?? "").trim() : undefined;

  const bySku = new Map<string, SupplierOffer>();
  const skipped: CatalogueRead["skipped"] = [];

  table.rows.forEach((row, i) => {
    const line = i + 2; // 1-based, after the header row
    const sku = clip(cell(row, "sku"), 120);
    const name = clip(cell(row, "name"), 300);
    if (!sku) return void skipped.push({ row: line, reason: "no part number" });
    if (!name) return void skipped.push({ row: line, reason: "no name" });
    const stock = parseStock(cell(row, "stock"));
    bySku.set(sku, {
      supplierSku: sku,
      name,
      brand: clip(cell(row, "brand"), 120),
      category: clip(cell(row, "category"), 200),
      priceCents: parsePriceCents(cell(row, "price")),
      stockQty: stock.stockQty,
      inStock: stock.inStock,
      upc: clip(cell(row, "upc"), 40),
      url: safeLink(cell(row, "url")),
      imageUrl: safeLink(cell(row, "image")),
    });
  });

  return { offers: [...bySku.values()], rows: table.rows.length, skipped };
}

/**
 * The order results are shown in: an exact part-number match first, then
 * what is in stock, then the cheapest. Unknown stock sits between in and out.
 */
export function rankOffers<T extends { offer: SupplierOffer }>(results: readonly T[], query: string): T[] {
  const q = query.trim().toLowerCase();
  const stockRank = (offer: SupplierOffer) => (offer.inStock === true ? 0 : offer.inStock === null ? 1 : 2);
  return [...results].sort((a, b) => {
    const exactA = a.offer.supplierSku.toLowerCase() === q || a.offer.upc === query.trim() ? 0 : 1;
    const exactB = b.offer.supplierSku.toLowerCase() === q || b.offer.upc === query.trim() ? 0 : 1;
    if (exactA !== exactB) return exactA - exactB;
    if (stockRank(a.offer) !== stockRank(b.offer)) return stockRank(a.offer) - stockRank(b.offer);
    const priceA = a.offer.priceCents ?? Number.MAX_SAFE_INTEGER;
    const priceB = b.offer.priceCents ?? Number.MAX_SAFE_INTEGER;
    if (priceA !== priceB) return priceA - priceB;
    return a.offer.name.localeCompare(b.offer.name);
  });
}

/** Search words: lower case, at most six, each at least two characters. */
export function searchTerms(query: string): string[] {
  return query
    .toLowerCase()
    .split(/[\s,/]+/)
    .map((term) => term.trim())
    .filter((term) => term.length >= 2)
    .slice(0, 6);
}
