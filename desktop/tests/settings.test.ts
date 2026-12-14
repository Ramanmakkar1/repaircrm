import { describe, expect, it } from "vitest";

import { restoreBounds } from "../src/main/window-state";
import { applySettingsPatch, clampZoom, DEFAULT_SETTINGS, parseStoredSettings } from "../src/shared/settings";

describe("settings from screens", () => {
  it("takes known fields of the right type", () => {
    const next = applySettingsPatch(DEFAULT_SETTINGS, {
      printers: { receipt: "EPSON TM-T88V Receipt", label: null },
      autoPrint: { receipt: true },
      drawer: { enabled: true, afterReceipt: true, pin: 5 },
      launchAtLogin: true,
      updates: { channel: "beta" },
    });
    expect(next.printers).toMatchObject({ receipt: "EPSON TM-T88V Receipt", label: null });
    expect(next.autoPrint.receipt).toBe(true);
    expect(next.drawer).toEqual({ enabled: true, afterReceipt: true, pin: 5 });
    expect(next.launchAtLogin).toBe(true);
    expect(next.updates.channel).toBe("beta");
    expect(DEFAULT_SETTINGS.printers.receipt).toBeNull(); // the defaults were not changed
  });

  it("drops what is wrong or not a screen's to change", () => {
    const next = applySettingsPatch(DEFAULT_SETTINGS, JSON.parse(`{
      "printers": { "receipt": "bad\\nname", "document": 5, "raw": "x" },
      "autoPrint": { "label": true, "receipt": "yes" },
      "drawer": { "pin": 3, "enabled": "true" },
      "updates": { "channel": "nightly" },
      "zoom": 9,
      "mainWindow": { "x": 0, "y": 0, "width": 5000, "height": 5000, "maximized": true },
      "__proto__": { "polluted": true }
    }`));
    expect(next).toEqual(DEFAULT_SETTINGS);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(applySettingsPatch(DEFAULT_SETTINGS, "nope")).toEqual(DEFAULT_SETTINGS);
  });

  it("reads a damaged settings file as defaults, keeping what is valid", () => {
    expect(parseStoredSettings(null)).toEqual(DEFAULT_SETTINGS);
    const stored = parseStoredSettings({
      zoom: 1.25,
      closeToTray: false,
      mainWindow: { x: 10, y: 20, width: 1400, height: 900, maximized: true },
      diagnosticsWindow: { width: "big" },
    });
    expect(stored.zoom).toBe(1.25);
    expect(stored.closeToTray).toBe(false);
    expect(stored.mainWindow).toEqual({ x: 10, y: 20, width: 1400, height: 900, maximized: true });
    expect(stored.diagnosticsWindow).toBeNull();
    expect(clampZoom(9)).toBe(2);
    expect(clampZoom(0.1)).toBe(0.5);
    expect(clampZoom(Number.NaN)).toBe(1);
  });
});

describe("where windows reopen", () => {
  const defaults = { width: 1366, height: 860, minWidth: 1024, minHeight: 700 };
  const laptop = { x: 0, y: 0, width: 1920, height: 1040 };
  const second = { x: 1920, y: 0, width: 2560, height: 1400 };

  it("reopens where it was when that screen is still there", () => {
    expect(restoreBounds({ x: 2000, y: 50, width: 1500, height: 1000, maximized: false }, [laptop, second], defaults)).toEqual({
      x: 2000,
      y: 50,
      width: 1500,
      height: 1000,
      maximized: false,
    });
  });

  it("comes back to the main screen when its monitor was unplugged", () => {
    const b = restoreBounds({ x: 2000, y: 50, width: 1500, height: 1000, maximized: true }, [laptop], defaults);
    expect(b).toEqual({ x: 277, y: 90, width: 1366, height: 860, maximized: true });
  });

  it("never opens larger than the screen, nor smaller than the minimum", () => {
    const small = { x: 0, y: 0, width: 1280, height: 680 };
    expect(restoreBounds(null, [small], defaults)).toMatchObject({ width: 1280, height: 680 });
    expect(restoreBounds({ x: 10, y: 10, width: 300, height: 300, maximized: false }, [laptop], defaults)).toMatchObject({ width: 1024, height: 700 });
  });
});
