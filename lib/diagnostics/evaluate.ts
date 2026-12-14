import { ratedCycles } from "./ios";
import type {
  CheckStatus,
  DeviceReadings,
  DiagnosticCheck,
  DiagnosticSummary,
  PartState,
  StaffCheck,
} from "./types";

/**
 * Readings -> checks. The ONE place a threshold lives.
 *
 * Every check says, in plain words, what was found and what it means for the
 * customer. A value that could not be read is "unknown" and says why; nothing
 * here guesses.
 */

/** Battery health at or above this is fine. */
export const BATTERY_GOOD_PCT = 85;
/** Below this the battery should be replaced (Apple's and most OEMs' service line). */
export const BATTERY_REPLACE_PCT = 80;
/** Android phones are typically rated for 500-1000 cycles; past this, wear shows. */
const ANDROID_RATED_CYCLES = 800;
const LOW_STORAGE_RATIO = 0.05;
const PATCH_STALE_DAYS = 365;

export function batteryHealthPct(readings: DeviceReadings): number | null {
  const { designCapacityMah: design, fullChargeCapacityMah: full } = readings.battery;
  if (!design || !full || design <= 0 || full <= 0) return null;
  return Math.round((full / design) * 100);
}

export function evaluateReadings(readings: DeviceReadings, now: Date = new Date()): DiagnosticCheck[] {
  const checks: DiagnosticCheck[] = [
    batteryHealthCheck(readings),
    cycleCheck(readings),
    temperatureCheck(readings),
  ];
  if (readings.platform === "android") checks.push(androidBatteryStateCheck(readings));

  checks.push(...partChecks(readings));
  checks.push(storageCheck(readings));

  if (readings.platform === "ios") {
    checks.push(activationCheck(readings));
  } else {
    checks.push(rootCheck(readings), bootloaderCheck(readings), patchCheck(readings, now), cameraCheck(readings));
  }
  return checks;
}

function check(
  id: string,
  group: DiagnosticCheck["group"],
  label: string,
  status: CheckStatus,
  value: string | null,
  detail: string,
): DiagnosticCheck {
  return { id, group, label, status, value, detail };
}

// ---------------------------------------------------------------- battery --

function batteryHealthCheck(readings: DeviceReadings): DiagnosticCheck {
  const pct = batteryHealthPct(readings);
  const label = "Battery health";
  if (pct === null) {
    return check(
      "battery.health",
      "battery",
      label,
      "unknown",
      null,
      readings.platform === "android"
        ? "This phone does not share its battery capacity over USB, so wear could not be measured."
        : "The battery's capacity could not be read from this phone.",
    );
  }
  const shown = Math.min(pct, 100);
  const capacity = `${readings.battery.fullChargeCapacityMah} of ${readings.battery.designCapacityMah} mAh when new`;
  if (pct < BATTERY_REPLACE_PCT) {
    return check("battery.health", "battery", label, "fail", `${shown}%`,
      `Battery should be replaced. It now holds ${shown}% of its original charge (${capacity}), so it will run down quickly and may shut off.`);
  }
  if (pct < BATTERY_GOOD_PCT) {
    return check("battery.health", "battery", label, "warn", `${shown}%`,
      `Battery is wearing. It holds ${shown}% of its original charge (${capacity}); plan to replace it soon.`);
  }
  return check("battery.health", "battery", label, "pass", `${shown}%`,
    `Battery is in good shape: ${shown}% of its original charge (${capacity}).`);
}

function cycleCheck(readings: DeviceReadings): DiagnosticCheck {
  const cycles = readings.battery.cycleCount;
  const label = "Charge cycles";
  if (cycles === null) {
    return check("battery.cycles", "battery", label, "unknown", null, "This phone did not report how many times its battery has been charged.");
  }
  const rated = readings.platform === "ios" ? ratedCycles(readings.identity.modelCode) : ANDROID_RATED_CYCLES;
  const value = `${cycles} cycle${cycles === 1 ? "" : "s"}`;
  if (cycles >= rated) {
    return check("battery.cycles", "battery", label, "warn", value,
      `The battery has been through ${cycles} full charges, past the ${rated} it is designed for. Expect shorter battery life.`);
  }
  return check("battery.cycles", "battery", label, "pass", value,
    `${cycles} full charges so far; the battery is designed for about ${rated}.`);
}

