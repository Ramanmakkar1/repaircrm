/**
 * The PC app's own settings (printers, cash drawer, start-up, updates), kept
 * in settings.json in the app's data folder. Pure: no Electron, so the main
 * process, the Settings screen and the tests share one definition.
 *
 * Everything that arrives from a screen goes through `applySettingsPatch`,
 * which keeps only known fields of the right type and clamps the rest; an
 * unknown or malformed field is dropped, never stored.
 */

/** What a print job is, decided from the page being printed (see urls.ts → printKindForPath). */
export type PrintKind = "receipt" | "label" | "ticket" | "document";
export const PRINT_KINDS: readonly PrintKind[] = ["receipt", "label", "ticket", "document"];

export const PRINT_KIND_LABEL: Record<PrintKind, string> = {
  receipt: "Receipts",
  label: "Labels",
  ticket: "Repair tickets",
  document: "Invoices and other pages",
};

/** Kinds that may print the moment their page opens (labels ask how many first; documents are read first). */
export const AUTO_PRINT_KINDS = ["receipt", "ticket"] as const;
export type AutoPrintKind = (typeof AUTO_PRINT_KINDS)[number];

export type WindowBounds = { x: number; y: number; width: number; height: number; maximized: boolean };

export type Settings = {
  /** OS printer name per kind; null = show the print dialog. */
  printers: Record<PrintKind, string | null>;
  /** Print straight away, without showing the page, when a receipt / repair ticket opens. */
  autoPrint: Record<AutoPrintKind, boolean>;
  /** A cash drawer cabled to the receipt printer (RJ11/RJ12 "DK" port). */
  drawer: { enabled: boolean; afterReceipt: boolean; pin: 2 | 5 };
  launchAtLogin: boolean;
  /** When started by Windows sign-in, stay in the tray instead of opening the window. */
  startInTray: boolean;
  /** Closing the window keeps the app in the tray (Quit from the menu or tray ends it). */
  closeToTray: boolean;
  updates: { channel: "stable" | "beta" };
  /** Page zoom of the web app, 0.5–2. */
  zoom: number;
  mainWindow: WindowBounds | null;
  diagnosticsWindow: WindowBounds | null;
  /** The one-time "still running in the tray" note was shown. */
  trayHintShown: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  printers: { receipt: null, label: null, ticket: null, document: null },
  autoPrint: { receipt: false, ticket: false },
  drawer: { enabled: false, afterReceipt: false, pin: 2 },
  launchAtLogin: false,
  startInTray: true,
  closeToTray: true,
  updates: { channel: "stable" },
  zoom: 1,
  mainWindow: null,
  diagnosticsWindow: null,
  trayHintShown: false,
};

/** The part of the settings a screen may change. Window bounds, zoom and hints are the app's own business. */
export type SettingsPatch = {
  printers?: Partial<Record<PrintKind, string | null>>;
  autoPrint?: Partial<Record<AutoPrintKind, boolean>>;
  drawer?: Partial<Settings["drawer"]>;
  launchAtLogin?: boolean;
  startInTray?: boolean;
  closeToTray?: boolean;
  updates?: Partial<Settings["updates"]>;
};

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** A printer name as Windows/CUPS report it: printable, no control characters, 1–200 chars. */
export function validPrinterName(v: unknown): v is string {
  return typeof v === "string" && v.length > 0 && v.length <= 200 && !/[\u0000-\u001f\u007f]/.test(v);
}

export function clampZoom(v: unknown): number {
  const n = typeof v === "number" && Number.isFinite(v) ? v : 1;
  return Math.round(Math.min(2, Math.max(0.5, n)) * 100) / 100;
}

function bounds(v: unknown): WindowBounds | null {
  if (!isObject(v)) return null;
  const { x, y, width, height, maximized } = v;
  const ints = [x, y, width, height].every((n) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) < 100_000);
  if (!ints || (width as number) < 200 || (height as number) < 200) return null;
  return {
    x: Math.round(x as number),
    y: Math.round(y as number),
    width: Math.round(width as number),
    height: Math.round(height as number),
    maximized: maximized === true,
  };
}

/**
 * Applies a patch from a screen to the current settings. Returns a NEW object;
 * fields that are missing, unknown or the wrong type leave the current value alone.
 */
export function applySettingsPatch(current: Settings, patch: unknown): Settings {
  const next: Settings = structuredClone(current);
  if (!isObject(patch)) return next;

  if (isObject(patch.printers)) {
    for (const kind of PRINT_KINDS) {
      if (!(kind in patch.printers)) continue;
      const v = patch.printers[kind];
      if (v === null) next.printers[kind] = null;
      else if (validPrinterName(v)) next.printers[kind] = v;
    }
  }
  if (isObject(patch.autoPrint)) {
    for (const kind of AUTO_PRINT_KINDS) {
      if (typeof patch.autoPrint[kind] === "boolean") next.autoPrint[kind] = patch.autoPrint[kind] as boolean;
    }
  }
  if (isObject(patch.drawer)) {
    const d = patch.drawer;
    if (typeof d.enabled === "boolean") next.drawer.enabled = d.enabled;
    if (typeof d.afterReceipt === "boolean") next.drawer.afterReceipt = d.afterReceipt;
    if (d.pin === 2 || d.pin === 5) next.drawer.pin = d.pin;
  }
  for (const key of ["launchAtLogin", "startInTray", "closeToTray"] as const) {
    if (typeof patch[key] === "boolean") next[key] = patch[key] as boolean;
  }
  if (isObject(patch.updates) && (patch.updates.channel === "stable" || patch.updates.channel === "beta")) {
    next.updates.channel = patch.updates.channel;
  }
  return next;
}

/** Reads settings.json content (anything at all) into valid settings, defaulting what is missing or broken. */
export function parseStoredSettings(raw: unknown): Settings {
  const base = applySettingsPatch(DEFAULT_SETTINGS, raw);
  if (!isObject(raw)) return base;
  return {
    ...base,
    zoom: clampZoom(raw.zoom),
    mainWindow: bounds(raw.mainWindow),
    diagnosticsWindow: bounds(raw.diagnosticsWindow),
    trayHintShown: raw.trayHintShown === true,
  };
}
