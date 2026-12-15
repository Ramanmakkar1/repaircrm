import { pathToFileURL } from "node:url";

/**
 * Who may call the main process (see ipc.ts). Pure, so it is unit tested.
 */

export type SenderCheck = (frameUrl: string) => boolean;

/** A page bundled with the app (dist/renderer/...). Query and hash are ignored. */
export function localPage(...files: string[]): SenderCheck {
  const allowed = new Set(files.map((file) => pathToFileURL(file).pathname.toLowerCase()));
  return (frameUrl) => {
    try {
      const url = new URL(frameUrl);
      return url.protocol === "file:" && allowed.has(url.pathname.toLowerCase());
    } catch {
      return false;
    }
  };
}

/** A page of the shop's Repairs helper (same origin as the app window). */
export function appSite(origin: () => string): SenderCheck {
  return (frameUrl) => {
    try {
      return new URL(frameUrl).origin === origin();
    } catch {
      return false;
    }
  };
}

