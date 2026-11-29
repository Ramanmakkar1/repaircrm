import { describe, expect, it } from "vitest";

import { percentProblem, priceProblem } from "@/lib/number-input";

describe("priceProblem", () => {
  it("asks for a price instead of quietly saving a blank as $0", () => {
    expect(priceProblem("", { required: true })).toBe("Enter a price. Type 0 if it's free.");
    expect(priceProblem("   ", { required: true })).toBe("Enter a price. Type 0 if it's free.");
    expect(priceProblem(null, { required: true })).toBe("Enter a price. Type 0 if it's free.");
  });

  it("lets an optional box (a product's cost) stay blank", () => {
    expect(priceProblem("")).toBeNull();
    expect(priceProblem(undefined)).toBeNull();
  });

  it("refuses words and trailing junk instead of reading the digits it can find", () => {
    for (const bad of ["abc", "12abc", "1.2.3", "12.345", ".", "1e3", "12-3", "--5"]) {
      expect(priceProblem(bad, { required: true })).toBe("Enter the price as a number, like 189.00.");
    }
    // A lone "$" is an empty box, so it asks for a price rather than a number.
    expect(priceProblem("$", { required: true })).toBe("Enter a price. Type 0 if it's free.");
    // Optional boxes still refuse junk; only blank is allowed.
    expect(priceProblem("abc")).toBe("Enter the price as a number, like 189.00.");
  });

  it("refuses a negative price unless it is a discount line", () => {
    expect(priceProblem("-50", { required: true })).toBe("Enter a price of 0 or more.");
    expect(priceProblem("-5", { required: true, allowNegative: true })).toBeNull();
    expect(priceProblem("-0", { required: true })).toBeNull();
  });

  it("accepts the ways people type money, including a deliberate free item", () => {
    for (const ok of ["0", "189", "189.00", "189.5", "$189", "1,299.99", " 45.50 ", ".99", "$ 1,000"]) {
      expect(priceProblem(ok, { required: true })).toBeNull();
    }
  });
});

describe("percentProblem", () => {
  it("lets a blank tax rate mean no tax", () => {
    expect(percentProblem("")).toBeNull();
    expect(percentProblem("  ")).toBeNull();
  });

  it("refuses words, commas and trailing junk", () => {
    for (const bad of ["abc", "8,25", "8.25abc", "8.2.5", "8%x"]) {
      expect(percentProblem(bad)).toBe("Enter the tax rate as a number, like 8.25.");
    }
  });

  it("refuses rates below 0 or above 100", () => {
    expect(percentProblem("-5")).toBe("Enter a tax rate between 0 and 100%.");
    expect(percentProblem("150")).toBe("Enter a tax rate between 0 and 100%.");
  });

  it("accepts a rate typed with or without the percent sign", () => {
    for (const ok of ["0", "8.25", "8.25%", " 13 %", "100", "8.875"]) {
      expect(percentProblem(ok)).toBeNull();
    }
  });
});
