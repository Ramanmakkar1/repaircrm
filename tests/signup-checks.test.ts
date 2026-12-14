import { describe, expect, it } from "vitest";
import { checkSignup, fieldForServerError } from "@/app/(auth)/signup/signup-checks";
import { signupSchema } from "@/lib/auth";

const ok = { shopName: "Downtown Device Repair", name: "Alex Rivera", email: "alex@shop.com", password: "correct horse" };

describe("create-a-shop checks", () => {
  it("passes what the server accepts", () => {
    expect(checkSignup(ok)).toEqual({});
    expect(signupSchema.safeParse(ok).success).toBe(true);
  });
  it("explains every empty field in words, under that field", () => {
    const errors = checkSignup({ shopName: "", name: " ", email: "", password: "" });
    expect(Object.keys(errors).sort()).toEqual(["email", "name", "password", "shopName"]);
    for (const message of Object.values(errors)) expect(message).toMatch(/^[A-Z].+\.$/);
  });
  it("catches what the server would refuse", () => {
    expect(checkSignup({ ...ok, email: "alex@shop" }).email).toMatch(/you@shop\.com/);
    expect(checkSignup({ ...ok, password: "short" }).password).toContain("5 so far");
    expect(signupSchema.safeParse({ ...ok, password: "short" }).success).toBe(false);
  });
  it("puts a server refusal under its field", () => {
    expect(fieldForServerError("An account with that email already exists.")).toBe("email");
    expect(fieldForServerError("Password must be at least 8 characters")).toBe("password");
    expect(fieldForServerError("Something else")).toBeUndefined();
  });
});
