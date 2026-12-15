import { app, BrowserWindow, dialog, Menu, nativeImage, Notification, session, shell as osShell, type IpcMainInvokeEvent, type Tray } from "electron";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { SHELL, WEB, type SettingsView } from "../shared/shell-ipc";
import { normalizeServerUrl } from "./config";
import type { MockMode } from "./devices";
import { Diagnostics } from "./diagnostics";
import { completeUrl, PendingGoogleSignIn, systemBrowserGoogleUrl } from "./google-auth";
import { appSite, handle, localPage } from "./ipc";
import { log, logDir } from "./log";
import { buildMenu, type MenuActions } from "./menu";
import { listPrinters, openCashDrawer, printContents, printReceiptAndKick, testPrint } from "./printing";
import { externalOpened, hardenSession, installGlobalGuards, openExternalSafe, securePreferences, webSession } from "./security";
import { getSettings, onSettingsChange, patchSettings, setInternal } from "./settings-store";
import { MainShell } from "./shell";
import { createTray, updateTray, type TrayActions } from "./tray";
import { check as checkForUpdates, installNow, onUpdateStatus, startUpdater, updateStatus } from "./updater";
import { deepLinkFromArgv, parseDeepLink, printKindForPath, PROTOCOL } from "./urls";
import * as valid from "./validate";

/**
 * Repairs helper for Windows (and macOS) — main process.
 *
 * The main window is the shop's Repairs helper itself (the live web app) in a
 * native frame (shell.ts), with what a browser tab cannot do around it:
 * phone diagnostics over USB (diagnostics.ts), silent printing to the
 * counter's printers and the cash drawer (printing.ts), a tray, deep links,
 * auto-update (updater.ts) and Google sign-in through the system browser
 * (google-auth.ts).
 *
 * Flags:
 *   --server=URL              use another Repairs helper (dev: http://localhost:3020)
 *   --hidden                  start in the tray (used by "launch at sign-in")
 *   --mock=ios|android|both   pretend phones, answering with sample output
 *   --mock-server             answer the diagnostics API locally with sample data
 *   --smoke                   start, load the site, open diagnostics, read the
 *                             sample phones, open Settings, print JSON, exit 0/1
 *   --screenshots=DIR         save every screen at 1024x700, 1366x768 and 1920x1080, exit
 */

const argv = process.argv.slice(1);
const flag = (name: string) => argv.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
const flagValue = (name: string) => flag(name)?.split("=").slice(1).join("=") ?? null;

const mockArg = flagValue("mock") ?? process.env.RH_MOCK_DEVICE ?? "";
const mockDevices: MockMode = { ios: mockArg === "ios" || mockArg === "both", android: mockArg === "android" || mockArg === "both" };
const mockServer = Boolean(flag("mock-server")) || process.env.RH_MOCK_SERVER === "1";
const smoke = Boolean(flag("smoke"));
const screenshotDir = flagValue("screenshots");
const testRun = smoke || Boolean(screenshotDir);
const startHidden = Boolean(flag("hidden"));
const serverFlag = flagValue("server");
const VERSION = typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : app.getVersion();

if (serverFlag) process.env.RH_SERVER_URL = normalizeServerUrl(serverFlag) ?? process.env.RH_SERVER_URL;
// Test runs never touch the real settings, pairing or cookies of this PC, and open nothing in the browser.
if (testRun) {
  app.setPath("userData", join(tmpdir(), `repairs-helper-test-${process.pid}`));
  process.env.RH_DRY_EXTERNAL = "1";
}

const DIST = resolve(__dirname, "..");
const RENDERER = join(DIST, "renderer");
const ASSETS = join(DIST, "assets");
const PRELOAD = {
  diagnostics: join(DIST, "preload/preload.js"),
  shell: join(DIST, "preload/shell-preload.js"),
  web: join(DIST, "preload/web-preload.js"),
};

app.setName("Repairs helper");
if (process.platform === "win32") app.setAppUserModelId("com.repairshelper.desktop");
// The site sees an ordinary Chrome plus our token (no "Electron/…"), so it can tell the desktop app apart.
app.userAgentFallback = `${app.userAgentFallback.replace(/\s(Electron|repairs-helper-desktop|Repairs helper)\/\S+/gi, "")} RepairsHelperDesktop/${VERSION}`;
app.enableSandbox();

