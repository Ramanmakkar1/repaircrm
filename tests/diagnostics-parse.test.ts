import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { androidReadings, capacityMah, parseDf, parseWmSize, type RawAndroidOutput } from "@/lib/diagnostics/android";
import {
  batteryHealthPct,
  evaluateReadings,
  maskIdentifier,
  overallStatus,
  readingFacts,
  staffChecksFor,
  summarize,
} from "@/lib/diagnostics/evaluate";
import { iosReadings, iphoneName, ratedCycles, type RawIosOutput } from "@/lib/diagnostics/ios";
import { parseColonLines, parseGetprop, parsePlist } from "@/lib/diagnostics/parse";
import { readingsSchema } from "@/lib/diagnostics/schema";
import { emptyReadings, type DiagnosticCheck } from "@/lib/diagnostics/types";

/**
 * USB diagnostics: real-shaped tool output (tests/fixtures/diagnostics) ->
 * readings -> pass / warn / fail / unknown. The fixtures are what
 * libimobiledevice and adb print; the PC app's mock mode replays the same
 * files, so what is tested here is what the counter sees.
 */

const fixture = (name: string) =>
  readFileSync(fileURLToPath(new URL(`./fixtures/diagnostics/${name}`, import.meta.url)), "utf8");

const NOW = new Date("2026-12-14T12:00:00Z");

function byId(checks: DiagnosticCheck[], id: string): DiagnosticCheck {
  const found = checks.find((c) => c.id === id);
  if (!found) throw new Error(`no check ${id}; have ${checks.map((c) => c.id).join(", ")}`);
  return found;
}

const iosRaw = (over: Partial<RawIosOutput> = {}): RawIosOutput => ({
  info: fixture("ios-ideviceinfo.txt"),
  diskUsage: fixture("ios-disk-usage.txt"),
  batteryDomain: fixture("ios-battery-domain.txt"),
  batteryIoreg: fixture("ios-battery-ioreg.xml"),
  ...over,
});

const androidRaw = (over: Partial<RawAndroidOutput> = {}): RawAndroidOutput => ({
  adbSerial: "28131FDH2000AB",
  getprop: fixture("android-getprop.txt"),
  dumpsysBattery: fixture("android-dumpsys-battery.txt"),
  chargeFull: "3712000\n",
  chargeFullDesign: "4355000\n",
  cycleCount: "431\n",
  df: fixture("android-df.txt"),
  wmSize: fixture("android-wm-size.txt"),
  wmDensity: fixture("android-wm-density.txt"),
  features: fixture("android-features.txt"),
  cameraDump: fixture("android-camera.txt"),
  whichSu: "",
  wifiOn: "1\n",
  bluetoothOn: "0\n",
  ...over,
});

describe("text parsers", () => {
  it("reads ideviceinfo and dumpsys key: value lines, keeping the first of a repeated key", () => {
    expect(parseColonLines("A: 1\n  B: two words\nA: 3\nno colon here")).toEqual({ A: "1", B: "two words" });
    expect(parseColonLines(null)).toEqual({});
  });

  it("reads getprop's bracketed pairs", () => {
    expect(parseGetprop("[ro.product.model]: [Pixel 7]\n[empty]: []\njunk")).toEqual({ "ro.product.model": "Pixel 7", empty: "" });
  });

  it("reads an XML plist: nested dicts, integers, strings and booleans", () => {
    const plist = parsePlist(fixture("ios-battery-ioreg.xml")) as Record<string, Record<string, unknown>>;
    const entry = plist.IORegistry;
    expect(entry.DesignCapacity).toBe(3227);
    expect(entry.IsCharging).toBe(true);
    expect((entry.BatteryData as Record<string, unknown>).CycleCount).toBe(612);
    expect(entry.Serial).toBe("F5D1234ABCD");
  });

  it("returns null for empty or non-plist text instead of throwing", () => {
    expect(parsePlist("")).toBeNull();
    expect(parsePlist("ERROR: Could not connect to lockdownd")).toBeNull();
  });

  it("parses df, wm size and capacity files, and ignores permission errors", () => {
    expect(parseDf(fixture("android-df.txt"))).toEqual({ totalBytes: 118835060 * 1024, freeBytes: 4702036 * 1024 });
    expect(parseDf("df: /data: Permission denied")).toEqual({ totalBytes: null, freeBytes: null });
    expect(parseWmSize("Physical size: 1080x2400\nOverride size: 720x1600")).toEqual({ widthPx: 720, heightPx: 1600 });
    expect(capacityMah("4355000")).toBe(4355);
    expect(capacityMah("4355")).toBe(4355);
    expect(capacityMah("cat: /sys/class/power_supply/battery/charge_full: Permission denied")).toBeNull();
    expect(capacityMah("")).toBeNull();
  });
});

