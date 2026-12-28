import { describe, expect, it } from "vitest";

import { isLightColour } from "@/components/native/top-bar";

describe("the status bar text follows the top of the page", () => {
  it("is light on Home's blue and in Dark, dark on white", () => {
    expect(isLightColour("rgb(27, 70, 180)")).toBe(false);
    expect(isLightColour("rgb(21, 23, 28)")).toBe(false);
    expect(isLightColour("rgb(255, 255, 255)")).toBe(true);
  });

  it("reads an unreadable colour as white", () => {
    expect(isLightColour("")).toBe(true);
  });
});