let mainShell: MainShell | null = null;
let diagnostics: Diagnostics | null = null;
let settingsWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let quitting = false;
const pendingGoogle = new PendingGoogleSignIn();
const queuedLinks: string[] = [];
const icon = () => nativeImage.createFromPath(join(ASSETS, process.platform === "win32" ? "icon.ico" : "icon.png"));

const origin = () => new URL(diagnostics?.serverUrl ?? process.env.RH_SERVER_URL ?? "https://repairshelper.com").origin;

// ------------------------------------------------------------- actions ----

function showMain(path?: string | null): void {
  if (!mainShell) return;
  const win = mainShell.window;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
  if (path) mainShell.loadPath(path);
}

/** Diagnostics for the repair on screen (or the one given). */
function openDiagnostics(ticketId?: string | null): void {
  const id = ticketId === undefined ? (mainShell?.currentTicketId() ?? null) : ticketId;
  void diagnostics?.open(id);
}

function openSettings(show = true): BrowserWindow {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    if (show) {
      settingsWindow.show();
      settingsWindow.focus();
    }
    return settingsWindow;
  }
  const win = new BrowserWindow({
    width: 820,
    height: 760,
    minWidth: 640,
    minHeight: 560,
    show: false,
    title: "Settings · Repairs helper",
    backgroundColor: "#ffffff",
    autoHideMenuBar: true,
    icon: icon(),
    webPreferences: securePreferences({ preload: PRELOAD.shell }),
  });
  win.removeMenu();
  win.webContents.setWindowOpenHandler(({ url }) => {
    void openExternalSafe(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (event) => event.preventDefault());
  win.once("ready-to-show", () => show && win.show());
  win.on("closed", () => (settingsWindow = null));
  void win.loadFile(join(RENDERER, "settings.html"));
  settingsWindow = win;
  return win;
}

/** The page the person is looking at: a print preview window, or the app. */
function focusedWebContents() {
  const focused = BrowserWindow.getFocusedWindow();
  if (focused && focused.webContents.session === webSession()) return focused.webContents;
  return mainShell?.web.webContents ?? null;
}

async function printFocused(): Promise<void> {
  const contents = focusedWebContents();
  if (!contents) return;
  const url = contents.getURL();
  const kind = (url.startsWith(`${origin()}/`) && printKindForPath(new URL(url).pathname)) || "document";
  const result = kind === "receipt" ? await printReceiptAndKick(contents) : await printContents(contents, kind);
  if (!result.ok && result.error !== "Printing was cancelled.") notify("Could not print", result.error);
}

async function kickDrawer(): Promise<void> {
  const contents = mainShell?.web.webContents;
  if (!contents) return;
  const result = await openCashDrawer(contents);
  if (!result.ok) notify("Cash drawer", result.error);
}

function notify(title: string, body: string): void {
  if (Notification.isSupported()) new Notification({ title, body, icon: icon() }).show();
  else log.info(`${title}: ${body}`);
}

function drawerReady(): boolean {
  const s = getSettings();
  return s.drawer.enabled && Boolean(s.printers.receipt);
}

const menuActions: MenuActions = {
  newRepair: () => showMain("/tickets/new"),
  pos: () => showMain("/pos"),
  counter: () => showMain("/counter"),
  diagnose: () => openDiagnostics(),
  print: () => void printFocused(),
  openDrawer: () => void kickDrawer(),
  settings: () => openSettings(),
  back: () => mainShell?.navigate("back"),
  forward: () => mainShell?.navigate("forward"),
  reload: () => mainShell?.navigate("reload"),
  hardReload: () => mainShell?.navigate("hard-reload"),
  zoom: (delta) => mainShell?.zoom(delta),
  checkForUpdates: () => {
    openSettings();
    void checkForUpdates(true);
  },
  installUpdate: () => installNow(),
  openHelp: () => void openExternalSafe(`${origin()}/guides`),
  reportProblem: () => showMain("/feedback"),
  openLogs: () => void osShell.openPath(logDir()),
  about: () => {
    void dialog.showMessageBox({
      type: "info",
      title: "About Repairs helper",
      message: `Repairs helper ${VERSION}`,
      detail: `Connected to ${origin()}\nElectron ${process.versions.electron} · Chromium ${process.versions.chrome}`,
      icon: icon(),
    });
  },
  quit: () => {
    quitting = true;
    app.quit();
  },
};

const trayActions: TrayActions = {
  show: () => showMain(),
  newRepair: menuActions.newRepair,
  diagnose: () => openDiagnostics(null),
  pos: menuActions.pos,
  openDrawer: menuActions.openDrawer,
  settings: menuActions.settings,
  quit: menuActions.quit,
};

function refreshMenus(): void {
  const state = { drawerReady: drawerReady(), updateReady: updateStatus().state === "ready", devTools: !app.isPackaged };
  Menu.setApplicationMenu(buildMenu(menuActions, state));
  if (tray) updateTray(tray, trayActions, state);
}

// --------------------------------------------------- Google and deep links --

function googleSignIn(url: string): void {
  if (new URL(url).searchParams.get("intent") === "link") {
    void dialog.showMessageBox({
      type: "info",
      title: "Connect Google",
      message: "Connect your Google account from repairshelper.com in your web browser.",
      detail: "After that, “Continue with Google” works in this app too.",
    });
    return;
  }
  const { challenge } = pendingGoogle.start();
  const target = systemBrowserGoogleUrl(url, origin(), challenge);
  if (!target) return;
  log.info("Google sign-in: continuing in the system browser");
  void openExternalSafe(target);
}

function handleDeepLink(raw: string): void {
  if (!mainShell || !diagnostics) {
    queuedLinks.push(raw);
    return;
  }
  const link = parseDeepLink(raw);
  if (!link) {
    log.warn("ignored a repairshelper:// link that is not one of ours");
    return;
  }
  log.info(`deep link: ${link.kind}`);
  switch (link.kind) {
    case "google-auth": {
      const verifier = pendingGoogle.take();
      showMain();
      if (link.handoff && verifier) mainShell.load(completeUrl(origin(), link.handoff, verifier));
      else mainShell.loadPath(link.handoff ? "/login?google=expired" : link.next);
      break;
    }
    case "open":
      showMain(link.path);
      break;
    case "diagnose":
      openDiagnostics(link.ticketId);
      break;
    case "new-repair":
      showMain("/tickets/new");
      break;
    case "pos":
      showMain("/pos");
      break;
  }
}

// ----------------------------------------------------------------- IPC ----

async function settingsView(): Promise<SettingsView> {
  const signedIn = diagnostics ? await diagnostics.signedIn() : null;
  return {
    settings: getSettings(),
    version: VERSION,
    platform: process.platform,
    connection: { serverUrl: origin(), signedIn: signedIn ? { shop: signedIn.shop.name, user: signedIn.user.name } : null },
    update: updateStatus(),
  };
}

function registerShellIpc(): void {
  const toolbar = localPage(join(RENDERER, "toolbar.html"));
  const overlay = localPage(join(RENDERER, "overlay.html"));
  const settings = localPage(join(RENDERER, "settings.html"));
  const toolbarOrOverlay = (url: string) => toolbar(url) || overlay(url);
  const toolbarOrSettings = (url: string) => toolbar(url) || settings(url);
  const anyShellScreen = (url: string) => toolbar(url) || overlay(url) || settings(url);

  handle(SHELL.nav, toolbar, (_e, action: unknown) => {
    const a = valid.navAction(action);
    if (a) mainShell?.navigate(a);
  });
  handle(SHELL.open, anyShellScreen, (_e, target: unknown) => {
    const t = valid.openTarget(target);
    if (t === "diagnostics") openDiagnostics();
    else if (t === "settings") openSettings();
    else if (t === "pos") showMain("/pos");
    else if (t === "new-repair") showMain("/tickets/new");
    else if (t === "counter") showMain("/counter");
  });
  handle(SHELL.overlayInfo, toolbarOrOverlay, () => mainShell?.overlayInfo() ?? null);
  handle(SHELL.retry, overlay, () => mainShell?.retry());

  handle(SHELL.settings, settings, () => settingsView());
  handle(SHELL.updateSettings, settings, async (_e, patch: unknown) => {
    const before = getSettings();
    const next = patchSettings(patch);
    if (next.launchAtLogin !== before.launchAtLogin) applyLoginItem(next.launchAtLogin);
    return settingsView();
  });
  handle(SHELL.printers, settings, (e: IpcMainInvokeEvent) => listPrinters(e.sender));
  handle(SHELL.testPrint, settings, (_e, kind: unknown) => {
    const k = valid.printKind(kind);
    return k ? testPrint(k, RENDERER) : { ok: false, error: "Unknown printer." };
  });
  handle(SHELL.openDrawer, settings, (e: IpcMainInvokeEvent) => openCashDrawer(e.sender));
  handle(SHELL.checkForUpdates, settings, () => checkForUpdates(true));
  handle(SHELL.installUpdate, toolbarOrSettings, () => installNow());
  handle(SHELL.setServerUrl, settings, (_e, url: unknown) => {
    const clean = valid.serverUrl(url);
    if (!clean) return { ok: false, error: "Enter the web address of your Repairs helper, starting with https://" };
    if (clean === origin()) return { ok: true, message: "Already using that address." };
    diagnostics?.setServerUrl(clean);
    mainShell?.loadPath("/counter");
    return { ok: true, message: `Now using ${clean}. Connect this PC for diagnostics again.` };
  });
}

/** window.repairsHelperDesktop: answered only for pages of the shop's own site. */
function registerWebIpc(): void {
  const site = appSite(origin);
  handle(WEB.diagnose, site, (_e, ticketId: unknown) => {
    openDiagnostics(ticketId === null || ticketId === undefined ? null : valid.ticketId(ticketId));
  });
  handle(WEB.print, site, async (e: IpcMainInvokeEvent) => {
    const kind = printKindForPath(new URL(e.senderFrame?.url ?? "about:blank").pathname) ?? "document";
    return kind === "receipt" ? printReceiptAndKick(e.sender) : printContents(e.sender, kind);
  });
  handle(WEB.openDrawer, site, (e: IpcMainInvokeEvent) => {
    // The drawer is cash: only the till and receipt pages may open it.
    const path = new URL(e.senderFrame?.url ?? "about:blank").pathname;
    if (!(path === "/pos" || path.startsWith("/pos/") || path.startsWith("/print/receipts/"))) {
      return { ok: false, error: "The cash drawer opens from the POS only." };
    }
    return openCashDrawer(e.sender);
  });
}

function applyLoginItem(on: boolean): void {
  // Only the installed app registers itself; a development run would register electron.exe.
  if (!app.isPackaged) return;
  app.setLoginItemSettings({ openAtLogin: on, args: ["--hidden"] });
}

// ----------------------------------------------------------- lifecycle ----

function registerProtocol(): void {
  if (app.isPackaged) app.setAsDefaultProtocolClient(PROTOCOL);
  else if (process.env.RH_REGISTER_PROTOCOL === "1") app.setAsDefaultProtocolClient(PROTOCOL, process.execPath, [resolve(argv[0] ?? ".")]);
}

function start(): void {
  installGlobalGuards();
  hardenSession(webSession(), origin);
  // The app's own screens never need a permission.
  hardenSession(session.defaultSession, () => "app://none");

  diagnostics = new Diagnostics({
    rendererDir: RENDERER,
    preload: PRELOAD.diagnostics,
    version: VERSION,
    mockDevices,
    mockServer,
    icon: icon(),
    showInApp: (path) => showMain(path),
    onServerChange: () => mainShell?.loadPath("/counter"),
  });
  registerShellIpc();
  registerWebIpc();

  const settings = getSettings();
  const show = !testRun && !(startHidden && settings.startInTray);
  mainShell = new MainShell({
    host: { origin, preload: PRELOAD.web, version: VERSION, googleSignIn },
    rendererDir: RENDERER,
    shellPreload: PRELOAD.shell,
    startUrl: `${origin()}/counter`,
    show: show || Boolean(screenshotDir),
    icon: icon(),
  });
  const win = mainShell.window;
  win.on("close", (event) => {
    mainShell?.saveBounds();
    if (quitting || testRun) return;
    if (getSettings().closeToTray || process.platform === "darwin") {
      event.preventDefault();
      win.hide();
      if (!getSettings().trayHintShown && process.platform !== "darwin") {
        setInternal({ trayHintShown: true });
        notify("Repairs helper is still running", "It stays in the tray so scans, prints and updates keep working. Right-click the husky to quit.");
      }
    }
  });
  win.on("closed", () => {
    mainShell = null;
    if (!quitting) app.quit();
  });

  if (!testRun) tray = createTray(ASSETS, trayActions, { drawerReady: drawerReady() });
  refreshMenus();
  onSettingsChange(() => refreshMenus());
  onUpdateStatus((status) => {
    mainShell?.setUpdateReady(status.state === "ready");
    refreshMenus();
    if (settingsWindow && !settingsWindow.isDestroyed()) settingsWindow.webContents.send(SHELL.update, status);
  });
  if (!testRun) {
    applyLoginItem(settings.launchAtLogin);
    startUpdater();
  }

  for (const link of queuedLinks.splice(0)) handleDeepLink(link);
  const launchLink = deepLinkFromArgv(process.argv);
  if (launchLink) handleDeepLink(launchLink);

  if (smoke) void runSmoke().catch(fail);
  if (screenshotDir) void runScreenshots(screenshotDir).catch(fail);
}

function fail(error: unknown): void {
  console.error(error);
  app.exit(1);
}

if (!testRun && !app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", (_event, commandLine) => {
    const link = deepLinkFromArgv(commandLine);
    if (link) handleDeepLink(link);
    else showMain();
  });
  // macOS delivers links here, possibly before the app is ready.
  app.on("open-url", (event, url) => {
    event.preventDefault();
    handleDeepLink(url);
  });
  app.on("activate", () => showMain());
  app.on("before-quit", () => {
    quitting = true;
    mainShell?.saveBounds();
  });
  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
  registerProtocol();
  void app.whenReady().then(start);
}

