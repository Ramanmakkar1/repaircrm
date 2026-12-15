import { BrowserWindow, screen, type NativeImage } from "electron";
import { hostname } from "node:os";
import { join } from "node:path";

import { evaluateReadings, readingFacts, summarize } from "../../../lib/diagnostics/evaluate";
import type { DiagnosticPlatform } from "../../../lib/diagnostics/types";
import { CHANNELS, type AppInfo, type DiagnoseResult, type DiagnosticsContext, type Result, type SignedIn } from "../shared/ipc";
import * as api from "./api";
import { loadConnection, saveConnection } from "./config";
import { readPhone, scanPhones, toolsPresent, type MockMode } from "./devices";
import { handle, localPage } from "./ipc";
import { log } from "./log";
import { openExternalSafe, securePreferences, webSession } from "./security";
import { getSettings, setInternal } from "./settings-store";
import * as valid from "./validate";
import { restoreBounds } from "./window-state";

/**
 * Phone diagnostics: its own window (the screen in src/renderer/app.ts), the
 * shop API client with this PC's pairing token, and the USB tools.
 *
 * Opened from the toolbar, the menu, Ctrl+Shift+D, the tray, a
 * repairshelper://diagnose link or the web app's bridge. From a repair page
 * it opens straight to that repair (`open(ticketId)`).
 */

const fail = (error: string) => ({ ok: false as const, error });

export type Connection = { serverUrl: string; token: string | null; mock: boolean; appVersion: string };

export type DiagnosticsOptions = {
  rendererDir: string;
  preload: string;
  version: string;
  mockDevices: MockMode;
  mockServer: boolean;
  icon?: NativeImage;
  /** Shows the app window at a path (the "Open repair" buttons). */
  showInApp: (path: string | null) => void;
  /** The server address changed (pairing to another shop): the app window follows. */
  onServerChange: (origin: string) => void;
};

export class Diagnostics {
  private conn: Connection;
  private win: BrowserWindow | null = null;
  private context: DiagnosticsContext = { ticket: null, ticketError: null };
  private pendingTicketId: string | null = null;

  constructor(private readonly options: DiagnosticsOptions) {
    this.conn = { ...loadConnection(), mock: options.mockServer, appVersion: options.version };
    // The local sample server starts signed in, so --mock-server opens on the phones screen.
    if (options.mockServer && !this.conn.token) this.conn = { ...this.conn, token: `rhd_${"0".repeat(40)}` };
    this.registerIpc();
  }

  get serverUrl(): string {
    return this.conn.serverUrl;
  }

  get connection(): Readonly<Connection> {
    return this.conn;
  }

  window(): BrowserWindow | null {
    return this.win && !this.win.isDestroyed() ? this.win : null;
  }

  /** Changes the shop address. A token belongs to one server, so it is dropped. */
  setServerUrl(origin: string): void {
    if (origin === this.conn.serverUrl) return;
    if (!this.options.mockServer) saveConnection(origin, null);
    this.conn = { ...this.conn, serverUrl: origin, token: this.options.mockServer ? this.conn.token : null };
  }

  async signedIn(): Promise<SignedIn | null> {
    if (!this.conn.token) return null;
    const result = await api.me(this.conn);
    return result.ok ? result.data : null;
  }

  /** Opens (or brings forward) the diagnostics window, for a repair when one is given. */
  async open(ticketId: string | null, show = true): Promise<BrowserWindow> {
    const win = this.window() ?? this.create(show);
    if (show) {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
    }
    await this.setContext(ticketId);
    return win;
  }

  /**
   * Opened from a repair: look it up and hand it to the screen. Opened from
   * anywhere else: keep whatever repair was picked. Not connected yet: keep
   * the repair until pairing is done, then apply it.
   */
  private async setContext(ticketId: string | null): Promise<void> {
    if (!ticketId) return;
    if (!this.conn.token) {
      this.pendingTicketId = ticketId;
      return;
    }
    this.pendingTicketId = null;
    const result = await api.ticketById(this.conn, ticketId);
    const next: DiagnosticsContext = result.ok ? { ticket: result.data, ticketError: null } : { ticket: null, ticketError: result.error };
    this.context = next;
    this.window()?.webContents.send(CHANNELS.contextChanged, next);
  }

