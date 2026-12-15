import type { OverlayInfo, ShellBridge } from "../shared/shell-ipc";

/**
 * The screen over the web app while it loads (splash) or cannot be reached
 * (offline). Offline retries by itself every 15 seconds and the moment
 * Windows says the network is back; the button tries at once. Diagnostics
 * still works offline (it reads phones over USB), so it is offered here too.
 */

declare global {
  interface Window {
    rhShell: ShellBridge;
  }
}

const shell = window.rhShell;
const $ = (sel: string) => document.querySelector<HTMLElement>(sel)!;
let timer: ReturnType<typeof setInterval> | undefined;

function show(info: OverlayInfo | null): void {
  clearInterval(timer);
  const offline = info?.mode === "offline";
  $("#splash").hidden = offline;
  $("#offline").hidden = !offline;
  if (!offline || !info) return;
  $("#reason").textContent = info.reason ?? "Check the internet connection.";
  $("#address").textContent = info.serverUrl;
  let left = info.retryInSeconds;
  const tick = () => {
    $("#countdown").textContent = left === null ? "Trying again…" : `Trying again in ${left} s.`;
    if (left !== null && left > 0) left -= 1;
  };
  tick();
  if (left !== null) timer = setInterval(tick, 1000);
  ($("#retry") as HTMLButtonElement).focus();
}

$("#retry").addEventListener("click", () => {
  $("#countdown").textContent = "Trying again…";
  void shell.retry();
});
$("#diagnose").addEventListener("click", () => void shell.open("diagnostics"));
window.addEventListener("online", () => {
  if (!$("#offline").hidden) void shell.retry();
});

shell.onOverlay(show);
void shell.overlayInfo().then(show);
