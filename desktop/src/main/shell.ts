import { BaseWindow, nativeImage, screen, WebContentsView, type NativeImage } from "electron";
import { join } from "node:path";

import { clampZoom } from "../shared/settings";
import { SHELL, type OverlayInfo, type ShellState } from "../shared/shell-ipc";
import { log, redact } from "./log";
import { securePreferences } from "./security";
import { getSettings, setInternal } from "./settings-store";
import { ticketIdFromUrl } from "./urls";
import { attachWebGuards, webPreferences, type WebHost } from "./web-contents";
import { restoreBounds } from "./window-state";

/**
 * The main window: the shop's Repairs helper (the live web app) inside a thin
 * native frame.
 *
 *   ┌──────────────────────────────────────────────────────┐
 *   │ toolbar  ← → ⟳   page title         Diagnose  ⚙      │  local page (toolbar.html)
 *   ├──────────────────────────────────────────────────────┤
 *   │                                                      │
 *   │   web app (persist:web session, web preload)         │  https://repairshelper.com
 *   │   ── or, on top of it, the splash / offline screen   │  local page (overlay.html)
 *   │                                                      │
 *   └──────────────────────────────────────────────────────┘
 *
 * Three views in one BaseWindow. Keyboard focus is kept in the web app
 * (or the offline screen), never left on the toolbar, so a USB barcode gun
 * ("keyboard wedge") always types into the app: see focusContent().
 */

export const TOOLBAR_HEIGHT = 44;
/** Server answers that mean "the site is down", shown as the offline screen rather than a raw error page. */
const DOWN_CODES = new Set([502, 503, 504, 520, 521, 522, 523, 524]);
const RETRY_SECONDS = 15;

export type ShellOptions = {
  host: WebHost;
  rendererDir: string;
  shellPreload: string;
  startUrl: string;
  show: boolean;
  icon?: NativeImage;
};

export class MainShell {
  readonly window: BaseWindow;
  readonly toolbar: WebContentsView;
  readonly web: WebContentsView;
  readonly overlay: WebContentsView;

  private overlayState: OverlayInfo;
  private overlayShown = true;
  private failed = false;
  private failedUrl: string | null = null;
  private retryTimer: NodeJS.Timeout | null = null;
  private saveTimer: NodeJS.Timeout | null = null;
  private updateReady = false;
  private loading = false;

  constructor(private readonly options: ShellOptions) {
    const settings = getSettings();
    const workAreas = screen.getAllDisplays().map((d) => d.workArea);
    const primary = screen.getPrimaryDisplay().workArea;
    const bounds = restoreBounds(settings.mainWindow, [primary, ...workAreas.filter((a) => a !== primary)], {
      width: 1366,
      height: 860,
      minWidth: 1024,
      minHeight: 700,
    });

    this.window = new BaseWindow({
      ...bounds,
      minWidth: 1024,
      minHeight: 700,
      show: false,
      title: "Repairs helper",
      backgroundColor: "#ffffff",
      autoHideMenuBar: true,
      icon: options.icon,
    });

    this.toolbar = new WebContentsView({ webPreferences: securePreferences({ preload: options.shellPreload }) });
    this.web = new WebContentsView({ webPreferences: webPreferences(options.host) });
    this.overlay = new WebContentsView({ webPreferences: securePreferences({ preload: options.shellPreload }) });
    for (const view of [this.toolbar, this.web, this.overlay]) view.setBackgroundColor("#ffffff");

    this.window.contentView.addChildView(this.web);
    this.window.contentView.addChildView(this.toolbar);
    this.window.contentView.addChildView(this.overlay);

    this.overlayState = { mode: "splash", serverUrl: options.host.origin(), reason: null, retryInSeconds: null };
    void this.toolbar.webContents.loadFile(join(options.rendererDir, "toolbar.html"));
    void this.overlay.webContents.loadFile(join(options.rendererDir, "overlay.html"));

    this.layout();
    this.window.on("resize", () => {
      this.layout();
      this.saveBoundsSoon();
    });
    this.window.on("move", () => this.saveBoundsSoon());
    this.window.on("maximize", () => this.saveBoundsSoon());
    this.window.on("unmaximize", () => this.saveBoundsSoon());
    this.window.on("focus", () => this.focusContent());
    this.window.on("app-command", (_event, command) => {
      if (command === "browser-backward") this.navigate("back");
      if (command === "browser-forward") this.navigate("forward");
    });

    // A click on the toolbar must not take the keyboard away from the app:
    // hand it straight back once the click has been delivered.
    this.toolbar.webContents.on("focus", () => setTimeout(() => this.focusContent(), 0));
    this.toolbar.webContents.on("did-finish-load", () => this.pushState());
    this.overlay.webContents.on("did-finish-load", () => this.overlay.webContents.send(SHELL.overlay, this.overlayState));

    this.wireWeb();
    if (bounds.maximized) this.window.maximize();
    if (options.show) this.window.show();
    void this.web.webContents.loadURL(options.startUrl);
  }

