import { app } from "electron";
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { delimiter, join } from "node:path";

/**
 * Finding and running the USB command-line tools.
 *
 *   Android: adb.exe (Android SDK platform-tools)
 *   iPhone:  idevice_id, ideviceinfo, idevicepair, idevicediagnostics
 *            (libimobiledevice). On Windows these talk to Apple's USB service
 *            from "Apple Devices" / iTunes, which must be installed.
 *
 * Search order: the copy shipped with the installer (resources/tools/...),
 * then desktop/vendor/... in development, then PATH (and Homebrew on a Mac).
 */

const exe = (name: string) => (process.platform === "win32" ? `${name}.exe` : name);

function candidateDirs(kind: "android" | "ios"): string[] {
  const dirs: string[] = [];
  if (app.isPackaged) dirs.push(join(process.resourcesPath, "tools", kind));
  dirs.push(join(app.getAppPath(), "vendor", kind));
  if (kind === "android") dirs.push(join(app.getAppPath(), "vendor", "android", "platform-tools"));
  for (const dir of (process.env.PATH ?? "").split(delimiter)) if (dir) dirs.push(dir);
  // A Mac app opened from Finder gets a bare PATH: look where Homebrew puts
  // `brew install libimobiledevice android-platform-tools`.
  if (process.platform === "darwin") dirs.push("/opt/homebrew/bin", "/usr/local/bin");
  return dirs;
}

const found = new Map<string, string | null>();

export function findTool(kind: "android" | "ios", name: string): string | null {
  const key = `${kind}:${name}`;
  if (found.has(key)) return found.get(key) ?? null;
  const path = candidateDirs(kind).map((dir) => join(dir, exe(name))).find((p) => existsSync(p)) ?? null;
  found.set(key, path);
  return path;
}

export type RunResult = { ok: boolean; stdout: string; stderr: string };

/** Runs a tool with a timeout and no console window. Never throws. */
export function run(path: string, args: string[], timeoutMs = 15_000): Promise<RunResult> {
  return new Promise((resolve) => {
    execFile(
      path,
      args,
      { timeout: timeoutMs, windowsHide: true, maxBuffer: 8 * 1024 * 1024, encoding: "utf8" },
      (error, stdout, stderr) => {
        resolve({ ok: !error, stdout: String(stdout ?? ""), stderr: String(stderr ?? "") || (error ? String(error.message) : "") });
      },
    );
  });
}

/** stdout when the command worked and printed something, otherwise null. */
export async function output(path: string | null, args: string[], timeoutMs?: number): Promise<string | null> {
  if (!path) return null;
  const result = await run(path, args, timeoutMs);
  return result.ok && result.stdout.trim() ? result.stdout : null;
}
