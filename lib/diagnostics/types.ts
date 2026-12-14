/**
 * USB phone diagnostics: the shapes shared by the shop-counter PC app
 * (desktop/) and the web app.
 *
 * Everything under lib/diagnostics is PURE: no Prisma, no Next, no Node APIs.
 * The PC app bundles these files directly (desktop/build.mjs), so the rules
 * that turn a reading into pass / warn / fail are the same on the counter
 * screen, on the ticket and on the printed report. The server never trusts the
 * statuses a PC sends: it re-runs `evaluateReadings` on the raw readings.
 *
 * HONESTY RULE: a value that could not be read is `null`, never a guess, and
 * the check built from it is `unknown` with a sentence saying why.
 */

export type DiagnosticPlatform = "ios" | "android";

export type CheckStatus = "pass" | "warn" | "fail" | "unknown";

export type CheckGroup = "battery" | "display" | "parts" | "storage" | "security" | "hardware";

export type DiagnosticCheck = {
  /** Stable id, e.g. "battery.health". */
  id: string;
  group: CheckGroup;
  label: string;
  status: CheckStatus;
  /** The reading itself, short: "84%", "512 cycles". Null when nothing was read. */
  value: string | null;
  /** One or two plain sentences a customer can understand. */
  detail: string;
};

/** What iOS says about a part in Settings > General > About > Parts and Service History. */
export type PartState = "genuine" | "unknown_part" | "unknown";

/** Android's BatteryManager health constants, by name. */
export type AndroidBatteryHealth =
  | "good"
  | "overheat"
  | "dead"
  | "over_voltage"
  | "failure"
  | "cold"
  | "unknown";

export type DeviceIdentity = {
  make: string | null;
  /** Marketing name when known ("iPhone 13", "Pixel 7"). */
  model: string | null;
  /** Hardware code ("iPhone14,5", "SM-S911B"). */
  modelCode: string | null;
  osVersion: string | null;
  serial: string | null;
  imei: string | null;
};

export type DeviceReadings = {
  platform: DiagnosticPlatform;
  identity: DeviceIdentity;
  battery: {
    designCapacityMah: number | null;
    fullChargeCapacityMah: number | null;
    cycleCount: number | null;
    temperatureC: number | null;
    voltageMv: number | null;
    levelPct: number | null;
    charging: boolean | null;
    /** Android only. */
    androidHealth: AndroidBatteryHealth | null;
  };
  storage: {
    totalBytes: number | null;
    freeBytes: number | null;
  };
  display: {
    widthPx: number | null;
    heightPx: number | null;
    densityDpi: number | null;
  };
  /** Genuine-parts flags. iOS only, and only when a source for them exists. */
  parts: {
    battery: PartState;
    display: PartState;
    camera: PartState;
  };
  security: {
    /** iOS ActivationState === "Activated". */
    activated: boolean | null;
    /** Android: things that suggest root ("su binary found", "test-keys build"). Null = not checked. */
    rootHints: string[] | null;
    bootloaderUnlocked: boolean | null;
    /** Android security patch level, YYYY-MM-DD. */
    securityPatch: string | null;
  };
  hardware: {
    /** Sensors the phone declares (Android feature list). Declared, not tested. */
    sensors: string[] | null;
    /** Cameras the camera service enumerated right now. */
    cameraCount: number | null;
    /** The phone declares it has a camera at all. */
    hasCameraFeature: boolean | null;
    wifiOn: boolean | null;
    bluetoothOn: boolean | null;
  };
  /** What the collector could not read, in plain words, for the report footer. */
  notes: string[];
};

export type StaffCheckResult = "pass" | "fail" | "not_checked";

export type StaffCheck = {
  id: string;
  label: string;
  result: StaffCheckResult;
  note: string | null;
};

export type DiagnosticSummary = {
  pass: number;
  warn: number;
  fail: number;
  unknown: number;
};

/** A blank reading set: everything unknown. Collectors fill in what they can. */
export function emptyReadings(platform: DiagnosticPlatform): DeviceReadings {
  return {
    platform,
    identity: { make: null, model: null, modelCode: null, osVersion: null, serial: null, imei: null },
    battery: {
      designCapacityMah: null,
      fullChargeCapacityMah: null,
      cycleCount: null,
      temperatureC: null,
      voltageMv: null,
      levelPct: null,
      charging: null,
      androidHealth: null,
    },
    storage: { totalBytes: null, freeBytes: null },
    display: { widthPx: null, heightPx: null, densityDpi: null },
    parts: { battery: "unknown", display: "unknown", camera: "unknown" },
    security: { activated: null, rootHints: null, bootloaderUnlocked: null, securityPatch: null },
    hardware: { sensors: null, cameraCount: null, hasCameraFeature: null, wifiOn: null, bluetoothOn: null },
    notes: [],
  };
}