  private create(show: boolean): BrowserWindow {
    const saved = getSettings().diagnosticsWindow;
    const workAreas = screen.getAllDisplays().map((d) => d.workArea);
    const bounds = restoreBounds(saved, [screen.getPrimaryDisplay().workArea, ...workAreas], {
      width: 1280,
      height: 820,
      minWidth: 1024,
      minHeight: 700,
    });
    const win = new BrowserWindow({
      ...bounds,
      minWidth: 1024,
      minHeight: 700,
      show: false,
      backgroundColor: "#ffffff",
      title: "Diagnose a phone · Repairs helper",
      autoHideMenuBar: true,
      icon: this.options.icon,
      webPreferences: securePreferences({ preload: this.options.preload }),
    });
    if (bounds.maximized) win.maximize();
    win.once("ready-to-show", () => {
      if (show) win.show();
    });
    // The diagnostics screen shows only the bundled UI. Links go to the app window or the browser.
    win.webContents.setWindowOpenHandler(({ url }) => {
      void this.openLink(url);
      return { action: "deny" };
    });
    win.webContents.on("will-navigate", (event) => event.preventDefault());
    const save = () => {
      if (win.isDestroyed() || win.isMinimized()) return;
      setInternal({ diagnosticsWindow: { ...win.getNormalBounds(), maximized: win.isMaximized() } });
    };
    win.on("close", save);
    win.on("closed", () => {
      if (this.win === win) this.win = null;
    });
    void win.loadFile(join(this.options.rendererDir, "index.html"));
    this.win = win;
    return win;
  }

  /** Same-site links (a saved report, the repair) open in the app window; others in the browser. */
  private async openLink(url: string): Promise<void> {
    try {
      const parsed = new URL(url);
      if (parsed.origin === new URL(this.conn.serverUrl).origin) {
        this.options.showInApp(`${parsed.pathname}${parsed.search}`);
        return;
      }
    } catch {
      return;
    }
    await openExternalSafe(url);
  }

  private async info(): Promise<AppInfo> {
    return {
      version: this.options.version,
      serverUrl: this.conn.serverUrl,
      mock: { devices: this.options.mockDevices.ios || this.options.mockDevices.android, server: this.options.mockServer },
      signedIn: await this.signedIn(),
      tools: toolsPresent(),
    };
  }

  private async diagnose(platform: DiagnosticPlatform, id: string): Promise<DiagnoseResult> {
    try {
      const readings = await readPhone(platform, id);
      const checks = evaluateReadings(readings);
      return { ok: true, readings, checks, facts: readingFacts(readings), summary: summarize(checks) };
    } catch (error) {
      return { ok: false, error: `Reading the phone failed: ${error instanceof Error ? error.message : String(error)}` };
    }
  }

  private async paired(url: string, result: Result<{ token: string } & SignedIn>): Promise<Result<SignedIn>> {
    if (!result.ok) return result;
    if (!this.options.mockServer) saveConnection(url, result.data.token);
    const changed = url !== this.conn.serverUrl;
    this.conn = { ...this.conn, serverUrl: url, token: result.data.token };
    if (changed) this.options.onServerChange(url);
    const { token: _token, ...signedIn } = result.data;
    log.info(`paired to ${url} as ${signedIn.user.name}`);
    if (this.pendingTicketId) void this.setContext(this.pendingTicketId);
    return { ok: true, data: signedIn };
  }

