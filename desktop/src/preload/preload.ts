import { contextBridge, ipcRenderer } from "electron";

import { CHANNELS, type DiagnosticsContext, type RhBridge } from "../shared/ipc";

/**
 * The only door between the diagnostics screen and the rest of the PC: a
 * fixed list of calls, each forwarded to a handler in the main process that
 * checks the sender and the arguments (src/main/diagnostics.ts). No Node, no
 * ipcRenderer and no token is exposed to the page.
 */
const bridge: RhBridge = {
  info: () => ipcRenderer.invoke(CHANNELS.info),
  pair: (serverUrl, code) => ipcRenderer.invoke(CHANNELS.pair, serverUrl, code),
  signOut: () => ipcRenderer.invoke(CHANNELS.signOut),
  openPairPage: (serverUrl) => ipcRenderer.invoke(CHANNELS.openPairPage, serverUrl),
  openWebApp: (path) => ipcRenderer.invoke(CHANNELS.openWebApp, path),
  openExternal: (url) => ipcRenderer.invoke(CHANNELS.openExternal, url),
  scan: () => ipcRenderer.invoke(CHANNELS.scan),
  diagnose: (platform, id) => ipcRenderer.invoke(CHANNELS.diagnose, platform, id),
  searchTickets: (q) => ipcRenderer.invoke(CHANNELS.searchTickets, q),
  searchCustomers: (q) => ipcRenderer.invoke(CHANNELS.searchCustomers, q),
  createTicket: (input) => ipcRenderer.invoke(CHANNELS.createTicket, input),
  upload: (input) => ipcRenderer.invoke(CHANNELS.upload, input),
  connectWithSignIn: () => ipcRenderer.invoke(CHANNELS.connectWithSignIn),
  context: () => ipcRenderer.invoke(CHANNELS.context),
  onContext: (listener) => {
    const handler = (_event: unknown, context: DiagnosticsContext) => listener(context);
    ipcRenderer.on(CHANNELS.contextChanged, handler);
    return () => ipcRenderer.removeListener(CHANNELS.contextChanged, handler);
  },
};

contextBridge.exposeInMainWorld("rh", bridge);
