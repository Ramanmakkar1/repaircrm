import { clean, parseColonLines, parsePlist, plistDict, plistNumber, toBool, toNumber, type PlistValue } from "./parse";
import { emptyReadings, type DeviceReadings } from "./types";

/**
 * iPhone readings from libimobiledevice output.
 *
 * The PC app runs, with the phone unlocked and "Trust this computer" accepted:
 *
 *   ideviceinfo                                      -> `info`
 *   ideviceinfo -q com.apple.disk_usage              -> `diskUsage`
 *   ideviceinfo -q com.apple.mobile.battery          -> `batteryDomain`
 *   idevicediagnostics ioregentry AppleSmartBattery  -> `batteryIoreg` (XML plist)
 *
 * WHAT iOS DOES NOT GIVE US OVER USB
 *   - Genuine-parts status. iOS shows it in Settings > General > About > Parts
 *     and Service History, but does not expose it through lockdown or ioreg.
 *     `parts` therefore stays "unknown" and the staff checklist asks a person
 *     to read that screen. We never infer it from anything else.
 *   - Water damage, Face ID health and screen condition.
 */
export type RawIosOutput = {
  info: string | null;
  diskUsage: string | null;
  batteryDomain: string | null;
  batteryIoreg: string | null;
};

/** Marketing names for recent iPhones. Unknown codes are shown as the code itself. */
const IPHONE_NAMES: Record<string, string> = {
  "iPhone10,1": "iPhone 8",
  "iPhone10,4": "iPhone 8",
  "iPhone10,2": "iPhone 8 Plus",
  "iPhone10,5": "iPhone 8 Plus",
  "iPhone10,3": "iPhone X",
  "iPhone10,6": "iPhone X",
  "iPhone11,2": "iPhone XS",
  "iPhone11,4": "iPhone XS Max",
  "iPhone11,6": "iPhone XS Max",
  "iPhone11,8": "iPhone XR",
  "iPhone12,1": "iPhone 11",
  "iPhone12,3": "iPhone 11 Pro",
  "iPhone12,5": "iPhone 11 Pro Max",
  "iPhone12,8": "iPhone SE (2nd generation)",
  "iPhone13,1": "iPhone 12 mini",
  "iPhone13,2": "iPhone 12",
  "iPhone13,3": "iPhone 12 Pro",
  "iPhone13,4": "iPhone 12 Pro Max",
  "iPhone14,4": "iPhone 13 mini",
  "iPhone14,5": "iPhone 13",
  "iPhone14,2": "iPhone 13 Pro",
  "iPhone14,3": "iPhone 13 Pro Max",
  "iPhone14,6": "iPhone SE (3rd generation)",
  "iPhone14,7": "iPhone 14",
  "iPhone14,8": "iPhone 14 Plus",
  "iPhone15,2": "iPhone 14 Pro",
  "iPhone15,3": "iPhone 14 Pro Max",
  "iPhone15,4": "iPhone 15",
  "iPhone15,5": "iPhone 15 Plus",
  "iPhone16,1": "iPhone 15 Pro",
  "iPhone16,2": "iPhone 15 Pro Max",
  "iPhone17,3": "iPhone 16",
  "iPhone17,4": "iPhone 16 Plus",
  "iPhone17,1": "iPhone 16 Pro",
  "iPhone17,2": "iPhone 16 Pro Max",
  "iPhone17,5": "iPhone 16e",
};

export function iphoneName(productType: string | null): string | null {
  if (!productType) return null;
  return IPHONE_NAMES[productType] ?? null;
}

/**
 * The cycle count Apple rates the battery for: 80% capacity at 500 cycles up to
 * iPhone 14, 1000 cycles from iPhone 15 (Apple's published figures).
 */
export function ratedCycles(productType: string | null): number {
  const match = /^iPhone(\d+),(\d+)$/.exec(productType ?? "");
  if (!match) return 500;
  const major = Number(match[1]);
  const minor = Number(match[2]);
  if (major >= 16) return 1000;
  if (major === 15 && (minor === 4 || minor === 5)) return 1000;
  return 500;
}

