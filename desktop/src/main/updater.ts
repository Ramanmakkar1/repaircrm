import { app, Notification } from "electron";
import { autoUpdater } from "electron-updater";

import type { UpdateStatus } from "../shared/shell-ipc";
import { log } from "./log";
import { getSettings, onSettingsChange } from "./settings-store";
import { CHECK_INTERVAL_MS, FIRST_CHECK_DELAY_MS, updaterOptions, updatesEnabled } from "./update-config";

/**
 * Auto-update with electron-updater (GitHub Releases, see update-config.ts).
 * Downloads quietly; when an update is ready the app says so once (a
 * notification, the toolbar and Settings) and installs it on the next quit,
 * or straight away with "Restart to update".
 */


let status: UpdateStatus = { state: "idle", message: "" };
const listeners = new Set<(status: UpdateStatus) => void>();
let manual = false;

function set(next: UpdateStatus): void {
  status = next;
  for (const listener of listeners) listener(next);
}

export function updateStatus(): UpdateStatus {
  return status;
}

export function onUpdateStatus(listener: (status: UpdateStatus) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function startUpdater(): void {
  const enabled = updatesEnabled({ isPackaged: app.isPackaged, platform: process.platform, env: process.env });
  if (!enabled.enabled) {
    set({ state: "disabled", message: enabled.reason });
    log.info(`updates off: ${enabled.reason}`);
    return;
  }

  const apply = () => Object.assign(autoUpdater, updaterOptions(getSettings().updates.channel));
  apply();
  onSettingsChange(apply);
  autoUpdater.logger = { info: (m: unknown) => log.info(`updater: ${m}`), warn: (m: unknown) => log.warn(`updater: ${m}`), error: (m: unknown) => log.error(`updater: ${m}`), debug: () => {} };

  autoUpdater.on("checking-for-update", () => set({ state: "checking", message: "Looking for an update…" }));
  autoUpdater.on("update-not-available", () => set({ state: "none", message: `You have the latest version (${app.getVersion()}).` }));
  autoUpdater.on("update-available", (info) => set({ state: "available", message: `Version ${info.version} found. Downloading…` }));
  autoUpdater.on("download-progress", (p) => set({ state: "downloading", message: `Downloading the update… ${Math.round(p.percent)}%`, percent: p.percent }));
  autoUpdater.on("update-downloaded", (info) => {
    set({ state: "ready", version: info.version, message: `Version ${info.version} is ready. It installs when you restart the app.` });
    if (Notification.isSupported()) {
      const note = new Notification({ title: "Update ready", body: `Repairs helper ${info.version} installs the next time the app restarts.` });
      note.on("click", () => installNow());
      note.show();
    }
  });
  autoUpdater.on("error", (error) => {
    log.error("update check failed", error);
    // Background checks fail quietly (offline counter, rate limits); a check
    // somebody asked for says what happened.
    if (manual || status.state === "checking") set({ state: "error", message: "Could not check for updates. Try again later." });
  });

  setTimeout(() => void check(false), FIRST_CHECK_DELAY_MS);
  setInterval(() => void check(false), CHECK_INTERVAL_MS);
}

export async function check(byHand: boolean): Promise<UpdateStatus> {
  if (status.state === "disabled" || status.state === "ready") return status;
  manual = byHand;
  try {
    await autoUpdater.checkForUpdates();
  } catch (error) {
    log.error("checkForUpdates threw", error);
    set({ state: "error", message: "Could not check for updates. Try again later." });
  }
  return status;
}

export function installNow(): void {
  if (status.state !== "ready") return;
  setImmediate(() => autoUpdater.quitAndInstall(false, true));
}
