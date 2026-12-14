/**
 * Where updates come from, and when the app looks. Pure, unit tested (the
 * test also checks electron-builder.yml publishes to the same place).
 *
 * Releases are GitHub Releases of Ramanmakkar1/repaircrm. electron-builder
 * writes this into the installed app (resources/app-update.yml) when it
 * builds; `npm run package` never publishes (`--publish never`). To ship an
 * update: bump `version` in package.json, build with GH_TOKEN set and
 * `npm run release` (a DRAFT release is created), then publish the draft on
 * GitHub. Installed apps see it within hours. desktop/README.md → "Updates".
 *
 * If that repository stays private, installed apps cannot read its releases
 * without a token, and a token must never ship inside the app. Point
 * `owner`/`repo` here and in electron-builder.yml at a PUBLIC releases-only
 * repository instead (or a `generic` provider on repairshelper.com).
 */

export const UPDATE_FEED = { provider: "github", owner: "Ramanmakkar1", repo: "repaircrm" } as const;

/** First look a minute after start (the counter is busy at opening), then every four hours. */
export const FIRST_CHECK_DELAY_MS = 60_000;
export const CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000;

export type UpdaterEnvironment = {
  isPackaged: boolean;
  platform: NodeJS.Platform;
  env: Record<string, string | undefined>;
  /** Mac builds can only update when signed; set by the build. */
  macSigned?: boolean;
};

/** Whether to run the updater at all, and if not, why (shown in Settings). */
export function updatesEnabled(e: UpdaterEnvironment): { enabled: true } | { enabled: false; reason: string } {
  if (e.env.RH_DISABLE_UPDATES === "1") return { enabled: false, reason: "Updates are turned off on this PC (RH_DISABLE_UPDATES)." };
  if (!e.isPackaged) return { enabled: false, reason: "Updates run in the installed app only (this is a development run)." };
  if (e.env.PORTABLE_EXECUTABLE_DIR) return { enabled: false, reason: "The portable app does not update itself; download the installer." };
  if (e.platform === "darwin" && e.macSigned === false) return { enabled: false, reason: "Unsigned Mac builds cannot update themselves." };
  return { enabled: true };
}

/** electron-updater options for a channel. Beta also takes pre-releases (1.2.0-beta.1). */
export function updaterOptions(channel: "stable" | "beta") {
  return {
    autoDownload: true,
    autoInstallOnAppQuit: true,
    allowPrerelease: channel === "beta",
    allowDowngrade: false,
  };
}
