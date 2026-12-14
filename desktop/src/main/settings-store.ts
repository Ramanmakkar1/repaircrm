import { app } from "electron";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { applySettingsPatch, parseStoredSettings, type Settings } from "../shared/settings";
import { log } from "./log";

/**
 * settings.json in the app's data folder. Read once at start; every change is
 * written straight away (to a temp file, then renamed, so a power cut never
 * leaves half a file). Listeners hear every change.
 */

let current: Settings | null = null;
const listeners = new Set<(settings: Settings) => void>();

function file(): string {
  const dir = app.getPath("userData");
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  return join(dir, "settings.json");
}

export function getSettings(): Settings {
  if (current) return current;
  try {
    current = parseStoredSettings(JSON.parse(readFileSync(file(), "utf8")));
  } catch {
    current = parseStoredSettings(null);
  }
  return current;
}

function save(next: Settings): Settings {
  current = next;
  try {
    const path = file();
    writeFileSync(`${path}.tmp`, JSON.stringify(next, null, 2), "utf8");
    renameSync(`${path}.tmp`, path);
  } catch (error) {
    log.error("saving settings failed", error);
  }
  for (const listener of listeners) listener(next);
  return next;
}

/** A change from a screen: validated field by field (shared/settings.ts). */
export function patchSettings(patch: unknown): Settings {
  return save(applySettingsPatch(getSettings(), patch));
}

/** The app's own fields (window bounds, zoom, hints), set by the main process only. */
export function setInternal(partial: Partial<Pick<Settings, "zoom" | "mainWindow" | "diagnosticsWindow" | "trayHintShown">>): Settings {
  return save(parseStoredSettings({ ...getSettings(), ...partial }));
}

export function onSettingsChange(listener: (settings: Settings) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
