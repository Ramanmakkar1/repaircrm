import type { ShellBridge, ShellState } from "../shared/shell-ipc";
import { ICONS } from "./icons";

/**
 * The strip above the web app: back / forward / reload, the page title, and
 * the two things the web app cannot do itself: Diagnose phone and Settings.
 * The main process moves keyboard focus back to the web app after every
 * click here, so a barcode gun never types into the toolbar.
 */

declare global {
  interface Window {
    rhShell: ShellBridge;
  }
}

const shell = window.rhShell;
const $ = (sel: string) => document.querySelector<HTMLElement>(sel)!;

$('[data-nav="back"]').innerHTML = ICONS.back;
$('[data-nav="forward"]').innerHTML = ICONS.forward;
$('[data-nav="reload"]').innerHTML = ICONS.reload;
$('[data-open="settings"]').innerHTML = ICONS.settings;

function diagnoseLabel(onRepair: boolean): string {
  return `${ICONS.phone}<span>Diagnose phone</span>${onRepair ? '<span class="long">&nbsp;for this repair</span>' : ""}`;
}
$("#diagnose").innerHTML = diagnoseLabel(false);

let loading = false;

function render(state: ShellState): void {
  ($('[data-nav="back"]') as HTMLButtonElement).disabled = !state.canGoBack;
  ($('[data-nav="forward"]') as HTMLButtonElement).disabled = !state.canGoForward;
  loading = state.loading;
  const reload = $('[data-nav="reload"]');
  reload.innerHTML = loading ? ICONS.stop : ICONS.reload;
  reload.title = loading ? "Stop" : "Reload (Ctrl+R)";
  reload.setAttribute("aria-label", loading ? "Stop" : "Reload");
  $("#title").textContent = state.offline ? "Offline" : state.title.replace(/\s*[·|–-]\s*Repairs helper$/i, "") || "Repairs helper";
  $("#progress").classList.toggle("on", state.loading && !state.offline);
  $("#diagnose").innerHTML = diagnoseLabel(state.onRepair);
  $("#diagnose").title = state.onRepair ? "Diagnose this repair's phone over USB (Ctrl+Shift+D)" : "Diagnose a phone over USB (Ctrl+Shift+D)";
  $("#update").hidden = !state.updateReady;
}

document.addEventListener("click", (event) => {
  const el = (event.target as Element).closest<HTMLElement>("button");
  if (!el || (el as HTMLButtonElement).disabled) return;
  if (el.dataset.nav) {
    const action = el.dataset.nav === "reload" && loading ? "stop" : el.dataset.nav;
    void shell.nav(action as Parameters<ShellBridge["nav"]>[0]);
  } else if (el.dataset.open) void shell.open(el.dataset.open as Parameters<ShellBridge["open"]>[0]);
  else if (el.id === "update") void shell.installUpdate();
});

shell.onState(render);
