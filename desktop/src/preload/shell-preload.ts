import { contextBridge, ipcRenderer } from "electron";

import { SHELL, type OverlayInfo, type ShellBridge, type ShellState, type UpdateStatus } from "../shared/shell-ipc";

/**
 * window.rhShell for the app's own screens: the toolbar, the splash and
 * offline screen, and Settings. A fixed list of calls; the main process
 * answers each only for the screen it belongs to (src/main/ipc.ts).
 */
function subscribe<T>(channel: string, listener: (value: T) => void): () => void {
  const handler = (_event: unknown, value: T) => listener(value);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
}

const bridge: ShellBridge = {
  nav: (action) => ipcRenderer.invoke(SHELL.nav, action),
  open: (target) => ipcRenderer.invoke(SHELL.open, target),
  onState: (listener) => subscribe<ShellState>(SHELL.state, listener),
  overlayInfo: () => ipcRenderer.invoke(SHELL.overlayInfo),
  retry: () => ipcRenderer.invoke(SHELL.retry),
  onOverlay: (listener) => subscribe<OverlayInfo>(SHELL.overlay, listener),
  settings: () => ipcRenderer.invoke(SHELL.settings),
  updateSettings: (patch) => ipcRenderer.invoke(SHELL.updateSettings, patch),
  printers: () => ipcRenderer.invoke(SHELL.printers),
  testPrint: (kind) => ipcRenderer.invoke(SHELL.testPrint, kind),
  openDrawer: () => ipcRenderer.invoke(SHELL.openDrawer),
  checkForUpdates: () => ipcRenderer.invoke(SHELL.checkForUpdates),
  installUpdate: () => ipcRenderer.invoke(SHELL.installUpdate),
  setServerUrl: (url) => ipcRenderer.invoke(SHELL.setServerUrl, url),
  onUpdate: (listener) => subscribe<UpdateStatus>(SHELL.update, listener),
};

contextBridge.exposeInMainWorld("rhShell", bridge);