  /**
   * "Connect with my sign-in": asks the shop for a pairing code using the
   * app window's session (POST /api/desktop/pair-code), then redeems it like
   * a typed code. The person never sees a code; the server's rules are the same.
   */
  private async connectWithSignIn(): Promise<Result<SignedIn>> {
    const url = this.conn.serverUrl;
    if (this.options.mockServer) return this.paired(url, await api.pair({ ...this.conn, token: null }, "SAMPLE01", "Counter PC"));
    let code: string;
    try {
      const response = await webSession().fetch(`${url}/api/desktop/pair-code`, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: "{}",
        signal: AbortSignal.timeout(20_000),
      });
      const json = (await response.json().catch(() => null)) as { data?: { code?: string }; error?: { message?: string } } | null;
      if (response.status === 401) return { ok: false, error: "Sign in to Repairs helper in the main window first, then try again." };
      if (response.status === 404) return { ok: false, error: "Your shop's Repairs helper does not offer this yet. Connect with a code instead." };
      if (!response.ok || !json?.data?.code) return { ok: false, error: json?.error?.message ?? `The server answered ${response.status}.` };
      code = json.data.code;
    } catch {
      return { ok: false, error: `Could not reach ${url}. Check the internet connection.` };
    }
    return this.paired(url, await api.pair({ ...this.conn, token: null }, code, hostname().slice(0, 60) || "Shop PC"));
  }

  private registerIpc(): void {
    const from = localPage(join(this.options.rendererDir, "index.html"));

    handle(CHANNELS.info, from, () => this.info());
    handle(CHANNELS.context, from, () => this.context);
    handle(CHANNELS.pair, from, async (_e, serverUrl: unknown, code: unknown) => {
      const url = valid.serverUrl(serverUrl || this.conn.serverUrl);
      if (!url) return { ok: false, error: "Enter the web address of your Repairs helper, starting with https://" };
      const typed = valid.pairCode(code);
      if (!typed) return { ok: false, error: "That code did not work. Codes are 8 letters and numbers." };
      return this.paired(url, await api.pair({ ...this.conn, serverUrl: url, token: null }, typed, hostname().slice(0, 60) || "Shop PC"));
    });
    handle(CHANNELS.connectWithSignIn, from, () => this.connectWithSignIn());
    handle(CHANNELS.signOut, from, async () => {
      await api.signOut(this.conn);
      if (!this.options.mockServer) saveConnection(this.conn.serverUrl, null);
      this.conn = { ...this.conn, token: null };
    });
    handle(CHANNELS.openPairPage, from, () => {
      this.options.showInApp("/settings/desktop");
    });
    handle(CHANNELS.openWebApp, from, (_e, path: unknown) => {
      this.options.showInApp(typeof path === "string" && path.startsWith("/") && !path.startsWith("//") ? path : null);
    });
    handle(CHANNELS.openExternal, from, (_e, url: unknown) => (typeof url === "string" ? this.openLink(url) : undefined));
    handle(CHANNELS.scan, from, () => scanPhones(this.options.mockDevices));
    handle(CHANNELS.diagnose, from, (_e, platform: unknown, id: unknown) => {
      const p = valid.platform(platform);
      const device = valid.deviceId(id);
      if (!p || !device) return { ok: false, error: "That phone was not recognised. Check for phones again." } satisfies DiagnoseResult;
      return this.diagnose(p, device);
    });
    handle(CHANNELS.searchTickets, from, (_e, q: unknown) => {
      const query = valid.query(q);
      return query === null ? fail("Search is too long.") : api.searchTickets(this.conn, query);
    });
    handle(CHANNELS.searchCustomers, from, (_e, q: unknown) => {
      const query = valid.query(q);
      return query === null ? fail("Search is too long.") : api.searchCustomers(this.conn, query);
    });
    handle(CHANNELS.createTicket, from, (_e, input: unknown) => {
      const clean = valid.newTicketInput(input);
      return clean ? api.createTicket(this.conn, clean) : fail("Pick a customer or type a first name, and say what the repair is for.");
    });
    handle(CHANNELS.upload, from, (_e, input: unknown) => {
      const clean = valid.uploadInput(input);
      if (!clean) return fail("That report could not be saved: some of it was not valid.");
      const checks = evaluateReadings(clean.readings);
      return api.upload(this.conn, clean, summarize(checks, clean.staffChecks));
    });
  }
}