function temperatureCheck(readings: DeviceReadings): DiagnosticCheck {
  const t = readings.battery.temperatureC;
  const label = "Battery temperature";
  if (t === null) return check("battery.temperature", "battery", label, "unknown", null, "The battery temperature could not be read.");
  const value = `${t.toFixed(1)} °C`;
  if (t > 45) return check("battery.temperature", "battery", label, "fail", value, "The battery is too hot. This can mean a failing battery or a short on the board.");
  if (t >= 40) return check("battery.temperature", "battery", label, "warn", value, "The battery is warm. Let the phone cool down and check again.");
  if (t < 0) return check("battery.temperature", "battery", label, "warn", value, "The battery is very cold. Let the phone warm up and check again.");
  return check("battery.temperature", "battery", label, "pass", value, "Normal temperature.");
}

const ANDROID_HEALTH_WORDS: Record<string, { status: CheckStatus; value: string; detail: string }> = {
  good: { status: "pass", value: "Good", detail: "Android reports the battery as good." },
  overheat: { status: "fail", value: "Overheating", detail: "Android reports the battery is overheating. It should be checked and probably replaced." },
  dead: { status: "fail", value: "Dead", detail: "Android reports the battery as dead. Battery should be replaced." },
  over_voltage: { status: "fail", value: "Over voltage", detail: "Android reports an over-voltage fault. Check the charger and the battery." },
  failure: { status: "fail", value: "Failure", detail: "Android reports a battery failure. Battery should be replaced." },
  cold: { status: "warn", value: "Cold", detail: "Android reports the battery is too cold. Let it warm up and check again." },
  unknown: { status: "unknown", value: "Not reported", detail: "Android did not report a battery condition." },
};

function androidBatteryStateCheck(readings: DeviceReadings): DiagnosticCheck {
  const words = ANDROID_HEALTH_WORDS[readings.battery.androidHealth ?? "unknown"];
  return check("battery.condition", "battery", "Battery condition", words.status, readings.battery.androidHealth ? words.value : null, words.detail);
}

// ------------------------------------------------------------------ parts --

const PART_LABEL = { battery: "Battery part", display: "Screen part", camera: "Camera part" } as const;

function partChecks(readings: DeviceReadings): DiagnosticCheck[] {
  if (readings.platform === "android") {
    return [
      check("display.replaced", "display", "Screen replaced before", "unknown", "Not detectable on this device",
        "Android phones do not record whether the screen was replaced, so this cannot be checked over USB. Staff check the screen by eye."),
    ];
  }
  return (Object.keys(PART_LABEL) as (keyof typeof PART_LABEL)[]).map((part) => partCheck(part, readings.parts[part]));
}

function partCheck(part: "battery" | "display" | "camera", state: PartState): DiagnosticCheck {
  const id = `parts.${part}`;
  const group = part === "display" ? "display" : "parts";
  const label = PART_LABEL[part];
  if (state === "genuine") return check(id, group, label, "pass", "Genuine Apple part", "The iPhone reports this part as a genuine Apple part.");
  if (state === "unknown_part") {
    return check(id, group, label, "warn", "Unknown part",
      "The iPhone reports this as an unknown (non-Apple or unverified) part. It may have been replaced before.");
  }
  return check(id, group, label, "unknown", "Not readable over USB",
    "iOS does not share parts history with a computer. Staff read it on the phone in Settings > General > About > Parts and Service History.");
}

// ---------------------------------------------------------------- storage --

