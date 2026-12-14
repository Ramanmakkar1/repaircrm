import type { PrintKind, Settings, SettingsPatch } from "./settings";

/**
 * The contract between the app's own screens (toolbar, splash/offline,
 * Settings), the web app's window, and the main process. Like ../shared/ipc.ts
 * for the diagnostics screen: plain data in, plain data out, every input
 * checked in the main process (src/main/validate.ts) and every call checked
 * for WHO sent it (src/main/ipc.ts).
 */

/** What the toolbar shows. Pushed by the main process whenever it changes. */
export type ShellState = {
  canGoBack: boolean;
  canGoForward: boolean;
  loading: boolean;
  title: string;
  /** The app's address bar is not shown; the path is, for orientation (e.g. "/tickets/…"). */
  path: string;
  /** The current page is a repair: the Diagnose button opens straight to it. */
  onRepair: boolean;
  offline: boolean;
  zoom: number;
  updateReady: boolean;
};

export type OverlayInfo = {
  mode: "splash" | "offline";
  serverUrl: string;
  /** Why the last load failed, in words, for the offline screen. */
  reason: string | null;
  retryInSeconds: number | null;
};

export type PrinterOption = { name: string; displayName: string; isDefault: boolean };

export type UpdateStatus =
  | { state: "idle" | "checking" | "none" | "disabled"; message: string }
  | { state: "available" | "downloading"; message: string; percent?: number }
  | { state: "ready"; message: string; version: string }
  | { state: "error"; message: string };

export type PcConnection = { serverUrl: string; signedIn: { shop: string; user: string } | null };

export type SettingsView = {
  settings: Settings;
  version: string;
  platform: NodeJS.Platform;
  connection: PcConnection;
  update: UpdateStatus;
};

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

/** window.rhShell — the app's own screens. */
export interface ShellBridge {
  // toolbar
  nav(action: "back" | "forward" | "reload" | "stop" | "home"): Promise<void>;
  open(target: "diagnostics" | "settings" | "pos" | "new-repair" | "counter"): Promise<void>;
  onState(listener: (state: ShellState) => void): () => void;
  // splash / offline
  overlayInfo(): Promise<OverlayInfo>;
  retry(): Promise<void>;
  onOverlay(listener: (info: OverlayInfo) => void): () => void;
  // settings
  settings(): Promise<SettingsView>;
  updateSettings(patch: SettingsPatch): Promise<SettingsView>;
  printers(): Promise<PrinterOption[]>;
  testPrint(kind: PrintKind): Promise<ActionResult>;
  openDrawer(): Promise<ActionResult>;
  checkForUpdates(): Promise<UpdateStatus>;
  installUpdate(): Promise<void>;
  setServerUrl(url: string): Promise<ActionResult>;
  onUpdate(listener: (status: UpdateStatus) => void): () => void;
}

export const SHELL = {
  nav: "shell:nav",
  open: "shell:open",
  state: "shell:state",
  overlayInfo: "shell:overlay-info",
  overlay: "shell:overlay",
  retry: "shell:retry",
  settings: "shell:settings",
  updateSettings: "shell:update-settings",
  printers: "shell:printers",
  testPrint: "shell:test-print",
  openDrawer: "shell:open-drawer",
  checkForUpdates: "shell:check-updates",
  installUpdate: "shell:install-update",
  setServerUrl: "shell:set-server-url",
  update: "shell:update",
} as const;

/**
 * window.repairsHelperDesktop — the ONLY thing the web app (repairshelper.com)
 * sees of the desktop app. Feature-detect it: `window.repairsHelperDesktop?.isDesktop`.
 * Every call is answered only for pages of the shop's own Repairs helper.
 */
export interface WebBridge {
  readonly isDesktop: true;
  readonly version: string;
  readonly platform: "windows" | "mac" | "linux";
  /** Opens phone diagnostics; with a repair id it opens straight to that repair. */
  diagnosePhone(ticketId?: string): Promise<void>;
  /** Prints this page to the printer chosen for its kind, or shows the print dialog. */
  print(): Promise<ActionResult>;
  /** Kicks the cash drawer through the receipt printer (when one is set up). */
  openCashDrawer(): Promise<ActionResult>;
}

export const WEB = {
  diagnose: "web:diagnose",
  print: "web:print",
  openDrawer: "web:open-drawer",
} as const;
