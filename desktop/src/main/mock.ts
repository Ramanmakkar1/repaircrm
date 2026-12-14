import type { RawAndroidOutput } from "../../../lib/diagnostics/android";
import type { RawIosOutput } from "../../../lib/diagnostics/ios";
import androidCamera from "../../../tests/fixtures/diagnostics/android-camera.txt";
import androidDf from "../../../tests/fixtures/diagnostics/android-df.txt";
import androidBattery from "../../../tests/fixtures/diagnostics/android-dumpsys-battery.txt";
import androidFeatures from "../../../tests/fixtures/diagnostics/android-features.txt";
import androidGetprop from "../../../tests/fixtures/diagnostics/android-getprop.txt";
import androidDensity from "../../../tests/fixtures/diagnostics/android-wm-density.txt";
import androidSize from "../../../tests/fixtures/diagnostics/android-wm-size.txt";
import iosBatteryDomain from "../../../tests/fixtures/diagnostics/ios-battery-domain.txt";
import iosIoreg from "../../../tests/fixtures/diagnostics/ios-battery-ioreg.xml";
import iosDisk from "../../../tests/fixtures/diagnostics/ios-disk-usage.txt";
import iosInfo from "../../../tests/fixtures/diagnostics/ios-ideviceinfo.txt";

/**
 * --mock mode: a pretend iPhone and Android phone that answer with the same
 * sample tool output the web app's tests use (tests/fixtures/diagnostics).
 * For development and the smoke test; never shown unless --mock is passed.
 */
export function mockRawIos(): RawIosOutput {
  return { info: iosInfo, diskUsage: iosDisk, batteryDomain: iosBatteryDomain, batteryIoreg: iosIoreg };
}

export function mockRawAndroid(): RawAndroidOutput {
  return {
    adbSerial: "MOCK0001",
    getprop: androidGetprop,
    dumpsysBattery: androidBattery,
    chargeFull: "3712000",
    chargeFullDesign: "4355000",
    cycleCount: "431",
    df: androidDf,
    wmSize: androidSize,
    wmDensity: androidDensity,
    features: androidFeatures,
    cameraDump: androidCamera,
    whichSu: "",
    wifiOn: "1",
    bluetoothOn: "0",
  };
}