describe("iPhone", () => {
  it("reads identity, battery, storage and activation from ideviceinfo + ioreg", () => {
    const r = iosReadings(iosRaw());
    expect(r.identity).toEqual({
      make: "Apple",
      model: "iPhone 13",
      modelCode: "iPhone14,5",
      osVersion: "18.3.1",
      serial: "F2LXK1ABCD12",
      imei: "356789012345678",
    });
    expect(r.battery).toMatchObject({
      designCapacityMah: 3227,
      fullChargeCapacityMah: 2710,
      cycleCount: 612,
      temperatureC: 30.12,
      voltageMv: 4112,
      levelPct: 76,
      charging: true,
    });
    expect(r.storage).toEqual({ totalBytes: 128000000000, freeBytes: 23666504704 });
    expect(r.security.activated).toBe(true);
    // Parts history is not readable over USB: never guessed.
    expect(r.parts).toEqual({ battery: "unknown", display: "unknown", camera: "unknown" });
  });

  it("turns the readings into honest statuses", () => {
    const checks = evaluateReadings(iosReadings(iosRaw()), NOW);
    expect(batteryHealthPct(iosReadings(iosRaw()))).toBe(84);
    expect(byId(checks, "battery.health")).toMatchObject({ status: "warn", value: "84%" });
    // iPhone 13 is rated for 500 cycles.
    expect(byId(checks, "battery.cycles")).toMatchObject({ status: "warn", value: "612 cycles" });
    expect(byId(checks, "battery.temperature").status).toBe("pass");
    expect(byId(checks, "storage.free").status).toBe("pass");
    expect(byId(checks, "security.activation").status).toBe("pass");
    for (const part of ["parts.battery", "parts.display", "parts.camera"]) {
      const check = byId(checks, part);
      expect(check.status).toBe("unknown");
      expect(check.detail).toContain("Parts and Service History");
    }
    // No Android-only checks on an iPhone.
    expect(checks.some((c) => c.id === "security.root")).toBe(false);
  });

  it("handles the older root-level plist where MaxCapacity is in mAh: worn, hot battery fails", () => {
    const r = iosReadings(iosRaw({ batteryIoreg: fixture("ios-battery-ioreg-old.xml"), info: "ProductType: iPhone10,4\nProductVersion: 16.7.10\nActivationState: Unactivated" }));
    expect(r.battery.fullChargeCapacityMah).toBe(1400);
    expect(r.identity.model).toBe("iPhone 8");
    expect(r.identity.imei).toBeNull();
    const checks = evaluateReadings(r, NOW);
    const health = byId(checks, "battery.health");
    expect(health.status).toBe("fail");
    expect(health.detail).toMatch(/^Battery should be replaced/);
    expect(byId(checks, "battery.temperature").status).toBe("fail");
    expect(byId(checks, "security.activation").status).toBe("warn");
    expect(r.notes.some((n) => n.includes("IMEI"))).toBe(true);
  });

  it("says unknown, not pass, when the phone would not talk (locked or untrusted)", () => {
    const r = iosReadings({ info: null, diskUsage: null, batteryDomain: null, batteryIoreg: "ERROR: could not connect" });
    const checks = evaluateReadings(r, NOW);
    for (const id of ["battery.health", "battery.cycles", "battery.temperature", "storage.free", "security.activation"]) {
      expect(byId(checks, id).status, id).toBe("unknown");
    }
    expect(r.notes.length).toBeGreaterThan(0);
  });

  it("knows Apple's rated cycles and model names", () => {
    expect(ratedCycles("iPhone14,5")).toBe(500);
    expect(ratedCycles("iPhone15,4")).toBe(1000);
    expect(ratedCycles("iPhone16,2")).toBe(1000);
    expect(iphoneName("iPhone99,1")).toBeNull();
  });
});

