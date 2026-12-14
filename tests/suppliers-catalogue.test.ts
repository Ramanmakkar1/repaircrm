import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import {
  guessMapping,
  mapCatalogue,
  mappingProblem,
  parsePriceCents,
  parseStock,
  rankOffers,
  readCatalogueText,
  searchTerms,
} from "@/lib/suppliers/catalogue";
import type { SupplierOffer } from "@/lib/suppliers/types";

const fixture = readFileSync(path.join(__dirname, "fixtures/suppliers/generic-price-list.csv"), "utf8");

describe("price list columns", () => {
  it("guesses each column from the supplier's own header words", () => {
    const { headers } = readCatalogueText(fixture);
    expect(guessMapping(headers)).toEqual({
      sku: "Item #",
      name: "Product Name",
      brand: "Brand",
      price: "Your Price",
      stock: "Qty Available",
      upc: "UPC",
      url: "Link",
    });
  });

  it("prefers 'Your price' over a plain 'Price' column, and uses each header once", () => {
    const mapping = guessMapping(["SKU", "Title", "Price", "Your Price", "Stock"]);
    expect(mapping.price).toBe("Your Price");
    expect(mapping.sku).toBe("SKU");
    expect(mapping.name).toBe("Title");
    expect(mapping.stock).toBe("Stock");
  });

  it("refuses a mapping without part number or name, or naming a missing column", () => {
    expect(mappingProblem({ name: "A" }, ["A"])).toMatch(/part number/);
    expect(mappingProblem({ sku: "A" }, ["A"])).toMatch(/part name/);
    expect(mappingProblem({ sku: "A", name: "B", price: "Gone" }, ["A", "B"])).toMatch(/Gone/);
    expect(mappingProblem({ sku: "A", name: "B" }, ["A", "B"])).toBeNull();
  });

  it("reads semicolon and tab separated lists too", () => {
    expect(readCatalogueText("SKU;Name;Price\nA1;Screen;12,50\n").rows[0]).toEqual(["A1", "Screen", "12,50"]);
    expect(readCatalogueText("SKU\tName\nA1\tScreen\n").headers).toEqual(["SKU", "Name"]);
  });
});

describe("price and stock as suppliers write them", () => {
  it.each([
    ["$1,234.50", 123450],
    ["12.4", 1240],
    ["12,50 €", 1250],
    ["1.234,50", 123450],
    ["", null],
    ["call", null],
    ["-3", null],
  ])("price %s → %s", (raw, cents) => {
    expect(parsePriceCents(raw)).toBe(cents);
  });

  it.each([
    ["120", { stockQty: 120, inStock: true }],
    ["50+", { stockQty: 50, inStock: true }],
    ["0", { stockQty: 0, inStock: false }],
    ["In stock", { stockQty: null, inStock: true }],
    ["Out of Stock", { stockQty: null, inStock: false }],
    ["Backorder", { stockQty: null, inStock: false }],
    ["", { stockQty: null, inStock: null }],
  ])("stock %s", (raw, expected) => {
    expect(parseStock(raw)).toEqual(expected);
  });
});

describe("mapCatalogue", () => {
  const table = readCatalogueText(fixture);
  const read = mapCatalogue(table, guessMapping(table.headers) as never);

  it("keeps the last row of a repeated part number (suppliers append corrections)", () => {
    const battery = read.offers.find((offer) => offer.supplierSku === "IG-1001");
    expect(battery?.priceCents).toBe(1190);
    expect(battery?.name).toMatch(/corrected/);
    expect(read.offers.filter((offer) => offer.supplierSku === "IG-1001")).toHaveLength(1);
  });

  it("skips and reports a row with no part number", () => {
    expect(read.skipped).toEqual([{ row: 5, reason: "no part number" }]);
    expect(read.rows).toBe(6);
    expect(read.offers).toHaveLength(4);
  });

  it("drops links that are not http(s)", () => {
    expect(read.offers.find((offer) => offer.supplierSku === "IG-1003")?.url).toBeNull();
    expect(read.offers.find((offer) => offer.supplierSku === "IG-1002")?.url).toBe("https://example-supplier.com/p/ig-1002");
  });

  it("reads quoted prices and word stock", () => {
    const port = read.offers.find((offer) => offer.supplierSku === "IG-1002");
    expect(port).toMatchObject({ priceCents: 875, stockQty: 0, inStock: false, brand: "Apple" });
    expect(read.offers.find((offer) => offer.supplierSku === "IG-1003")).toMatchObject({ priceCents: 610, inStock: true });
  });
});

describe("ranking search results", () => {
  const offer = (sku: string, priceCents: number | null, inStock: boolean | null): { offer: SupplierOffer } => ({
    offer: { supplierSku: sku, name: sku, brand: null, category: null, priceCents, stockQty: null, inStock, upc: null, url: null, imageUrl: null },
  });

  it("puts an exact part number first, then in stock, then cheapest", () => {
    const ranked = rankOffers(
      [offer("B", 500, false), offer("C", 900, true), offer("D", 300, true), offer("X-1", 9999, false), offer("E", 100, null)],
      "x-1",
    );
    expect(ranked.map((r) => r.offer.supplierSku)).toEqual(["X-1", "D", "C", "E", "B"]);
  });

  it("splits a query into at most six words of two letters or more", () => {
    expect(searchTerms("iPhone 13 / a screen, OLED")).toEqual(["iphone", "13", "screen", "oled"]);
  });
});