export function formatBytes(bytes: number): string {
  const gb = bytes / 1_000_000_000;
  return gb >= 100 ? `${Math.round(gb)} GB` : `${gb.toFixed(1)} GB`;
}

function storageCheck(readings: DeviceReadings): DiagnosticCheck {
  const { totalBytes, freeBytes } = readings.storage;
  const label = "Storage";
  if (!totalBytes || freeBytes === null) return check("storage.free", "storage", label, "unknown", null, "Storage space could not be read.");
  const value = `${formatBytes(freeBytes)} free of ${formatBytes(totalBytes)}`;
  if (freeBytes / totalBytes < LOW_STORAGE_RATIO) {
    return check("storage.free", "storage", label, "warn", value, "Storage is almost full. The phone may be slow and updates may fail.");
  }
  return check("storage.free", "storage", label, "pass", value, "Enough free space.");
}

// --------------------------------------------------------------- security --

function activationCheck(readings: DeviceReadings): DiagnosticCheck {
  const activated = readings.security.activated;
  if (activated === null) return check("security.activation", "security", "Activation", "unknown", null, "The activation state could not be read.");
  return activated
    ? check("security.activation", "security", "Activation", "pass", "Activated", "The iPhone is activated and set up.")
    : check("security.activation", "security", "Activation", "warn", "Not activated", "The iPhone is not activated. It may be new, erased or activation-locked.");
}

function rootCheck(readings: DeviceReadings): DiagnosticCheck {
  const hints = readings.security.rootHints;
  if (hints === null) return check("security.root", "security", "Rooted", "unknown", null, "Could not check for root access.");
  if (hints.length > 0) {
    return check("security.root", "security", "Rooted", "warn", "Signs of root",
      `${hints.join("; ")}. A rooted phone has had its software modified; some apps (banking, payments) may refuse to work.`);
  }
  return check("security.root", "security", "Rooted", "pass", "No signs of root", "No signs that the software has been modified.");
}

function bootloaderCheck(readings: DeviceReadings): DiagnosticCheck {
  const unlocked = readings.security.bootloaderUnlocked;
  if (unlocked === null) return check("security.bootloader", "security", "Bootloader", "unknown", null, "This phone does not report whether its bootloader is locked.");
  return unlocked
    ? check("security.bootloader", "security", "Bootloader", "warn", "Unlocked", "The bootloader is unlocked, so the phone's software can be replaced. This is unusual for a customer phone.")
    : check("security.bootloader", "security", "Bootloader", "pass", "Locked", "The bootloader is locked, as it is from the factory.");
}

function patchCheck(readings: DeviceReadings, now: Date): DiagnosticCheck {
  const patch = readings.security.securityPatch;
  if (!patch) return check("security.patch", "security", "Security update", "unknown", null, "The security update level could not be read.");
  const ageDays = Math.floor((now.getTime() - Date.parse(`${patch}T00:00:00Z`)) / 86_400_000);
  if (ageDays > PATCH_STALE_DAYS) {
    return check("security.patch", "security", "Security update", "warn", patch,
      "The last security update is more than a year old. Install updates if the phone still gets them.");
  }
  return check("security.patch", "security", "Security update", "pass", patch, "Security updates are recent.");
}

function cameraCheck(readings: DeviceReadings): DiagnosticCheck {
  const { cameraCount, hasCameraFeature } = readings.hardware;
  if (cameraCount === null) return check("hardware.cameras", "hardware", "Cameras connected", "unknown", null, "The camera list could not be read from this phone.");
  if (cameraCount === 0 && hasCameraFeature) {
    return check("hardware.cameras", "hardware", "Cameras connected", "fail", "None found",
      "The phone should have cameras but none answered. A camera may be disconnected or faulty.");
  }
  return check("hardware.cameras", "hardware", "Cameras connected", "pass", `${cameraCount} found`,
    `The phone sees ${cameraCount} camera${cameraCount === 1 ? "" : "s"}. This shows they are connected, not that photos are clear; staff test that.`);
}