  // ------------------------------------------------------------ layout --

  private layout(): void {
    const { width, height } = this.window.getContentBounds();
    this.toolbar.setBounds({ x: 0, y: 0, width, height: TOOLBAR_HEIGHT });
    const content = { x: 0, y: TOOLBAR_HEIGHT, width, height: Math.max(0, height - TOOLBAR_HEIGHT) };
    this.web.setBounds(content);
    this.overlay.setBounds(content);
    this.overlay.setVisible(this.overlayShown);
  }

  /** Keyboard focus to the app (or the offline screen while it shows). */
  focusContent(): void {
    if (this.window.isDestroyed()) return;
    (this.overlayShown ? this.overlay : this.web).webContents.focus();
  }

  private saveBoundsSoon(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.saveBounds(), 600);
  }

  saveBounds(): void {
    if (this.window.isDestroyed() || this.window.isMinimized() || this.window.isFullScreen()) return;
    const b = this.window.getNormalBounds();
    setInternal({ mainWindow: { ...b, maximized: this.window.isMaximized() } });
  }

  // --------------------------------------------------------------- web --

  private wireWeb(): void {
    const wc = this.web.webContents;
    attachWebGuards(wc, this.options.host);

    wc.on("did-start-loading", () => {
      this.loading = true;
      this.pushState();
    });
    wc.on("did-stop-loading", () => {
      this.loading = false;
      this.pushState();
    });
    wc.on("did-start-navigation", (event) => {
      if (event.isMainFrame && !event.isSameDocument) this.failed = false;
    });
    wc.on("did-navigate", (_event, url, code) => {
      if (DOWN_CODES.has(code)) {
        this.showOffline(url, `Repairs helper is not answering right now (error ${code}).`);
      }
      this.pushState();
    });
    wc.on("did-navigate-in-page", () => this.pushState());
    wc.on("page-title-updated", (_event, title) => {
      this.window.setTitle(title || "Repairs helper");
      this.pushState();
    });
    wc.on("did-fail-load", (_event, code, description, url, isMainFrame) => {
      // -3 is "aborted": a navigation replaced by another (or stopped). Not a failure.
      if (!isMainFrame || code === -3) return;
      log.warn(`load failed ${code} ${description} ${redact(url)}`);
      this.showOffline(url, describeFailure(code, description));
    });
    wc.on("did-finish-load", () => {
      wc.setZoomFactor(getSettings().zoom);
      if (!this.failed && this.overlayShown) this.hideOverlay();
      this.pushState();
    });
    wc.on("render-process-gone", (_event, details) => {
      log.error(`web page process gone: ${details.reason}`);
      if (details.reason !== "clean-exit") this.showOffline(wc.getURL(), "The page stopped working. It reloads by itself.");
    });
    wc.on("zoom-changed", (_event, direction) => this.zoom(direction === "in" ? 0.1 : -0.1));
  }

  url(): string {
    return this.web.webContents.getURL();
  }

  /** The repair the app is showing, if it is a repair page. */
  currentTicketId(): string | null {
    return ticketIdFromUrl(this.url(), this.options.host.origin());
  }

  load(url: string): void {
    this.failed = false;
    void this.web.webContents.loadURL(url);
  }

  loadPath(path: string): void {
    this.load(`${this.options.host.origin()}${path}`);
  }

  navigate(action: "back" | "forward" | "reload" | "stop" | "home" | "hard-reload"): void {
    const wc = this.web.webContents;
    const history = wc.navigationHistory;
    switch (action) {
      case "back":
        if (history.canGoBack()) history.goBack();
        break;
      case "forward":
        if (history.canGoForward()) history.goForward();
        break;
      case "reload":
        if (this.overlayShown && this.overlayState.mode === "offline") this.retry();
        else wc.reload();
        break;
      case "hard-reload":
        wc.reloadIgnoringCache();
        break;
      case "stop":
        wc.stop();
        break;
      case "home":
        this.loadPath("/counter");
        break;
    }
    this.focusContent();
  }

  zoom(delta: number | "reset"): void {
    const next = delta === "reset" ? 1 : clampZoom(this.web.webContents.getZoomFactor() + delta);
    this.web.webContents.setZoomFactor(next);
    setInternal({ zoom: next });
    this.pushState();
  }

  setUpdateReady(ready: boolean): void {
    this.updateReady = ready;
    this.pushState();
  }

  state(): ShellState {
    const wc = this.web.webContents;
    let path = "/";
    try {
      path = new URL(wc.getURL()).pathname;
    } catch {
      /* not loaded yet */
    }
    return {
      canGoBack: wc.navigationHistory.canGoBack(),
      canGoForward: wc.navigationHistory.canGoForward(),
      loading: this.loading,
      title: wc.getTitle() || "Repairs helper",
      path,
      onRepair: this.currentTicketId() !== null,
      offline: this.overlayShown && this.overlayState.mode === "offline",
      zoom: getSettings().zoom,
      updateReady: this.updateReady,
    };
  }

  pushState(): void {
    if (this.toolbar.webContents.isDestroyed()) return;
    this.toolbar.webContents.send(SHELL.state, this.state());
  }

  // ----------------------------------------------------------- overlay --

  overlayInfo(): OverlayInfo {
    return this.overlayState;
  }

  get overlayVisible(): boolean {
    return this.overlayShown;
  }

  private setOverlay(info: OverlayInfo): void {
    this.overlayState = info;
    this.overlayShown = true;
    this.overlay.setVisible(true);
    this.overlay.webContents.send(SHELL.overlay, info);
    this.focusContent();
    this.pushState();
  }

  /** The branded splash, over the app, until it has loaded (also for the screenshots). */
  showSplash(): void {
    this.setOverlay({ mode: "splash", serverUrl: this.options.host.origin(), reason: null, retryInSeconds: null });
  }

  showOffline(url: string, reason: string): void {
    this.failed = true;
    this.failedUrl = url && url !== "about:blank" ? url : this.failedUrl;
    this.setOverlay({ mode: "offline", serverUrl: this.options.host.origin(), reason, retryInSeconds: RETRY_SECONDS });
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => this.retry(), RETRY_SECONDS * 1000);
  }

  private hideOverlay(): void {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.overlayShown = false;
    this.overlay.setVisible(false);
    this.focusContent();
    this.pushState();
  }

  retry(): void {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    if (this.overlayShown && this.overlayState.mode === "offline") {
      this.overlay.webContents.send(SHELL.overlay, { ...this.overlayState, retryInSeconds: null });
    }
    const target = this.failedUrl && this.failedUrl.startsWith(this.options.host.origin()) ? this.failedUrl : `${this.options.host.origin()}/counter`;
    this.load(target);
  }

  // ------------------------------------------------------- screenshots --

  /** The window as it looks: toolbar + (overlay or web app), composed into one image. */
  async capture(): Promise<NativeImage> {
    const { width, height } = this.window.getContentBounds();
    const parts: { image: NativeImage; y: number; h: number }[] = [
      { image: await this.toolbar.webContents.capturePage(), y: 0, h: TOOLBAR_HEIGHT },
      { image: await (this.overlayShown ? this.overlay : this.web).webContents.capturePage(), y: TOOLBAR_HEIGHT, h: height - TOOLBAR_HEIGHT },
    ];
    const out = Buffer.alloc(width * height * 4, 0xff);
    for (const part of parts) {
      const img = part.image.resize({ width, height: part.h, quality: "best" });
      const bitmap = img.toBitmap();
      const size = img.getSize();
      for (let row = 0; row < Math.min(size.height, part.h); row++) {
        const src = row * size.width * 4;
        bitmap.copy(out, (part.y + row) * width * 4, src, src + Math.min(size.width, width) * 4);
      }
    }
    return nativeImage.createFromBitmap(out, { width, height });
  }
}

function describeFailure(code: number, description: string): string {
  if (code === -106 || description === "ERR_INTERNET_DISCONNECTED") return "This PC is not connected to the internet.";
  if (code === -105 || code === -137) return "The shop's web address could not be found. Check the internet connection.";
  if (code === -102 || code === -118 || code === -7) return "Repairs helper did not answer in time.";
  if (code <= -200 && code > -300) return "The connection is not secure (certificate problem). Check the PC's date and time.";
  return "Repairs helper could not be reached.";
}
