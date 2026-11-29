import { describe, expect, it } from "vitest";

import { chargePriceProblem } from "@/components/tickets/charge-price";

describe("chargePriceProblem (Add charge → Unit price)", () => {
  it("asks for a price instead of quietly saving a blank as $0", () => {
    expect(chargePriceProblem("")).toBe("Enter a price. Type 0 if this line is free.");
    expect(chargePriceProblem("   ")).toBe("Enter a price. Type 0 if this line is free.");
  });

  it("asks for a number when the box holds words", () => {
    expect(chargePriceProblem("abc")).toBe("Enter the price as a number, like 189.00.");
    expect(chargePriceProblem("12.3.4")).toBe("Enter the price as a number, like 189.00.");
  });

  it("accepts the ways people type money, including a deliberate free line", () => {
    for (const ok of ["0", "189", "189.00", "$189", "1,299.99", " 45.5 ", ".99", "-10"]) {
      expect(chargePriceProblem(ok)).toBeNull();
    }
  });
});
