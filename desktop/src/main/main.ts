import { app, BrowserWindow, ipcMain, shell } from "electron";
import { mkdirSync, writeFileSync } from "node:fs";
import { hostname } from "node:os";
import { join } from "node:path";

import { evaluateReadings, readingFacts, summarize } from "../../../lib/diagnostics/evaluate";
import type { DiagnosticPlatform } from "../../../lib/diagnostics/types";
import { CHANNELS, type AppInfo, type DiagnoseResult, type NewTicketInput, type UploadInput } from "../shared/ipc";
import * as api from "./api";
import { DEFAULT_SERVER_URL, loadConnection, normalizeServerUrl, saveConnection } from "./config";
import { readPhone, scanPhones, toolsPresent, type MockMode } from "./devices";

/**
 * Repairs helper PC app — main process.
 *
 * Today it does one job: USB phone diagnostics at the counter. It is laid out
 * to grow into the desktop app for the whole platform: it already signs in to
 * the shop (a paired, revocable token per PC), and "Open Repairs helper"
 * loads the web app itself in a window of its own.
 *
 * Flags (development):
 *   --mock=ios|android|both   pretend phones, answering with sample output
 *   --mock-server             answer the shop API locally with sample data
 *   --smoke                   start hidden, run one diagnosis end to end, exit
 *   --screenshots=DIR         save the window at several sizes, then exit
 */

const argv = process.argv.slice(1);
const flag = (name: string) => argv.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
const flagValue = (name: string) => flag(name)?.split("=").slice(1).join("=") ?? null;

const mockArg = flagValue("mock") ?? process.env.RH_MOCK_DEVICE ?? "";
const mockDevices: MockMode = {
  ios: mockArg === "ios" || mockArg === "both",
  android: mockArg === "android" || mockArg === "both",
};
const mockServer = Boolean(flag("mock-server")) || process.env.RH_MOCK_SERVER === "1";
const smoke = Boolean(flag("smoke"));
const screenshotDir = flagValue("screenshots");
const APP_VERSION = typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "0.0.0";

let conn = { ...loadConnection(), mock: mockServer, appVersion: APP_VERSION };
// The local sample server starts signed in, so --mock-server opens on the phones screen.
if (mockServer && !conn.token) conn = { ...conn, token: `rhd_${"0".repeat(40)}` };
let mainWindow: BrowserWindow | null = null;

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1024,
    minHeight: 700,
    show: !smoke && !screenshotDir,
    backgroundColor: "#ffffff",
    title: "Repairs helper",
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, "../preload/preload.js"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  // The app window shows only the bundled UI. Links go to the real browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    void openExternalSafe(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (event) => event.preventDefault());
  void win.loadFile(join(__dirname, "../renderer/index.html"));
  return win;
}

async function openExternalSafe(url: string): Promise<void> {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") await shell.openExternal(parsed.toString());
  } catch {
    /* not a URL: ignore */
  }
}

