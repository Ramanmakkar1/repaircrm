import { afterEach, describe, expect, it, vi } from "vitest";
import { focusRaisesKeyboard } from "@/lib/touch-only";

const screen = (...matches: string[]) =>
  vi.stubGlobal("window", { matchMedia: (query: string) => ({ matches: matches.includes(query) }) });
const COARSE = "(pointer: coarse)", NARROW = "(max-width: 47.99rem)", FINE = "(any-pointer: fine)";

describe("moving the cursor for the next scan", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("is skipped where it would raise a keyboard, and kept at a computer", () => {
    screen(COARSE, NARROW);
    expect(focusRaisesKeyboard()).toBe(true);
    screen(COARSE, NARROW, FINE); // a phone with a stylus
    expect(focusRaisesKeyboard()).toBe(true);
    screen(COARSE);
    expect(focusRaisesKeyboard()).toBe(true);
    screen(COARSE, FINE); // a tablet with a mouse
    expect(focusRaisesKeyboard()).toBe(false);
    screen(FINE);
    expect(focusRaisesKeyboard()).toBe(false);
  });
});
