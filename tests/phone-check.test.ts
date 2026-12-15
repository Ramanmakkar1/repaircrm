import { describe, expect, it } from "vitest";

import { phoneProblem } from "@/lib/customers/phone-check";
import { newCustomerSchema } from "@/lib/intake";
import { readQuickCustomer } from "@/lib/customers/quick-add";

describe("phoneProblem", () => {
  it("accepts the ways people really type numbers, and a blank box", () => {
    for (const ok of ["", "(512) 555-0178", "512.555.0178", "+44 20 7946 0958", "555-0178", "555-0178 ext 12", "5125550178 x3"]) {
      expect(phoneProblem(ok)).toBeNull();
    }
  });

  it("refuses too few digits, saying how many were typed", () => {
    expect(phoneProblem("12")).toBe("Check the phone number. It needs at least 7 digits (2 so far).");
  });

  it("refuses words and too many digits", () => {
    expect(phoneProblem("n/a")).toBe("Check the phone number. Use digits, like (512) 555-0178.");
    expect(phoneProblem("1".repeat(25))).toBe("Check the phone number. It has too many digits.");
  });
});

describe("check-in and quick-add use the same rule", () => {
  it("check-in puts the problem on the phone field", () => {
    const parsed = newCustomerSchema.safeParse({ name: "Sam", email: "", phone: "123" });
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0]).toMatchObject({ path: ["phone"], message: "Check the customer’s phone number. It needs at least 7 digits (3 so far)." });
    expect(newCustomerSchema.safeParse({ name: "Sam", email: "", phone: "780-555-0142" }).success).toBe(true);
  });

  it("an invoice or quote's new customer is refused with a sentence", () => {
    const form = new FormData();
    form.set("customerId", "new");
    form.set("newCustomerName", "Sam");
    form.set("newCustomerPhone", "99");
    expect(readQuickCustomer(form)).toEqual({ ok: false, error: "Check the new customer's phone number. It needs at least 7 digits (2 so far)." });
  });
});