describe("Android", () => {
  it("reads identity, battery, storage, screen, security and hardware", () => {
    const r = androidReadings(androidRaw());
    expect(r.identity).toEqual({
      make: "Google",
      model: "Pixel 7",
      modelCode: "Pixel 7",
      osVersion: "14",
      serial: "28131FDH2000AB",
      imei: null,
    });
    expect(r.battery).toMatchObject({
      levelPct: 85,
      temperatureC: 29,
      voltageMv: 4210,
      charging: true,
      androidHealth: "good",
      designCapacityMah: 4355,
      fullChargeCapacityMah: 3712,
      cycleCount: 431,
    });
    expect(r.display).toEqual({ widthPx: 1080, heightPx: 2400, densityDpi: 420 });
    expect(r.security).toEqual({ activated: null, rootHints: [], bootloaderUnlocked: false, securityPatch: "2024-05-05" });
    expect(r.hardware).toMatchObject({ cameraCount: 3, hasCameraFeature: true, wifiOn: true, bluetoothOn: false });
    expect(r.hardware.sensors).toEqual(expect.arrayContaining(["Accelerometer", "Gyroscope", "Proximity", "Fingerprint reader"]));
    // The IMEI is never readable over adb on modern Android: say so.
    expect(r.notes.join(" ")).toContain("*#06#");
  });

  it("evaluates: 85% battery passes, low storage and an old patch warn, screen swap is not detectable", () => {
    const checks = evaluateReadings(androidReadings(androidRaw()), NOW);
    expect(byId(checks, "battery.health")).toMatchObject({ status: "pass", value: "85%" });
    expect(byId(checks, "battery.condition")).toMatchObject({ status: "pass", value: "Good" });
    expect(byId(checks, "battery.cycles").status).toBe("pass");
    expect(byId(checks, "storage.free").status).toBe("warn");
    expect(byId(checks, "security.patch").status).toBe("warn");
    expect(byId(checks, "security.root").status).toBe("pass");
    expect(byId(checks, "security.bootloader").status).toBe("pass");
    expect(byId(checks, "hardware.cameras")).toMatchObject({ status: "pass", value: "3 found" });
    expect(byId(checks, "display.replaced")).toMatchObject({ status: "unknown", value: "Not detectable on this device" });
  });

  it("flags a dead battery, root, an unlocked bootloader and missing cameras", () => {
    const raw = androidRaw({
      dumpsysBattery: fixture("android-dumpsys-battery.txt").replace("health: 2", "health: 4").replace("temperature: 290", "temperature: 471"),
      chargeFull: "3100000",
      getprop: fixture("android-getprop.txt")
        .replace("[ro.boot.verifiedbootstate]: [green]", "[ro.boot.verifiedbootstate]: [orange]")
        .replace("[ro.build.tags]: [release-keys]", "[ro.build.tags]: [test-keys]"),
      whichSu: "/system/xbin/su\n",
      cameraDump: "Number of camera devices: 0",
    });
    const checks = evaluateReadings(androidReadings(raw), NOW);
    expect(byId(checks, "battery.health")).toMatchObject({ status: "fail", value: "71%" });
    expect(byId(checks, "battery.condition").status).toBe("fail");
    expect(byId(checks, "battery.temperature").status).toBe("fail");
    expect(byId(checks, "security.root").status).toBe("warn");
    expect(byId(checks, "security.root").detail).toContain("su");
    expect(byId(checks, "security.bootloader")).toMatchObject({ status: "warn", value: "Unlocked" });
    expect(byId(checks, "hardware.cameras").status).toBe("fail");
  });

  it("is honest when the phone hides its battery capacity", () => {
    const r = androidReadings(androidRaw({ chargeFull: "cat: Permission denied", chargeFullDesign: null, cycleCount: null }));
    const checks = evaluateReadings(r, NOW);
    expect(byId(checks, "battery.health").status).toBe("unknown");
    expect(byId(checks, "battery.cycles").status).toBe("unknown");
    expect(r.notes.join(" ")).toContain("battery capacity");
  });
});

describe("summary, facts, staff checks and privacy", () => {
  it("counts automatic and manual checks; a fail anywhere is the verdict", () => {
    const checks = evaluateReadings(iosReadings(iosRaw()), NOW);
    const summary = summarize(checks, [
      { id: "touch", label: "Touch", result: "pass", note: null },
      { id: "speaker", label: "Speaker", result: "fail", note: "crackles" },
      { id: "buttons", label: "Buttons", result: "not_checked", note: null },
    ]);
    expect(summary.fail).toBe(1);
    expect(summary.pass + summary.warn + summary.fail + summary.unknown).toBe(checks.length + 2);
    expect(overallStatus(summary)).toBe("fail");
    expect(overallStatus({ pass: 3, warn: 0, fail: 0, unknown: 2 })).toBe("pass");
    expect(overallStatus({ pass: 0, warn: 0, fail: 0, unknown: 2 })).toBe("unknown");
  });

  it("never puts the serial or IMEI into checks or facts (they reach the portal)", () => {
    for (const r of [iosReadings(iosRaw()), androidReadings(androidRaw())]) {
      const text = JSON.stringify([evaluateReadings(r, NOW), readingFacts(r)]);
      if (r.identity.serial) expect(text).not.toContain(r.identity.serial);
      if (r.identity.imei) expect(text).not.toContain(r.identity.imei);
    }
  });

  it("masks identifiers to the last four characters", () => {
    expect(maskIdentifier("356789012345678")).toBe("•••• 5678");
    expect(maskIdentifier("abc")).toBe("••••");
    expect(maskIdentifier(null)).toBeNull();
  });

  it("asks iPhone staff to read Parts and Service History; Android does not get that step", () => {
    expect(staffChecksFor("ios").some((c) => c.id === "parts_history")).toBe(true);
    expect(staffChecksFor("android").some((c) => c.id === "parts_history")).toBe(false);
  });

  it("every parsed reading set passes the upload schema", () => {
    expect(readingsSchema.safeParse(iosReadings(iosRaw())).success).toBe(true);
    expect(readingsSchema.safeParse(androidReadings(androidRaw())).success).toBe(true);
    expect(readingsSchema.safeParse(emptyReadings("ios")).success).toBe(true);
  });
});
