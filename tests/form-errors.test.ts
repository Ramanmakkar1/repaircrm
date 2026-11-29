import { describe, expect, it } from "vitest";
import { z } from "zod";

import { fieldErrorsOf, firstIssueMessage, plainErrorMessage, plainIssueMessage } from "@/lib/form-errors";

/** Every message a person could read, never zod's or Prisma's own English. */
const TECHNICAL = /Invalid input|Too (big|small)|expected|received|NaN|undefined|prisma|P2002|constraint|>=|<=/i;

function issueOf(schema: z.ZodTypeAny, input: unknown) {
  const result = schema.safeParse(input);
  if (result.success) throw new Error("expected a failure");
  return result.error;
}

describe("plain form errors", () => {
  it("turns zod's built-in English into a sentence that says what to do", () => {
    const cases: [z.ZodTypeAny, unknown, string][] = [
      [z.object({ name: z.string().min(1) }), { name: "" }, "Fill this in."],
      [z.object({ notes: z.string().max(5) }), { notes: "far too long" }, "Keep it to 5 characters or fewer."],
      [z.object({ priceCents: z.number() }), { priceCents: Number.NaN }, "Enter a number, like 5."],
      [z.object({ quantity: z.number().int() }), { quantity: 2.5 }, "Use a whole number, like 5."],
      [z.object({ quantity: z.number().min(1) }), { quantity: 0 }, "Enter 1 or more."],
      [z.object({ email: z.union([z.email(), z.literal("")]) }), { email: "dana@" }, "Enter a full email address, like name@example.com."],
      [z.object({ lines: z.array(z.string()).min(1) }), { lines: [] }, "Add at least one."],
    ];
    for (const [schema, input, plain] of cases) {
      const message = plainIssueMessage(issueOf(schema, input).issues[0]);
      expect(message).toBe(plain);
      expect(message).not.toMatch(TECHNICAL);
    }
  });

  it("keeps a message the schema wrote on purpose", () => {
    const error = issueOf(z.object({ name: z.string().min(1, "Give the product a name.") }), { name: "" });
    expect(plainIssueMessage(error.issues[0])).toBe("Give the product a name.");
    expect(firstIssueMessage(error)).toBe("Give the product a name.");
  });

  it("names the field when the message is read away from it, and never a raw key", () => {
    expect(firstIssueMessage(issueOf(z.object({ unitPriceCents: z.number() }), { unitPriceCents: Number.NaN }))).toBe("Price: enter a number, like 5.");
    expect(firstIssueMessage(issueOf(z.object({ zzzInternal: z.string().min(1) }), { zzzInternal: "" }))).toBe("Fill this in.");
  });

  it("maps field errors to the form's own names", () => {
    const error = issueOf(z.object({ priceCents: z.number().min(0) }), { priceCents: -1 });
    expect(fieldErrorsOf(error, { priceCents: "price" })).toEqual({ price: "Enter 0 or more." });
  });

  it("passes our own sentences through and hides database and library text", () => {
    expect(plainErrorMessage(new Error("That would refund more than was paid."), "Could not refund.")).toBe("That would refund more than was paid.");
    expect(plainErrorMessage(new Error("Invalid `prisma.product.create()` invocation: Unique constraint failed on the fields: (`sku`)"), "Could not save.")).toBe("Could not save.");
    expect(plainErrorMessage(new TypeError("Cannot read properties of undefined (reading 'id')"), "Could not save.")).toBe("Could not save.");
    expect(plainErrorMessage("boom", "Could not save.")).toBe("Could not save.");
  });
});
