import { describe, expect, it } from "vitest";

import { permissionAllowed } from "../src/main/permissions";

const APP = "https://repairshelper.com";

describe("browser permissions in the app window", () => {
  it("gives the shop's site the camera, microphone, notifications and clipboard-write", () => {
    expect(permissionAllowed({ permission: "media", url: `${APP}/tickets/1`, mediaTypes: ["video"] }, APP)).toBe(true);
    expect(permissionAllowed({ permission: "media", url: `${APP}/voice`, mediaTypes: ["audio", "video"] }, APP)).toBe(true);
    expect(permissionAllowed({ permission: "notifications", url: `${APP}/counter` }, APP)).toBe(true);
    expect(permissionAllowed({ permission: "clipboard-sanitized-write", url: `${APP}/counter` }, APP)).toBe(true);
  });

  it("refuses everything else, and every other site", () => {
    for (const permission of ["geolocation", "midi", "midiSysex", "pointerLock", "openExternal", "idle-detection", "clipboard-read", "display-capture", "hid", "usb", "serial", "fileSystem"]) {
      expect(permissionAllowed({ permission, url: `${APP}/counter` }, APP)).toBe(false);
    }
    expect(permissionAllowed({ permission: "media", url: "https://checkout.stripe.com/", mediaTypes: ["video"] }, APP)).toBe(false);
    expect(permissionAllowed({ permission: "notifications", url: "https://repairshelper.com.evil.example/" }, APP)).toBe(false);
    expect(permissionAllowed({ permission: "notifications", url: "file:///C:/x.html" }, APP)).toBe(false);
    expect(permissionAllowed({ permission: "notifications", url: "" }, APP)).toBe(false);
  });

  it("never allows screen capture through the media permission", () => {
    expect(permissionAllowed({ permission: "media", url: APP, mediaTypes: ["video", "screen"] }, APP)).toBe(false);
  });
});