// --------------------------------------------------------- test runs ------

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Resolves once the app window has loaded the site, or shows the offline screen. */
async function siteSettled(timeoutMs = 45_000): Promise<{ url: string; title: string; offline: boolean }> {
  const shell = mainShell!;
  const started = Date.now();
  const settled = () => shell.state().offline || (!shell.web.webContents.isLoading() && !shell.overlayVisible);
  while (Date.now() - started < timeoutMs) {
    if (settled()) {
      await wait(1000);
      if (settled()) break;
    }
    await wait(250);
  }
  return { url: shell.url(), title: shell.state().title, offline: shell.state().offline };
}

async function loaded(win: BrowserWindow): Promise<void> {
  if (win.webContents.isLoading()) await new Promise<void>((r) => win.webContents.once("did-finish-load", () => r()));
  await wait(300);
}

async function runSmoke(): Promise<void> {
  const site = await siteSettled();
  const web = mainShell!.web.webContents;
  const bridge = site.offline
    ? null
    : await web.executeJavaScript(
        "({ desktop: Boolean(window.repairsHelperDesktop && window.repairsHelperDesktop.isDesktop), node: typeof require !== 'undefined' || typeof process !== 'undefined', printPatched: !String(window.print).includes('[native code]') })",
      );

  // "Continue with Google" must leave the app window where it is and go to the system browser with the challenge.
  let google: { clicked: boolean; stayed: boolean; browserUrlOk: boolean } | null = null;
  if (!site.offline) {
    const before = web.getURL();
    const clicked = await web.executeJavaScript(
      "(() => { const a = document.querySelector('a[href*=\"/api/auth/google/start\"]'); if (a) a.click(); return Boolean(a); })()",
    );
    await wait(1500);
    const opened = externalOpened.find((u) => u.includes("/api/auth/google/start")) ?? "";
    const q = opened ? new URL(opened).searchParams : null;
    google = { clicked, stayed: web.getURL() === before, browserUrlOk: Boolean(q && /^[A-Za-z0-9_-]{43}$/.test(q.get("native") ?? "") && q.get("app") === "desktop") };
  }

  // Off-site navigation goes to the browser; the app stays put.
  const beforeExternal = web.getURL();
  await web.executeJavaScript("location.href = 'https://example.com/'; true");
  await wait(1000);
  const external = { stayed: web.getURL() === beforeExternal, opened: externalOpened.includes("https://example.com/") };

  // A Google hand-off with no sign-in started lands on the login page, signed out.
  handleDeepLink("repairshelper://google-auth?handoff=aaaaaaaaaaaaaaaaaaaaaaaaa.bbbb.cccc&next=%2Fcounter");
  await siteSettled(20_000);
  const deepLink = { url: new URL(web.getURL()).pathname + new URL(web.getURL()).search };

  const diag = await diagnostics!.open("t_1042", false);
  await loaded(diag);
  const report = await diag.webContents.executeJavaScript(`(async () => {
    const info = await window.rh.info();
    const context = await window.rh.context();
    const scan = await window.rh.scan();
    const results = [];
    for (const phone of scan.phones) {
      const r = await window.rh.diagnose(phone.platform, phone.id);
      results.push({ phone: phone.name, ok: r.ok, summary: r.ok ? r.summary : r.error });
    }
    return { version: info.version, mock: info.mock, ticket: context.ticket && context.ticket.number, phones: scan.phones.length, results,
      ui: Boolean(document.querySelector('[data-screen]')) };
  })()`);

  const settings = openSettings(false);
  await loaded(settings);
  const settingsReport = await settings.webContents.executeJavaScript(
    "(async () => { const v = await window.rhShell.settings(); const p = await window.rhShell.printers(); return { version: v.version, printers: p.length, ui: Boolean(document.querySelector('[data-settings]')) }; })()",
  );

  const out = { site, bridge, google, external, deepLink, diagnostics: report, settings: settingsReport };
  console.log(JSON.stringify(out, null, 2));
  const ok =
    (site.offline ||
      (bridge?.desktop === true && bridge?.node === false && bridge?.printPatched === true && google?.stayed === true && google?.browserUrlOk === true)) &&
    external.stayed &&
    external.opened &&
    report.ui &&
    report.phones > 0 &&
    report.results.every((r: { ok: boolean }) => r.ok) &&
    settingsReport.ui;
  quitting = true;
  app.exit(ok ? 0 : 1);
}

