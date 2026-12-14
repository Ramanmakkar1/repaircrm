import { androidReadings, type RawAndroidOutput } from "../../../lib/diagnostics/android";
import { iosReadings, type RawIosOutput } from "../../../lib/diagnostics/ios";
import type { DeviceReadings, DiagnosticPlatform } from "../../../lib/diagnostics/types";
import type { ConnectedPhone, ScanResult } from "../shared/ipc";
import { mockRawAndroid, mockRawIos } from "./mock";
import { findTool, output, run } from "./tools";

/**
 * Finding phones on USB and reading them. Collection is raw text only; turning
 * text into readings is lib/diagnostics (shared with the server and tested
 * there against the same sample output the mock mode replays).
 */

export type MockMode = { ios: boolean; android: boolean };

export async function scanPhones(mock: MockMode): Promise<ScanResult> {
  const phones: ConnectedPhone[] = [];
  const problems: string[] = [];

  if (mock.ios) phones.push({ platform: "ios", id: "mock-iphone", name: "iPhone 13 (sample)", state: "ready", message: null });
  if (mock.android) phones.push({ platform: "android", id: "mock-android", name: "Pixel 7 (sample)", state: "ready", message: null });
  if (mock.ios || mock.android) return { phones, problems };

  const [android, ios] = await Promise.all([scanAndroid(problems), scanIos(problems)]);
  phones.push(...android, ...ios);
  return { phones, problems };
}

// ---------------------------------------------------------------- Android --

async function scanAndroid(problems: string[]): Promise<ConnectedPhone[]> {
  const adb = findTool("android", "adb");
  if (!adb) {
    problems.push("Android tools (adb) were not found. Reinstall the app, or run `npm run fetch-tools` in development.");
    return [];
  }
  const result = await run(adb, ["devices", "-l"], 10_000);
  if (!result.ok) {
    problems.push("Android tools could not start. Close other phone programs (Android Studio, Samsung Smart Switch) and try again.");
    return [];
  }
  const phones: ConnectedPhone[] = [];
  for (const line of result.stdout.split(/\r?\n/).slice(1)) {
    const match = /^(\S+)\s+(device|unauthorized|offline|authorizing)\b(.*)$/.exec(line.trim());
    if (!match) continue;
    const [, serial, state, rest] = match;
    const model = /model:(\S+)/.exec(rest)?.[1]?.replace(/_/g, " ");
    phones.push({
      platform: "android",
      id: serial,
      name: model ?? `Android phone (${serial})`,
      state: state === "device" ? "ready" : state === "offline" ? "offline" : "unauthorized",
      message:
        state === "device"
          ? null
          : state === "offline"
            ? "The phone is not answering. Unplug it and plug it back in."
            : "On the phone, tap Allow on \"Allow USB debugging?\" (tick \"Always allow from this computer\").",
    });
  }
  return phones;
}

async function collectAndroid(serial: string): Promise<RawAndroidOutput> {
  const adb = findTool("android", "adb");
  const sh = (command: string) => output(adb, ["-s", serial, "shell", command], 20_000);
  const ps = "/sys/class/power_supply/battery";
  const [getprop, dumpsysBattery, chargeFull, chargeFullDesign, cycleCount, df, wmSize, wmDensity] = await Promise.all([
    sh("getprop"),
    sh("dumpsys battery"),
    sh(`cat ${ps}/charge_full 2>/dev/null`),
    sh(`cat ${ps}/charge_full_design 2>/dev/null`),
    sh(`cat ${ps}/cycle_count 2>/dev/null`),
    sh("df -k /data"),
    sh("wm size"),
    sh("wm density"),
  ]);
  const [features, cameraDump, whichSu, wifiOn, bluetoothOn] = await Promise.all([
    sh("pm list features"),
    sh("dumpsys media.camera 2>/dev/null | head -n 20"),
    sh("which su 2>/dev/null; true"),
    sh("settings get global wifi_on"),
    sh("settings get global bluetooth_on"),
  ]);
  return {
    adbSerial: serial,
    getprop,
    dumpsysBattery,
    chargeFull,
    chargeFullDesign,
    cycleCount,
    df,
    wmSize,
    wmDensity,
    features,
    cameraDump,
    // An empty answer from `which su` is meaningful (no su found), so keep "".
    whichSu: whichSu ?? "",
    wifiOn,
    bluetoothOn,
  };
}

// ----------------------------------------------------------------- iPhone --

async function scanIos(problems: string[]): Promise<ConnectedPhone[]> {
  const ideviceId = findTool("ios", "idevice_id");
  if (!ideviceId) {
    problems.push("iPhone tools (libimobiledevice) were not found. Reinstall the app, or run `npm run fetch-tools` in development.");
    return [];
  }
  const list = await run(ideviceId, ["-l"], 10_000);
  if (!list.ok && /usbmux|connect/i.test(list.stderr)) {
    problems.push("Apple's USB service is not running. Install \"Apple Devices\" from the Microsoft Store (or iTunes), then reconnect the iPhone.");
    return [];
  }
  const udids = list.stdout.split(/\r?\n/).map((l) => l.trim().split(/\s+/)[0]).filter(Boolean);
  const pairTool = findTool("ios", "idevicepair");
  const infoTool = findTool("ios", "ideviceinfo");

  return Promise.all(
    udids.map(async (udid): Promise<ConnectedPhone> => {
      const validate = pairTool ? await run(pairTool, ["-u", udid, "validate"], 10_000) : null;
      if (validate && !validate.ok) {
        // Asking to pair is what makes the phone show "Trust This Computer?".
        const pair = pairTool ? await run(pairTool, ["-u", udid, "pair"], 10_000) : null;
        if (!pair?.ok) {
          const text = `${pair?.stdout ?? ""} ${pair?.stderr ?? ""}`;
          return {
            platform: "ios",
            id: udid,
            name: "iPhone",
            state: "needs_trust",
            message: /passcode/i.test(text)
              ? "Unlock the iPhone with its passcode, then press Check again."
              : "On the iPhone, tap Trust and enter the passcode, then press Check again.",
          };
        }
      }
      const name = (await output(infoTool, ["-u", udid, "-k", "ProductType"]))?.trim() ?? null;
      return { platform: "ios", id: udid, name: name ? `iPhone (${name})` : "iPhone", state: "ready", message: null };
    }),
  );
}

async function collectIos(udid: string): Promise<RawIosOutput> {
  const info = findTool("ios", "ideviceinfo");
  const diag = findTool("ios", "idevicediagnostics");
  const [all, diskUsage, batteryDomain, batteryIoreg] = await Promise.all([
    output(info, ["-u", udid]),
    output(info, ["-u", udid, "-q", "com.apple.disk_usage"]),
    output(info, ["-u", udid, "-q", "com.apple.mobile.battery"]),
    output(diag, ["-u", udid, "ioregentry", "AppleSmartBattery"], 20_000),
  ]);
  return { info: all, diskUsage, batteryDomain, batteryIoreg };
}

// ----------------------------------------------------------------- shared --

export async function readPhone(platform: DiagnosticPlatform, id: string): Promise<DeviceReadings> {
  if (id === "mock-iphone") return iosReadings(mockRawIos());
  if (id === "mock-android") return androidReadings(mockRawAndroid());
  return platform === "ios" ? iosReadings(await collectIos(id)) : androidReadings(await collectAndroid(id));
}

export function toolsPresent(): { adb: boolean; libimobiledevice: boolean } {
  return { adb: Boolean(findTool("android", "adb")), libimobiledevice: Boolean(findTool("ios", "ideviceinfo")) };
}