/** The whole web app in its own window, signed in the normal way. The seed of the platform desktop app. */
function openWebApp(path = "/counter"): void {
  const web = new BrowserWindow({
    width: 1366,
    height: 860,
    minWidth: 1024,
    minHeight: 700,
    title: "Repairs helper",
    autoHideMenuBar: true,
    webPreferences: { partition: "persist:web", contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  const origin = new URL(conn.serverUrl).origin;
  web.webContents.setWindowOpenHandler(({ url }) => {
    void openExternalSafe(url);
    return { action: "deny" };
  });
  web.webContents.on("will-navigate", (event, url) => {
    if (new URL(url).origin !== origin) {
      event.preventDefault();
      void openExternalSafe(url);
    }
  });
  void web.loadURL(`${origin}${path.startsWith("/") ? path : "/counter"}`);
}

async function info(): Promise<AppInfo> {
  let signedIn: AppInfo["signedIn"] = null;
  if (conn.token) {
    const result = await api.me(conn);
    if (result.ok) signedIn = result.data;
  }
  return {
    version: APP_VERSION,
    serverUrl: conn.serverUrl,
    mock: { devices: mockDevices.ios || mockDevices.android, server: mockServer },
    signedIn,
    tools: toolsPresent(),
  };
}

async function diagnose(platform: DiagnosticPlatform, id: string): Promise<DiagnoseResult> {
  try {
    const readings = await readPhone(platform, id);
    const checks = evaluateReadings(readings);
    return { ok: true, readings, checks, facts: readingFacts(readings), summary: summarize(checks) };
  } catch (error) {
    return { ok: false, error: `Reading the phone failed: ${error instanceof Error ? error.message : String(error)}` };
  }
}

function registerIpc(): void {
  ipcMain.handle(CHANNELS.info, () => info());
  ipcMain.handle(CHANNELS.pair, async (_e, serverUrl: string, code: string) => {
    const url = normalizeServerUrl(String(serverUrl || DEFAULT_SERVER_URL));
    if (!url) return { ok: false, error: "Enter the web address of your Repairs helper, starting with https://" };
    const attempt = { ...conn, serverUrl: url, token: null };
    const result = await api.pair(attempt, String(code ?? ""), hostname().slice(0, 60) || "Shop PC");
    if (!result.ok) return result;
    if (!mockServer) saveConnection(url, result.data.token);
    conn = { ...conn, serverUrl: url, token: result.data.token };
    const { token: _token, ...signedIn } = result.data;
    return { ok: true, data: signedIn };
  });
  ipcMain.handle(CHANNELS.signOut, async () => {
    await api.signOut(conn);
    if (!mockServer) saveConnection(conn.serverUrl, null);
    conn = { ...conn, token: null };
  });
  ipcMain.handle(CHANNELS.openPairPage, (_e, serverUrl: string) => {
    const url = normalizeServerUrl(String(serverUrl || conn.serverUrl)) ?? conn.serverUrl;
    return openExternalSafe(`${url}/settings/desktop`);
  });
  ipcMain.handle(CHANNELS.openWebApp, (_e, path?: string) => openWebApp(typeof path === "string" ? path : undefined));
  ipcMain.handle(CHANNELS.openExternal, (_e, url: string) => openExternalSafe(String(url)));
  ipcMain.handle(CHANNELS.scan, () => scanPhones(mockDevices));
  ipcMain.handle(CHANNELS.diagnose, (_e, platform: DiagnosticPlatform, id: string) =>
    diagnose(platform === "ios" ? "ios" : "android", String(id)),
  );
  ipcMain.handle(CHANNELS.searchTickets, (_e, q: string) => api.searchTickets(conn, String(q ?? "")));
  ipcMain.handle(CHANNELS.searchCustomers, (_e, q: string) => api.searchCustomers(conn, String(q ?? "")));
  ipcMain.handle(CHANNELS.createTicket, (_e, input: NewTicketInput) => api.createTicket(conn, input));
  ipcMain.handle(CHANNELS.upload, (_e, input: UploadInput) => {
    const checks = evaluateReadings(input.readings);
    return api.upload(conn, input, summarize(checks, input.staffChecks));
  });
}

// ------------------------------------------------------------ smoke test --

async function runSmoke(win: BrowserWindow): Promise<void> {
  const report = await win.webContents.executeJavaScript(`(async () => {
    const info = await window.rh.info();
    const scan = await window.rh.scan();
    const results = [];
    for (const phone of scan.phones) {
      const r = await window.rh.diagnose(phone.platform, phone.id);
      results.push({ phone: phone.name, ok: r.ok, summary: r.ok ? r.summary : r.error,
        checks: r.ok ? r.checks.map(c => c.id + "=" + c.status) : [] });
    }
    return { version: info.version, mock: info.mock, phones: scan.phones.length, results,
      ui: Boolean(document.querySelector('[data-screen]')) };
  })()`);
  console.log(JSON.stringify(report, null, 2));
  const ok = report.ui && report.phones > 0 && report.results.every((r: { ok: boolean }) => r.ok);
  app.exit(ok ? 0 : 1);
}

// --------------------------------------------------------- screenshots ----

const SIZES = [
  [1024, 700],
  [1280, 800],
  [1366, 768],
  [1920, 1080],
] as const;

async function runScreenshots(win: BrowserWindow, dir: string): Promise<void> {
  mkdirSync(dir, { recursive: true });
  const states: { name: string; script: string }[] = [
    { name: "connect", script: "window.__rhTest.show('connect')" },
    { name: "phones", script: "window.__rhTest.show('main')" },
    { name: "report", script: "window.__rhTest.diagnoseFirst()" },
    { name: "attach", script: "window.__rhTest.diagnoseFirst().then(() => window.__rhTest.openAttach())" },
  ];
  const problems: string[] = [];
  for (const state of states) {
    for (const [width, height] of SIZES) {
      win.setContentSize(width, height);
      await win.webContents.executeJavaScript(`Promise.resolve(${state.script})`);
      await new Promise((r) => setTimeout(r, 350));
      const overflow = await win.webContents.executeJavaScript(
        "({ x: document.documentElement.scrollWidth - document.documentElement.clientWidth })",
      );
      if (overflow.x > 0) problems.push(`${state.name} ${width}x${height}: ${overflow.x}px horizontal overflow`);
      const image = await win.webContents.capturePage();
      writeFileSync(join(dir, `desktop-app-${state.name}-${width}x${height}.png`), image.toPNG());
    }
  }
  console.log(JSON.stringify({ saved: dir, problems }, null, 2));
  app.exit(problems.length ? 1 : 0);
}

// ------------------------------------------------------------- lifecycle --

if (!app.requestSingleInstanceLock() && !smoke && !screenshotDir) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
  void app.whenReady().then(() => {
    registerIpc();
    mainWindow = createWindow();
    if (smoke || screenshotDir) {
      mainWindow.webContents.once("did-finish-load", () => {
        setTimeout(() => {
          const work = smoke ? runSmoke(mainWindow!) : runScreenshots(mainWindow!, screenshotDir!);
          work.catch((error) => {
            console.error(error);
            app.exit(1);
          });
        }, 500);
      });
    }
  });
  app.on("window-all-closed", () => app.quit());
}
