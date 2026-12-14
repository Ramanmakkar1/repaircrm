import { ipcMain, type IpcMainInvokeEvent } from "electron";
import { log } from "./log";
import type { SenderCheck } from "./sender";

export { appSite, localPage, type SenderCheck } from "./sender";

/**
 * One way to answer a screen: `handle(channel, from, fn)`.
 *
 * `from` says who may call. Every IPC message is checked against it before
 * `fn` runs: the frame that sent it must be a main frame whose URL is one of
 * the app's own files (`localPage(...)`) or, for the web bridge, a page of the
 * shop's own site (`appSite(...)`). Anything else is refused and logged. The
 * arguments are then checked by `fn` itself with src/main/validate.ts.
 */

export class RefusedError extends Error {}

export function senderAllowed(event: IpcMainInvokeEvent, from: SenderCheck): boolean {
  const frame = event.senderFrame;
  if (!frame || frame.parent !== null) return false;
  return from(frame.url);
}

export function handle<A extends unknown[], R>(
  channel: string,
  from: SenderCheck,
  fn: (event: IpcMainInvokeEvent, ...args: A) => R | Promise<R>,
): void {
  ipcMain.handle(channel, (event, ...args) => {
    if (!senderAllowed(event, from)) {
      log.warn(`IPC ${channel} refused from ${event.senderFrame?.url ?? "an unknown frame"}`);
      throw new RefusedError("Not allowed.");
    }
    return fn(event, ...(args as A));
  });
}
