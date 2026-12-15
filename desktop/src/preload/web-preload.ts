import { contextBridge, ipcRenderer } from "electron";

import { WEB, type WebBridge } from "../shared/shell-ipc";

/**
 * The preload of the web app's window (repairshelper.com). It gives the page
 * exactly one object, `window.repairsHelperDesktop`, with three calls, and
 * nothing else: no Node, no ipcRenderer, no file system. The main process
 * answers only when the call comes from the shop's own site (src/main/ipc.ts),
 * so a Stripe page or any other site loaded in the window gets nothing.
 *
 * It also points the page's window.print() at the desktop app, so the web
 * app's existing Print buttons print silently to the printer chosen in
 * Settings for that kind of page (receipt, label, repair ticket) and fall back
 * to the normal print dialog when none is chosen.
 */
const platform = process.platform === "darwin" ? "mac" : process.platform === "win32" ? "windows" : "linux";
const version = process.argv.find((a) => a.startsWith("--rh-version="))?.slice("--rh-version=".length) ?? "0.0.0";

const bridge: WebBridge = {
  isDesktop: true,
  version,
  platform,
  diagnosePhone: (ticketId) => ipcRenderer.invoke(WEB.diagnose, ticketId ?? null),
  print: () => ipcRenderer.invoke(WEB.print),
  openCashDrawer: () => ipcRenderer.invoke(WEB.openDrawer),
};

contextBridge.exposeInMainWorld("repairsHelperDesktop", Object.freeze(bridge));

// Runs in the page's own world, before its scripts. The bridge's print()
// already falls back to the dialog, so nothing else is needed here.
contextBridge.executeInMainWorld({
  func: () => {
    const desktop = (window as unknown as { repairsHelperDesktop?: { print(): Promise<unknown> } }).repairsHelperDesktop;
    if (!desktop) return;
    Object.defineProperty(window, "print", {
      configurable: true,
      writable: true,
      value: () => {
        void desktop.print();
      },
    });
  },
});