/**
 * The battery entry may be the root dict or wrapped in { IORegistry: {...} }
 * depending on the libimobiledevice version.
 */
function batteryEntry(plist: PlistValue): { [key: string]: PlistValue } | null {
  const root = plistDict(plist);
  if (!root) return null;
  return plistDict(root.IORegistry) ?? root;
}

export function iosReadings(raw: RawIosOutput): DeviceReadings {
  const readings = emptyReadings("ios");
  const info = parseColonLines(raw.info);
  const disk = parseColonLines(raw.diskUsage);
  const batteryDomain = parseColonLines(raw.batteryDomain);
  const battery = batteryEntry(parsePlist(raw.batteryIoreg));
  const batteryData = plistDict(battery?.BatteryData);

  // ------------------------------------------------------------ identity --
  const productType = clean(info.ProductType);
  readings.identity = {
    make: "Apple",
    model: iphoneName(productType) ?? clean(info.DeviceClass) ?? (productType ? "iPhone" : null),
    modelCode: productType,
    osVersion: clean(info.ProductVersion),
    serial: clean(info.SerialNumber),
    imei: clean(info.InternationalMobileEquipmentIdentity),
  };
  if (!raw.info) readings.notes.push("Device details could not be read. Is the phone unlocked and trusted?");
  if (raw.info && !readings.identity.imei) {
    readings.notes.push("The IMEI was not shared by this iPhone (Wi-Fi-only model or locked phone). Dial *#06# to see it.");
  }

  // ------------------------------------------------------------- battery --
  const design = plistNumber(battery?.DesignCapacity) ?? plistNumber(batteryData?.DesignCapacity);
  // NominalChargeCapacity is what Settings > Battery Health is closest to;
  // AppleRawMaxCapacity is the raw gauge value. Older iOS reported MaxCapacity
  // in mAh; newer iOS reports it as a percentage, so only trust it above 100.
  const maxCapacity = plistNumber(battery?.MaxCapacity);
  const full =
    plistNumber(battery?.NominalChargeCapacity) ??
    plistNumber(battery?.AppleRawMaxCapacity) ??
    (maxCapacity !== null && maxCapacity > 100 ? maxCapacity : null);
  readings.battery.designCapacityMah = design && design > 0 ? design : null;
  readings.battery.fullChargeCapacityMah = full && full > 0 ? full : null;
  readings.battery.cycleCount = plistNumber(battery?.CycleCount) ?? plistNumber(batteryData?.CycleCount);
  const temperature = plistNumber(battery?.Temperature);
  // ioreg reports hundredths of a degree Celsius (3012 = 30.12 C).
  readings.battery.temperatureC = temperature !== null ? Math.round(temperature) / 100 : null;
  readings.battery.voltageMv = plistNumber(battery?.Voltage) ?? plistNumber(battery?.AppleRawBatteryVoltage);
  const currentCapacity = plistNumber(battery?.CurrentCapacity);
  readings.battery.levelPct =
    toNumber(batteryDomain.BatteryCurrentCapacity) ??
    (currentCapacity !== null && currentCapacity <= 100 ? currentCapacity : null);
  readings.battery.charging =
    toBool(batteryDomain.BatteryIsCharging) ??
    (typeof battery?.IsCharging === "boolean" ? battery.IsCharging : null);
  if (!battery) {
    readings.notes.push("Battery details could not be read from this iPhone (the diagnostics service did not answer).");
  }

  // ------------------------------------------------------------- storage --
  readings.storage.totalBytes = toNumber(disk.TotalDiskCapacity) ?? toNumber(disk.TotalDataCapacity);
  readings.storage.freeBytes = toNumber(disk.TotalDataAvailable) ?? toNumber(disk.AmountDataAvailable);

  // ------------------------------------------------------------ security --
  const activation = clean(info.ActivationState);
  readings.security.activated = activation ? activation === "Activated" : null;

  return readings;
}
