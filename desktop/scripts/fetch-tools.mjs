// Downloads the USB command-line tools into desktop/vendor/ so `npm run dev`
// and `npm run package` can use and ship them.
//
//   vendor/android/  adb.exe + AdbWinApi.dll + AdbWinUsbApi.dll
//                    from Google's Android SDK platform-tools (always the latest).
//   vendor/ios/      idevice_id.exe, ideviceinfo.exe, idevicepair.exe,
//                    idevicediagnostics.exe and their DLLs (libimobiledevice).
//                    There is no single official Windows download, so give the
//                    zip you have vetted:  LIBIMOBILEDEVICE_ZIP_URL=https://…zip
//                    (optionally LIBIMOBILEDEVICE_SHA256=… to pin it).
//
// Licences: platform-tools ship under the Android SDK licence; libimobiledevice
// is LGPL-2.1 (ship its licence text and keep the DLLs replaceable).
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const vendor = join(root, "vendor");

async function download(url, sha256) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (sha256) {
    const actual = createHash("sha256").update(bytes).digest("hex");
    if (actual !== sha256.toLowerCase()) throw new Error(`${url}: sha256 ${actual} does not match ${sha256}`);
  }
  const dir = mkdtempSync(join(tmpdir(), "rh-tools-"));
  const zip = join(dir, "download.zip");
  writeFileSync(zip, bytes);
  const out = join(dir, "out");
  mkdirSync(out);
  // bsdtar ships with Windows 10+ and reads zip files.
  execFileSync("tar", ["-xf", zip, "-C", out], { stdio: "inherit" });
  return out;
}

/** Copies every file found anywhere under `from` whose name passes `keep` into `to` (flat). */
function collect(from, to, keep) {
  mkdirSync(to, { recursive: true });
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (keep(name)) cpSync(path, join(to, name));
    }
  };
  walk(from);
}

const android = await download("https://dl.google.com/android/repository/platform-tools-latest-windows.zip", process.env.PLATFORM_TOOLS_SHA256);
rmSync(join(vendor, "android"), { recursive: true, force: true });
collect(android, join(vendor, "android"), (n) => /^(adb\.exe|AdbWinApi\.dll|AdbWinUsbApi\.dll|NOTICE\.txt)$/i.test(n));
console.log("Android platform-tools ->", join(vendor, "android"));

if (process.env.LIBIMOBILEDEVICE_ZIP_URL) {
  const ios = await download(process.env.LIBIMOBILEDEVICE_ZIP_URL, process.env.LIBIMOBILEDEVICE_SHA256);
  rmSync(join(vendor, "ios"), { recursive: true, force: true });
  collect(ios, join(vendor, "ios"), (n) => /\.(exe|dll)$/i.test(n) || /^(COPYING|LICENSE)/i.test(n));
  const need = ["idevice_id.exe", "ideviceinfo.exe", "idevicepair.exe", "idevicediagnostics.exe"];
  const missing = need.filter((n) => !existsSync(join(vendor, "ios", n)));
  if (missing.length) throw new Error(`The libimobiledevice zip is missing: ${missing.join(", ")}`);
  console.log("libimobiledevice ->", join(vendor, "ios"));
} else {
  console.log("Skipped iPhone tools: set LIBIMOBILEDEVICE_ZIP_URL to a vetted Windows build of libimobiledevice.");
}
