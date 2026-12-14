import { clean, parseColonLines, parseGetprop, toNumber } from "./parse";
import { emptyReadings, type AndroidBatteryHealth, type DeviceReadings } from "./types";

/**
 * Android readings from `adb shell` output. USB debugging must be on and the
 * PC allowed on the phone. Commands the PC app runs (each optional):
 *
 *   getprop                                                    -> getprop
 *   dumpsys battery                                            -> dumpsysBattery
 *   cat /sys/class/power_supply/battery/charge_full            -> chargeFull
 *   cat /sys/class/power_supply/battery/charge_full_design     -> chargeFullDesign
 *   cat /sys/class/power_supply/battery/cycle_count            -> cycleCount
 *   df -k /data                                                -> df
 *   wm size / wm density                                       -> wmSize / wmDensity
 *   pm list features                                           -> features
 *   dumpsys media.camera                                       -> cameraDump
 *   which su                                                   -> whichSu
 *   settings get global wifi_on / bluetooth_on                 -> wifiOn / bluetoothOn
 *
 * WHAT ANDROID DOES NOT GIVE US OVER USB
 *   - The IMEI (Android 10+ restricts it to system apps). Staff type it in.
 *   - Whether the screen or any other part was replaced. There is no parts
 *     history on Android; the report says "Not detectable on this device".
 *   - Battery capacity on phones that hide /sys/class/power_supply from adb.
 */
export type RawAndroidOutput = {
  /** The serial `adb devices` listed, used when ro.serialno is hidden. */
  adbSerial: string | null;
  getprop: string | null;
  dumpsysBattery: string | null;
  chargeFull: string | null;
  chargeFullDesign: string | null;
  cycleCount: string | null;
  df: string | null;
  wmSize: string | null;
  wmDensity: string | null;
  features: string | null;
  cameraDump: string | null;
  whichSu: string | null;
  wifiOn: string | null;
  bluetoothOn: string | null;
};

const HEALTH: Record<string, AndroidBatteryHealth> = {
  "1": "unknown",
  "2": "good",
  "3": "overheat",
  "4": "dead",
  "5": "over_voltage",
  "6": "failure",
  "7": "cold",
};

/** Battery capacity files are in µAh by the kernel convention; a few OEMs write mAh. */
export function capacityMah(value: string | null): number | null {
  const n = toNumber(firstLine(value));
  if (n === null || n <= 0) return null;
  return n > 100_000 ? Math.round(n / 1000) : Math.round(n);
}

function firstLine(value: string | null): string | null {
  if (!value) return null;
  const line = value.split(/\r?\n/).find((l) => l.trim());
  // "Permission denied" / "No such file" come back on stdout via adb shell.
  if (!line || /denied|no such|not found|error/i.test(line)) return null;
  return line.trim();
}

/** `df -k /data` -> total and free bytes from the last data row. */
export function parseDf(text: string | null): { totalBytes: number | null; freeBytes: number | null } {
  const none = { totalBytes: null, freeBytes: null };
  if (!text) return none;
  const rows = text
    .split(/\r?\n/)
    .map((line) => line.trim().split(/\s+/))
    .filter((cols) => cols.length >= 4 && /^\d+$/.test(cols[1]) && /^\d+$/.test(cols[3]));
  const row = rows.at(-1);
  if (!row) return none;
  return { totalBytes: Number(row[1]) * 1024, freeBytes: Number(row[3]) * 1024 };
}

/** `wm size` -> the override size when one is set, otherwise the physical size. */
export function parseWmSize(text: string | null): { widthPx: number | null; heightPx: number | null } {
  const values = parseColonLines(text);
  const size = values["Override size"] ?? values["Physical size"];
  const match = /^(\d+)x(\d+)$/.exec(size ?? "");
  return match ? { widthPx: Number(match[1]), heightPx: Number(match[2]) } : { widthPx: null, heightPx: null };
}

export function parseWmDensity(text: string | null): number | null {
  const values = parseColonLines(text);
  return toNumber(values["Override density"] ?? values["Physical density"]);
}

export function parseFeatures(text: string | null): string[] {
  if (!text) return [];
  return text
    .split(/\r?\n/)
    .map((line) => /^feature:([\w.]+)/.exec(line.trim())?.[1])
    .filter((f): f is string => Boolean(f));
}

const SENSOR_NAMES: Record<string, string> = {
  "android.hardware.sensor.accelerometer": "Accelerometer",
  "android.hardware.sensor.gyroscope": "Gyroscope",
  "android.hardware.sensor.compass": "Compass",
  "android.hardware.sensor.proximity": "Proximity",
  "android.hardware.sensor.light": "Light",
  "android.hardware.sensor.barometer": "Barometer",
  "android.hardware.sensor.stepcounter": "Step counter",
  "android.hardware.sensor.hifi_sensors": "High-fidelity sensors",
  "android.hardware.fingerprint": "Fingerprint reader",
  "android.hardware.nfc": "NFC",
};

