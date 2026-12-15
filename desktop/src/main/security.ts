import { app, session, shell, type Session, type WebContents, type WebPreferences } from "electron";

import { log, redact } from "./log";
import { permissionAllowed } from "./permissions";
import { isSafeExternalUrl } from "./urls";

/**
 * Electron's security checklist, applied in one place
 * (https://www.electronjs.org/docs/latest/tutorial/security):
 *
 *   - every renderer is sandboxed, context-isolated, without Node, without
 *     <webview>, and cannot load insecure content;
 *   - the web app runs in its own persistent session ("persist:web"), apart
 *     from the app's own screens;
 *   - permissions: only camera/mic, notifications and clipboard-write, only
 *     for the shop's own site (permissions.ts); USB/HID/serial devices never;
 *   - navigation and new windows are decided per window (shell.ts), and as a
 *     backstop every webContents refuses <webview>, refuses navigating to
 *     anything but http(s)/file, and opens no window it was not told to;
 *   - the app's own screens carry a strict CSP in their HTML
 *     (script-src 'self'; connect-src 'none'; …).
 */

export const WEB_PARTITION = "persist:web";

/** webPreferences every window starts from. */
export function securePreferences(extra: WebPreferences = {}): WebPreferences {
  return {
    contextIsolation: true,
    sandbox: true,
    nodeIntegration: false,
    nodeIntegrationInWorker: false,
    nodeIntegrationInSubFrames: false,
    webviewTag: false,
    webSecurity: true,
    allowRunningInsecureContent: false,
    experimentalFeatures: false,
    navigateOnDragDrop: false,
    safeDialogs: true,
    ...extra,
  };
}

export function webSession(): Session {
  return session.fromPartition(WEB_PARTITION);
}

/** Installs the permission rules on a session. `origin` is read on every call (it can change in Settings). */
export function hardenSession(ses: Session, origin: () => string): void {
  ses.setPermissionRequestHandler((_wc, permission, callback, details) => {
    const mediaTypes = "mediaTypes" in details ? details.mediaTypes : undefined;
    const allowed = permissionAllowed({ permission, url: details.requestingUrl, mediaTypes }, origin());
    if (!allowed) log.info(`permission ${permission} refused for ${redact(details.requestingUrl)}`);
    callback(allowed);
  });
  ses.setPermissionCheckHandler((_wc, permission, requestingOrigin, details) => {
    const mediaType = "mediaType" in details ? details.mediaType : undefined;
    return permissionAllowed(
      {
        permission,
        url: requestingOrigin || details.requestingUrl || "",
        mediaTypes: mediaType && mediaType !== "unknown" ? [mediaType] : permission === "media" ? ["video", "audio"] : undefined,
      },
      origin(),
    );
  });
  // Barcode guns are keyboards; nothing needs raw USB, HID or serial access.
  ses.setDevicePermissionHandler(() => false);
  ses.on("select-hid-device", (event, _details, callback) => {
    event.preventDefault();
    callback("");
  });
  ses.on("select-usb-device", (event, _details, callback) => {
    event.preventDefault();
    callback();
  });
  ses.on("select-serial-port", (event, _ports, _contents, callback) => {
    event.preventDefault();
    callback("");
  });
}

/** App-wide backstops, installed once at start-up. */
export function installGlobalGuards(): void {
  app.on("web-contents-created", (_event, contents: WebContents) => {
    contents.on("will-attach-webview", (event) => event.preventDefault());
    contents.on("will-navigate", (event, url) => {
      // Windows that allow navigation handle it themselves first (shell.ts);
      // this only stops schemes no window should ever follow.
      if (!/^(https?|file):/i.test(url)) event.preventDefault();
    });
  });
}

/** Test runs (--smoke) record what would have opened in the browser instead of opening it. */
export const externalOpened: string[] = [];

/** Opens a link in the default browser / mail / phone app, if it is a kind it is safe to hand over. */
export async function openExternalSafe(url: string): Promise<void> {
  if (!isSafeExternalUrl(url)) {
    log.warn(`refused to open ${redact(url)} outside the app`);
    return;
  }
  if (process.env.RH_DRY_EXTERNAL === "1") {
    externalOpened.push(url);
    return;
  }
  try {
    await shell.openExternal(new URL(url).toString());
  } catch (error) {
    log.error("openExternal failed", error);
  }
}
