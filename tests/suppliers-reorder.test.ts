import { describe, expect, it } from "vitest";

import { groupReorder, planReorder, type ReorderOffer, type ReorderProduct } from "@/lib/suppliers/reorder";
import type { SupplierOffer } from "@/lib/suppliers/types";

const MS = { id: "v_ms", name: "MobileSentrix", active: true };

function product(partial: Partial<ReorderProduct> & { id: string }): ReorderProduct {
  return {
    name: partial.id,
    sku: null,
    upc: null,
    vendorSku: null,
    vendorId: null,
    vendor: null,
    stockQty: 1,
    lowStockAt: 3,
    reorderQty: 5,
    costCents: 1000,
    ...partial,
  };
}

function offer(vendorId: string, vendorName: string, sku: string, priceCents: number, inStock: boolean | null, upc: string | null = null): ReorderOffer {
  const o: SupplierOffer = { supplierSku: sku, name: sku, brand: null, category: null, priceCents, stockQty: null, inStock, upc, url: null, imageUrl: null };
  return { vendorId, vendorName, offer: o };
}

describe("planReorder", () => {
  const products = [
    // Own supplier lists it in stock: stays with its own supplier even if dearer.
    product({ id: "p_screen", vendorId: "v_ms", vendor: MS, vendorSku: "MS-1" }),
    // Own supplier is out: the cheapest in-stock other supplier wins.
    product({ id: "p_battery", vendorId: "v_ms", vendor: MS, vendorSku: "MS-2", sku: "BAT-13" }),
    // Matched only by barcode, no supplier of its own.
    product({ id: "p_port", upc: "0001" }),
    // Nobody lists it and it has no supplier.
    product({ id: "p_orphan" }),
    // Already coming on an open order.
    product({ id: "p_coming", vendorId: "v_ms", vendor: MS }),
  ];
  const offers = [
    offer("v_ms", "MobileSentrix", "MS-1", 2000, true),
    offer("v_ig", "Injured Gadgets", "MS-1", 1500, true), // same text SKU at another vendor does NOT match the vendorSku rule
    offer("v_ms", "MobileSentrix", "MS-2", 900, false),
    offer("v_ig", "Injured Gadgets", "BAT-13", 1100, true),
    offer("v_any", "Parts Co", "BAT-13", 1050, null),
    offer("v_ig", "Injured Gadgets", "PORT-X", 300, true, "0001"),
  ];
  const plan = planReorder(products, offers, [{ productId: "p_coming", quantity: 2, receivedQty: 0 }]);
  const item = (id: string) => plan.items.find((i) => i.productId === id)!;

  it("leaves out what is already on order, and counts it", () => {
    expect(plan.alreadyOrdered).toBe(1);
    expect(plan.items.map((i) => i.productId)).not.toContain("p_coming");
  });

  it("keeps a product with its own supplier when that supplier has it", () => {
    expect(item("p_screen").chosenVendorId).toBe("v_ms");
    expect(item("p_screen").options.map((o) => o.vendorId)).toEqual(["v_ms"]);
  });

  it("moves to the cheapest supplier with it in stock when its own is out", () => {
    expect(item("p_battery").options.map((o) => o.vendorId)).toEqual(["v_ms", "v_any", "v_ig"]);
    expect(item("p_battery").chosenVendorId).toBe("v_ig");
  });

  it("matches by barcode, and offers nothing it cannot back up", () => {
    expect(item("p_port").chosenVendorId).toBe("v_ig");
    expect(item("p_port").options[0]).toMatchObject({ supplierSku: "PORT-X", unitCostCents: 300 });
    expect(item("p_orphan").options).toEqual([]);
    expect(item("p_orphan").chosenVendorId).toBeNull();
  });

  it("uses the product's reorder quantity", () => {
    expect(item("p_screen").quantity).toBe(5);
  });
});

describe("groupReorder (the PO generation step)", () => {
  const plan = planReorder(
    [
      product({ id: "a", vendorId: "v_ms", vendor: MS, vendorSku: "MS-A" }),
      product({ id: "b", vendorId: "v_ms", vendor: MS, vendorSku: "MS-B" }),
      product({ id: "c", sku: "IG-C" }),
    ],
    [
      offer("v_ms", "MobileSentrix", "MS-A", 1000, true),
      offer("v_ms", "MobileSentrix", "MS-B", 2500, true),
      offer("v_ig", "Injured Gadgets", "IG-C", 400, true),
    ],
    [],
  );

  it("groups lines by supplier with the supplier's SKU and today's price", () => {
    const groups = groupReorder(
      plan.items,
      new Map([
        ["a", { vendorId: "v_ms", quantity: 2 }],
        ["b", { vendorId: "v_ms", quantity: 1 }],
        ["c", { vendorId: "v_ig", quantity: 3 }],
      ]),
    );
    expect(groups).toEqual([
      { vendorId: "v_ig", vendorName: "Injured Gadgets", lines: [{ productId: "c", description: "c", quantity: 3, unitCostCents: 400, supplierSku: "IG-C" }] },
      {
        vendorId: "v_ms",
        vendorName: "MobileSentrix",
        lines: [
          { productId: "a", description: "a", quantity: 2, unitCostCents: 1000, supplierSku: "MS-A" },
          { productId: "b", description: "b", quantity: 1, unitCostCents: 2500, supplierSku: "MS-B" },
        ],
      },
    ]);
  });

  it("ignores a posted supplier that is not one of the product's options, a skip, and silly quantities", () => {
    const groups = groupReorder(
      plan.items,
      new Map([
        ["a", { vendorId: "v_someone_elses", quantity: 2 }],
        ["b", { vendorId: null, quantity: 1 }],
        ["c", { vendorId: "v_ig", quantity: 0 }],
        ["not-low", { vendorId: "v_ms", quantity: 1 }],
      ]),
    );
    expect(groups).toEqual([]);
  });
});
