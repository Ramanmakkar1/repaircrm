import { readFileSync } from "node:fs";

import { load } from "js-yaml";
import { describe, expect, it } from "vitest";

import { UPDATE_FEED, updaterOptions, updatesEnabled } from "../src/main/update-config";

const builder = load(readFileSync(new URL("../electron-builder.yml", import.meta.url), "utf8")) as Record<string, unknown>;
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as Record<string, Record<string, string>>;

describe("updates", () => {
  it("are published where the app looks for them, as drafts", () => {
    const publish = (builder.publish as Record<string, unknown>[])[0];
    expect(publish).toMatchObject({ provider: UPDATE_FEED.provider, owner: UPDATE_FEED.owner, repo: UPDATE_FEED.repo, releaseType: "draft" });
  });

  it("never publish from the everyday package scripts", () => {
    expect(pkg.scripts.package).toContain("--publish never");
    expect(pkg.scripts["package:dir"]).toContain("--publish never");
    expect(pkg.dependencies["electron-updater"]).toBeTruthy();
  });

  it("run only in the installed app", () => {
    const env = { isPackaged: true, platform: "win32" as const, env: {} };
    expect(updatesEnabled(env)).toEqual({ enabled: true });
    expect(updatesEnabled({ ...env, isPackaged: false }).enabled).toBe(false);
    expect(updatesEnabled({ ...env, env: { RH_DISABLE_UPDATES: "1" } }).enabled).toBe(false);
    expect(updatesEnabled({ ...env, env: { PORTABLE_EXECUTABLE_DIR: "C:\\x" } }).enabled).toBe(false);
    expect(updatesEnabled({ ...env, platform: "darwin", macSigned: false }).enabled).toBe(false);
  });

  it("download quietly, install on quit, and take pre-releases only on beta", () => {
    expect(updaterOptions("stable")).toEqual({ autoDownload: true, autoInstallOnAppQuit: true, allowPrerelease: false, allowDowngrade: false });
    expect(updaterOptions("beta").allowPrerelease).toBe(true);
  });

  it("register the repairshelper:// scheme the Google hand-off returns to", () => {
    const protocols = builder.protocols as { schemes: string[] }[];
    expect(protocols.flatMap((p) => p.schemes)).toContain("repairshelper");
    expect(builder.appId).toBe("com.repairshelper.desktop");
  });
});
