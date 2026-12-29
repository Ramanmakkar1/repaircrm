import { describe, expect, it } from "vitest";
import { directionOf, pullDistance } from "@/components/shell/app-motion";

const inside = (...selectors: string[]) => ({ closest: (selector: string) => (selectors.includes(selector) ? {} : null) }) as unknown as Element;

describe("app movement on a phone", () => {
  it("knows deeper, back and a tab switch apart", () => {
    expect(directionOf(inside("[data-phone-tabs]"))).toBe("tab");
    expect(directionOf(inside("[data-nav-back]"))).toBe("back");
    expect(directionOf(inside())).toBe("forward");
    expect(directionOf(null)).toBe("forward");
  });
  it("follows the finger at half speed and stops", () => {
    expect(pullDistance(-20)).toBe(0);
    expect(pullDistance(60)).toBe(30);
    expect(pullDistance(1000)).toBe(96);
  });
});
