import { app, BrowserWindow, clipboard, Menu, Notification, type MenuItemConstructorOptions, type WebContents } from "electron";

import { AUTO_PRINT_KINDS, type AutoPrintKind } from "../shared/settings";
import { log, redact } from "./log";
import { printContents, printReceiptAndKick } from "./printing";
import { openExternalSafe, securePreferences, WEB_PARTITION } from "./security";
import { getSettings } from "./settings-store";
import { decideNavigation, printKindForPath } from "./urls";

/**
 * Rules shared by every window that shows the web app: the main window's
 * page and the extra windows it opens (print previews, Ctrl+click). They
 * decide navigation (urls.ts → decideNavigation), new windows, the right-click
 * menu, and print-and-close for receipts.
 */

export type WebHost = {
  origin: () => string;
  /** Path of the web preload, and the version handed to it. */
  preload: string;
  version: string;
  /** "Continue with Google" was clicked: run it in the system browser. */
  googleSignIn: (url: string) => void;
};

/** webPreferences for any window showing the shop's site. */
export function webPreferences(host: WebHost) {
  return securePreferences({
    partition: WEB_PARTITION,
    preload: host.preload,
    spellcheck: true,
    additionalArguments: [`--rh-version=${host.version}`],
  });
}

export function attachWebGuards(contents: WebContents, host: WebHost): void {
  const onLeave = (event: { preventDefault(): void }, url: string, isMainFrame: boolean) => {
    if (!isMainFrame) return;
    const decision = decideNavigation(url, host.origin());
    if (decision === "allow") return;
    event.preventDefault();
    if (decision === "google-sign-in") host.googleSignIn(url);
    else if (decision === "external") void openExternalSafe(url);
    else log.warn(`blocked navigation to ${redact(url)}`);
  };
  contents.on("will-navigate", (event) => onLeave(event, event.url, event.isMainFrame));
  contents.on("will-redirect", (event) => onLeave(event, event.url, event.isMainFrame));

  contents.setWindowOpenHandler(({ url }) => {
    const decision = decideNavigation(url, host.origin());
    if (decision === "google-sign-in") host.googleSignIn(url);
    else if (decision === "external") void openExternalSafe(url);
    else if (decision === "allow") {
      if (new URL(url).origin === host.origin()) openAppWindow(url, host);
      else void openExternalSafe(url);
    }
    return { action: "deny" };
  });

  contents.on("context-menu", (_event, params) => {
    const items: MenuItemConstructorOptions[] = [];
    for (const suggestion of params.dictionarySuggestions.slice(0, 4)) {
      items.push({ label: suggestion, click: () => contents.replaceMisspelling(suggestion) });
    }
    if (params.misspelledWord) {
      items.push({ label: "Add to dictionary", click: () => contents.session.addWordToSpellCheckerDictionary(params.misspelledWord) });
      items.push({ type: "separator" });
    }
    if (params.isEditable) {
      items.push(
        { role: "undo", enabled: params.editFlags.canUndo },
        { role: "redo", enabled: params.editFlags.canRedo },
        { type: "separator" },
        { role: "cut", enabled: params.editFlags.canCut },
        { role: "copy", enabled: params.editFlags.canCopy },
        { role: "paste", enabled: params.editFlags.canPaste },
        { role: "selectAll" },
      );
    } else if (params.selectionText.trim()) {
      items.push({ role: "copy" });
    }
    if (params.linkURL && /^https?:/i.test(params.linkURL)) {
      if (items.length) items.push({ type: "separator" });
      items.push(
        { label: "Copy link", click: () => clipboard.writeText(params.linkURL) },
        { label: "Open link in browser", click: () => void openExternalSafe(params.linkURL) },
      );
    }
    if (!params.isEditable && !params.linkURL) {
      if (items.length) items.push({ type: "separator" });
      items.push(
        { label: "Back", enabled: contents.navigationHistory.canGoBack(), click: () => contents.navigationHistory.goBack() },
        { label: "Forward", enabled: contents.navigationHistory.canGoForward(), click: () => contents.navigationHistory.goForward() },
        { label: "Reload", click: () => contents.reload() },
      );
    }
    if (!app.isPackaged) items.push({ type: "separator" }, { label: "Inspect", click: () => contents.inspectElement(params.x, params.y) });
    if (items.length) Menu.buildFromTemplate(items).popup();
  });
}

/**
 * A same-site page the web app opened in a new tab: a print preview, a
 * download, a Ctrl+click. Receipts and repair tickets with "print straight
 * away" on never show: they print to their printer and the window closes. If
 * that fails, the window shows so the page can be printed by hand.
 */
export function openAppWindow(url: string, host: WebHost): BrowserWindow {
  const kind = printKindForPath(new URL(url).pathname);
  const settings = getSettings();
  const autoKind = kind && (AUTO_PRINT_KINDS as readonly string[]).includes(kind) ? (kind as AutoPrintKind) : null;
  const silent = Boolean(autoKind && settings.autoPrint[autoKind] && settings.printers[autoKind]);

  const win = new BrowserWindow({
    width: kind === "receipt" || kind === "label" ? 520 : 1000,
    height: 860,
    minWidth: 420,
    minHeight: 400,
    show: !silent,
    title: "Repairs helper",
    autoHideMenuBar: true,
    backgroundColor: "#ffffff",
    webPreferences: webPreferences(host),
  });
  attachWebGuards(win.webContents, host);
  void win.loadURL(url);

  if (silent && autoKind) {
    win.webContents.once("did-finish-load", () => {
      void (async () => {
        // Fonts and the barcode image first, or the slip prints in a fallback face.
        await win.webContents.executeJavaScript("document.fonts ? document.fonts.ready.then(() => true) : true", true).catch(() => true);
        await new Promise((r) => setTimeout(r, 250));
        const result = autoKind === "receipt" ? await printReceiptAndKick(win.webContents) : await printContents(win.webContents, autoKind);
        if (result.ok) {
          win.close();
          return;
        }
        log.warn(`auto-print ${autoKind} failed: ${result.error}`);
        win.show();
        if (Notification.isSupported()) new Notification({ title: "Could not print", body: result.error }).show();
      })();
    });
    win.webContents.once("did-fail-load", () => win.show());
  }
  return win;
}
