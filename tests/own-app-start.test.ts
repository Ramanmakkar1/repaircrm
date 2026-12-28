import { describe, expect, it } from "vitest";

import { isOwnAppUserAgent } from "@/lib/native-app";

/** app/page.tsx sends these to Sign in and app/(auth)/layout.tsx drops the website links for them. */
describe("which visitors are inside one of our own apps", () => {
  it.each([
    ["Mozilla/5.0 (iPhone) RepairsHelperApp/1.0 ios", true],
    ["Mozilla/5.0 (Linux; Android 15) RepairsHelperApp/1.0 push-off", true],
    ["Mozilla/5.0 (Windows NT 10.0) Chrome/140 RepairsHelperDesktop/0.2.0", true],
    ["Mozilla/5.0 (Macintosh) Chrome/140", false],
    ["NotRepairsHelperApp/1.0", false],
    [null, false],
  ])("%s -> %s", (userAgent, expected) => {
    expect(isOwnAppUserAgent(userAgent)).toBe(expected);
  });
});
