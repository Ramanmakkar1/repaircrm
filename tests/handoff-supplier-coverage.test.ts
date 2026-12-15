import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));
const { coverageLine } = await import("@/lib/suppliers/service");

describe("Find a part names every supplier it cannot search live (QA hand-off 10)", () => {
  it("says MobileSentrix needs API keys, and what it searches meanwhile", () => {
    expect(coverageLine({ vendorName: "MobileSentrix", hasApi: true, live: false, priceListRows: 0 })).toEqual({
      vendorName: "MobileSentrix",
      message: "add API keys to search live, or import a price list.",
    });
    expect(coverageLine({ vendorName: "MobileSentrix", hasApi: true, live: false, priceListRows: 120 })?.message).toBe(
      "searched from your price list. Add API keys to search live.",
    );
  });

  it("says nothing for a supplier that searches live", () => {
    expect(coverageLine({ vendorName: "MobileSentrix", hasApi: true, live: true, priceListRows: 0 })).toBeNull();
  });

  it("asks for a price list from a price-list supplier that has none, and is quiet once it has one", () => {
    expect(coverageLine({ vendorName: "Injured Gadgets", hasApi: false, live: false, priceListRows: 0 })?.message).toBe("import a price list to search it.");
    expect(coverageLine({ vendorName: "Injured Gadgets", hasApi: false, live: false, priceListRows: 4 })).toBeNull();
  });
});
