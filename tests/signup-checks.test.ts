import { describe, expect, it } from "vitest";
import { checkSignup, fieldForServerError } from "@/app/(auth)/signup/signup-checks";
import { nameFromEmail, signupSchema } from "@/lib/auth";

const ok = { shopName: "Downtown Device Repair", email: "alex@shop.com", password: "correct horse" };

describe("create-a-shop checks", () => {
  it("passes what the server accepts", () => {
    expect(checkSignup(ok)).toEqual({});
    expect(signupSchema.safeParse(ok).success).toBe(true);
  });
  it("explains every empty field in words, under that field", () => {
    const errors = checkSignup({ shopName: "", email: "", password: "" });
    expect(Object.keys(errors).sort()).toEqual(["email", "password", "shopName"]);
    for (const message of Object.values(errors)) expect(message).toMatch(/^[A-Z].+\.$/);
  });
  it("catches what the server would refuse", () => {
    expect(checkSignup({ ...ok, email: "alex@shop" }).email).toMatch(/you@shop\.com/);
    expect(checkSignup({ ...ok, password: "short" }).password).toContain("5 so far");
    expect(signupSchema.safeParse({ ...ok, password: "short" }).success).toBe(false);
  });
  it("asks only shop name, email and password; the owner's name waits for setup", () => {
    expect(signupSchema.safeParse(ok).success).toBe(true);
    expect(nameFromEmail("alex.rivera@shop.com")).toBe("Alex Rivera");
    expect(nameFromEmail("x@shop.com")).toBe("Shop owner");
  });
  it("puts a server refusal under its field", () => {
    expect(fieldForServerError("An account with that email already exists.")).toBe("email");
    expect(fieldForServerError("Password must be at least 8 characters")).toBe("password");
    expect(fieldForServerError("Something else")).toBeUndefined();
  });
});

describe("sign-in checks", async () => {
  const { checkLogin } = await import("@/app/(auth)/login/login-form");
  it("says what is missing under the field", () => {
    expect(checkLogin("", "")).toEqual({ email: "Enter the email you signed up with.", password: "Enter your password." });
    expect(checkLogin("alex@shop", "x").email).toMatch(/incomplete/);
    expect(checkLogin("alex@shop.com", "x")).toEqual({});
  });
});