function titleCase(value: string | null): string | null {
  if (!value) return null;
  return value.length <= 3 ? value.toUpperCase() : value[0].toUpperCase() + value.slice(1);
}

export function androidReadings(raw: RawAndroidOutput): DeviceReadings {
  const readings = emptyReadings("android");
  const props = parseGetprop(raw.getprop);
  const battery = parseColonLines(raw.dumpsysBattery);

  // ------------------------------------------------------------ identity --
  const modelCode = clean(props["ro.product.model"]);
  const marketName =
    clean(props["ro.product.marketname"]) ??
    clean(props["ro.product.vendor.marketname"]) ??
    clean(props["ro.config.marketing_name"]);
  readings.identity = {
    make: titleCase(clean(props["ro.product.manufacturer"]) ?? clean(props["ro.product.brand"])),
    model: marketName ?? modelCode,
    modelCode,
    osVersion: clean(props["ro.build.version.release"]),
    serial: clean(props["ro.serialno"]) ?? clean(props["ro.boot.serialno"]) ?? clean(raw.adbSerial),
    imei: null,
  };
  if (!raw.getprop) readings.notes.push("Phone details could not be read. Is USB debugging allowed on the phone?");
  readings.notes.push("Android does not share the IMEI over USB. Dial *#06# on the phone to read it.");

  // ------------------------------------------------------------- battery --
  readings.battery.levelPct = toNumber(battery.level);
  const temp = toNumber(battery.temperature);
  // dumpsys reports tenths of a degree Celsius (290 = 29.0 C).
  readings.battery.temperatureC = temp !== null ? temp / 10 : null;
  readings.battery.voltageMv = toNumber(battery.voltage);
  const status = toNumber(battery.status);
  readings.battery.charging = status === null ? null : status === 2 || status === 5;
  readings.battery.androidHealth = battery.health ? (HEALTH[battery.health.trim()] ?? "unknown") : null;

  readings.battery.designCapacityMah = capacityMah(raw.chargeFullDesign);
  readings.battery.fullChargeCapacityMah = capacityMah(raw.chargeFull);
  const dumpsysCycles = Object.entries(battery).find(([key]) => /cycle count/i.test(key))?.[1];
  readings.battery.cycleCount = toNumber(firstLine(raw.cycleCount)) ?? toNumber(dumpsysCycles ?? null);
  if (readings.battery.designCapacityMah === null || readings.battery.fullChargeCapacityMah === null) {
    readings.notes.push("This phone does not share its battery capacity over USB, so battery wear could not be measured.");
  }

  // ------------------------------------------------------------- storage --
  readings.storage = parseDf(raw.df);

  // ------------------------------------------------------------- display --
  const size = parseWmSize(raw.wmSize);
  readings.display = { ...size, densityDpi: parseWmDensity(raw.wmDensity) };

  // ------------------------------------------------------------ security --
  const hints: string[] = [];
  const su = firstLine(raw.whichSu);
  if (su && su.includes("/")) hints.push("A root (su) program is installed");
  if ((props["ro.build.tags"] ?? "").includes("test-keys")) hints.push("Unofficial (test-keys) software build");
  readings.security.rootHints = raw.getprop || raw.whichSu !== null ? hints : null;

  const verified = clean(props["ro.boot.verifiedbootstate"]);
  const flashLocked = clean(props["ro.boot.flash.locked"]);
  const vbmeta = clean(props["ro.boot.vbmeta.device_state"]);
  if (verified === "orange" || flashLocked === "0" || vbmeta === "unlocked") {
    readings.security.bootloaderUnlocked = true;
  } else if (verified === "green" || flashLocked === "1" || vbmeta === "locked") {
    readings.security.bootloaderUnlocked = false;
  }
  const patch = clean(props["ro.build.version.security_patch"]);
  readings.security.securityPatch = patch && /^\d{4}-\d{2}-\d{2}$/.test(patch) ? patch : null;

  // ------------------------------------------------------------ hardware --
  if (raw.features) {
    const features = parseFeatures(raw.features);
    readings.hardware.sensors = features.filter((f) => f in SENSOR_NAMES).map((f) => SENSOR_NAMES[f]);
    readings.hardware.hasCameraFeature = features.some((f) => f === "android.hardware.camera" || f === "android.hardware.camera.any");
  }
  const cameras = /Number of camera devices:\s*(\d+)/i.exec(raw.cameraDump ?? "");
  readings.hardware.cameraCount = cameras ? Number(cameras[1]) : null;
  const wifi = toNumber(firstLine(raw.wifiOn));
  readings.hardware.wifiOn = wifi === null ? null : wifi > 0;
  const bt = toNumber(firstLine(raw.bluetoothOn));
  readings.hardware.bluetoothOn = bt === null ? null : bt > 0;

  return readings;
}