const SIZES = [
  [1024, 700],
  [1366, 768],
  [1920, 1080],
] as const;

async function runScreenshots(dir: string): Promise<void> {
  mkdirSync(dir, { recursive: true });
  const problems: string[] = [];
  const shell = mainShell!;
  const save = (name: string, w: number, h: number, png: Buffer) => writeFileSync(join(dir, `desktop-app-${name}-${w}x${h}.png`), png);
  const overflow = async (wc: Electron.WebContents, label: string) => {
    const o = await wc.executeJavaScript("document.documentElement.scrollWidth - document.documentElement.clientWidth");
    if (o > 0) problems.push(`${label}: ${o}px horizontal overflow`);
  };

  await siteSettled();
  for (const [w, h] of SIZES) {
    shell.window.setContentSize(w, h);
    await wait(1500);
    save("main", w, h, (await shell.capture()).toPNG());
    await overflow(shell.toolbar.webContents, `toolbar ${w}x${h}`);
  }

  shell.showOffline(`${origin()}/counter`, "This PC is not connected to the internet.");
  for (const [w, h] of SIZES) {
    shell.window.setContentSize(w, h);
    await wait(700);
    save("offline", w, h, (await shell.capture()).toPNG());
    await overflow(shell.overlay.webContents, `offline ${w}x${h}`);
  }
  shell.showSplash();
  shell.window.setContentSize(1366, 768);
  await wait(600);
  save("splash", 1366, 768, (await shell.capture()).toPNG());

  // Pages are captured at the screen's scale; saved at the window's size in CSS pixels, like the main window.
  const shot = async (win: BrowserWindow, w: number, h: number) => (await win.webContents.capturePage()).resize({ width: w, height: h, quality: "best" }).toPNG();

  // Opened from a repair page: the repair is already chosen.
  const diag = await diagnostics!.open("t_1042", true);
  await loaded(diag);
  await diag.webContents.executeJavaScript("window.__rhTest.show('main')");
  diag.setContentSize(1366, 768);
  await wait(1200);
  save("diagnostics-from-repair", 1366, 768, await shot(diag, 1366, 768));
  await diag.webContents.executeJavaScript("window.__rhTest.diagnoseFirst()");
  for (const [w, h] of SIZES) {
    diag.setContentSize(w, h);
    await wait(700);
    save("diagnostics", w, h, await shot(diag, w, h));
    await overflow(diag.webContents, `diagnostics ${w}x${h}`);
  }
  await diag.webContents.executeJavaScript("window.__rhTest.show('connect')");
  diag.setContentSize(1366, 768);
  await wait(500);
  save("diagnostics-connect", 1366, 768, await shot(diag, 1366, 768));
  diag.close();

  const settings = openSettings(true);
  await loaded(settings);
  await wait(500);
  for (const [w, h] of SIZES) {
    settings.setContentSize(w, h);
    await wait(700);
    save("settings", w, h, await shot(settings, w, h));
    await overflow(settings.webContents, `settings ${w}x${h}`);
  }

  console.log(JSON.stringify({ saved: dir, problems }, null, 2));
  quitting = true;
  app.exit(problems.length ? 1 : 0);
}
