import { describe, expect, it } from "vitest";

import { checkNewPassword } from "@/app/(auth)/new-password-checks";

describe("checkNewPassword", () => {
  it("asks for a password, then for eight characters, counting what was typed", () => {
    expect(checkNewPassword("", "")).toEqual({ password: "Choose a password of at least 8 characters." });
    expect(checkNewPassword("abc", "abc")).toEqual({ password: "Use at least 8 characters (3 so far)." });
  });

  it("puts a missing or different confirmation under the second box", () => {
    expect(checkNewPassword("long-enough", "")).toEqual({ confirm: "Type the same password again." });
    expect(checkNewPassword("long-enough", "long-enougH")).toEqual({ confirm: "The two passwords don't match. Type it again." });
  });

  it("passes a matching password of eight or more", () => {
    expect(checkNewPassword("long-enough", "long-enough")).toEqual({});
  });
});