// ------------------------------------------------------------ the summary --

export function summarize(checks: DiagnosticCheck[], staffChecks: StaffCheck[] = []): DiagnosticSummary {
  const summary: DiagnosticSummary = { pass: 0, warn: 0, fail: 0, unknown: 0 };
  for (const c of checks) summary[c.status] += 1;
  for (const s of staffChecks) {
    if (s.result === "pass") summary.pass += 1;
    else if (s.result === "fail") summary.fail += 1;
  }
  return summary;
}

/** The report's one-word verdict. */
export function overallStatus(summary: DiagnosticSummary): CheckStatus {
  if (summary.fail > 0) return "fail";
  if (summary.warn > 0) return "warn";
  if (summary.pass > 0) return "pass";
  return "unknown";
}

// ------------------------------------------------------------- facts ------

export type DiagnosticFact = { label: string; value: string };

/**
 * Plain facts about the phone that are not pass/fail: OS, screen, sensors,
 * radios. Never includes the serial or IMEI, so it is safe for the portal.
 */
export function readingFacts(readings: DeviceReadings): DiagnosticFact[] {
  const facts: DiagnosticFact[] = [];
  const { identity, battery, display, hardware } = readings;
  if (identity.osVersion) facts.push({ label: readings.platform === "ios" ? "iOS version" : "Android version", value: identity.osVersion });
  if (battery.levelPct !== null) {
    facts.push({ label: "Charge now", value: `${battery.levelPct}%${battery.charging ? " (charging)" : ""}` });
  }
  if (battery.voltageMv !== null) facts.push({ label: "Battery voltage", value: `${(battery.voltageMv / 1000).toFixed(2)} V` });
  if (display.widthPx && display.heightPx) {
    facts.push({
      label: "Screen resolution",
      value: `${display.widthPx} × ${display.heightPx}${display.densityDpi ? ` at ${display.densityDpi} dpi` : ""}`,
    });
  }
  if (hardware.sensors) facts.push({ label: "Sensors declared", value: hardware.sensors.length ? hardware.sensors.join(", ") : "None listed" });
  if (hardware.wifiOn !== null) facts.push({ label: "Wi-Fi", value: hardware.wifiOn ? "On" : "Off" });
  if (hardware.bluetoothOn !== null) facts.push({ label: "Bluetooth", value: hardware.bluetoothOn ? "On" : "Off" });
  return facts;
}

// --------------------------------------------------------- staff checks ---

export type StaffCheckDefinition = { id: string; label: string; platform?: "ios" | "android" };

/** What staff test by hand at the counter; USB cannot test these. */
export const STAFF_CHECKS: StaffCheckDefinition[] = [
  { id: "touch", label: "Touch screen responds everywhere" },
  { id: "screen", label: "Screen has no dead pixels, lines or marks" },
  { id: "front_camera", label: "Front camera takes a clear photo" },
  { id: "rear_camera", label: "Rear camera(s) take a clear photo" },
  { id: "speaker", label: "Loudspeaker plays sound" },
  { id: "earpiece", label: "Earpiece works on a call" },
  { id: "microphone", label: "Microphone records" },
  { id: "buttons", label: "Power and volume buttons work" },
  { id: "charging_port", label: "Charging port charges" },
  { id: "biometrics", label: "Face ID / fingerprint works" },
  { id: "parts_history", label: "Parts and Service History shows no unknown parts", platform: "ios" },
];

export function staffChecksFor(platform: "ios" | "android"): StaffCheckDefinition[] {
  return STAFF_CHECKS.filter((c) => !c.platform || c.platform === platform);
}

// ------------------------------------------------------------ privacy -----

/** "356789012345678" -> "•••• 5678". For the customer portal and shared screens. */
export function maskIdentifier(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.replace(/\s+/g, "");
  if (trimmed.length <= 4) return "••••";
  return `•••• ${trimmed.slice(-4)}`;
}
