import { AUTO_PRINT_KINDS, PRINT_KIND_LABEL, PRINT_KINDS, type PrintKind, type SettingsPatch } from "../shared/settings";
import type { ActionResult, PrinterOption, SettingsView, ShellBridge, UpdateStatus } from "../shared/shell-ipc";

/**
 * Settings: the counter's printers and cash drawer, the barcode scanner
 * check, start-up, diagnostics connection, updates and the shop's address.
 * Every change applies at once (there is no Save button) and is checked
 * again in the main process (shared/settings.ts → applySettingsPatch).
 */

declare global {
  interface Window {
    rhShell: ShellBridge;
  }
}

const shell = window.rhShell;
let view: SettingsView | null = null;
let printers: PrinterOption[] = [];

const esc = (value: unknown) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel);

const AUTO_HINT: Record<string, string> = {
  receipt: "Print receipts straight away when a sale is paid (no preview).",
  ticket: "Print repair tickets straight away when one is opened for printing.",
};

function printerSelect(kind: PrintKind): string {
  const current = view!.settings.printers[kind];
  const known = printers.some((p) => p.name === current);
  const options = [
    `<option value="">Ask each time (print dialog)</option>`,
    ...printers.map((p) => `<option value="${esc(p.name)}" ${p.name === current ? "selected" : ""}>${esc(p.displayName)}${p.isDefault ? " (Windows default)" : ""}</option>`),
    current && !known ? `<option value="${esc(current)}" selected>${esc(current)} (not connected)</option>` : "",
  ];
  return `<select id="printer-${kind}" data-printer="${kind}" aria-label="${esc(PRINT_KIND_LABEL[kind])} printer">${options.join("")}</select>`;
}

function check(id: string, on: boolean, label: string, hint?: string, disabled = false): string {
  return `<label class="check"><input type="checkbox" id="${id}" ${on ? "checked" : ""} ${disabled ? "disabled" : ""} /><span>${esc(label)}${hint ? `<small>${esc(hint)}</small>` : ""}</span></label>`;
}

function updateBlock(status: UpdateStatus): string {
  const tone = status.state === "ready" ? "ok" : status.state === "error" ? "error" : "";
  const button =
    status.state === "ready"
      ? `<button class="btn primary" id="install-update">Restart to update</button>`
      : `<button class="btn outline" id="check-updates" ${status.state === "disabled" || status.state === "checking" ? "disabled" : ""}>Check for updates</button>`;
  return `<p class="status ${tone}" id="update-status">${esc(status.message || "Updates download by themselves and install when the app restarts.")}</p><div class="row">${button}</div>`;
}

function render(): void {
  if (!view) return;
  const s = view.settings;
  const conn = view.connection;
  $("#version")!.textContent = `Version ${view.version} · ${view.platform === "darwin" ? "Mac" : view.platform === "win32" ? "Windows" : view.platform}`;
  const drawerOk = s.drawer.enabled && Boolean(s.printers.receipt);

  $("#sections")!.innerHTML = `
  <section class="card" aria-labelledby="h-printers">
    <h2 id="h-printers">Printers</h2>
    <p class="lead">Choose a printer for each kind of printout. With one chosen, the Print buttons in Repairs helper print straight to it at the paper it holds (an 80 mm roll, labels, Letter or A4). “Ask each time” shows the print dialog.</p>
    <div class="grid">
      ${PRINT_KINDS.map(
        (kind) => `<label for="printer-${kind}">${esc(PRINT_KIND_LABEL[kind])}</label>${printerSelect(kind)}<button class="btn outline" data-test="${kind}" ${s.printers[kind] ? "" : "disabled"}>Test page</button>`,
      ).join("")}
    </div>
    ${AUTO_PRINT_KINDS.map((kind) => check(`auto-${kind}`, s.autoPrint[kind], AUTO_HINT[kind], s.printers[kind] ? undefined : `Choose the ${PRINT_KIND_LABEL[kind].toLowerCase()} printer first.`, !s.printers[kind])).join("")}
    <p class="status" id="print-status" hidden></p>
    ${printers.length ? "" : `<p class="status error">No printers found. Add the printer in Windows Settings → Bluetooth &amp; devices → Printers, then reopen this window.</p>`}
  </section>

  <section class="card" aria-labelledby="h-drawer">
    <h2 id="h-drawer">Cash drawer</h2>
    <p class="lead">A cash drawer plugs into the receipt printer’s drawer port (the phone-style socket). The app opens it by sending the printer the standard ESC/POS “open drawer” signal.</p>
    ${check("drawer-enabled", s.drawer.enabled, "A cash drawer is connected to the receipt printer", s.printers.receipt ? undefined : "Choose the receipt printer above first.", !s.printers.receipt)}
    ${check("drawer-after", s.drawer.afterReceipt, "Open the drawer after each printed receipt", undefined, !s.drawer.enabled)}
    <div class="row">
      <label for="drawer-pin">Drawer socket</label>
      <select id="drawer-pin" class="auto" ${s.drawer.enabled ? "" : "disabled"}>
        <option value="2" ${s.drawer.pin === 2 ? "selected" : ""}>Pin 2 (most drawers)</option>
        <option value="5" ${s.drawer.pin === 5 ? "selected" : ""}>Pin 5 (second drawer)</option>
      </select>
      <button class="btn outline" id="drawer-test" ${drawerOk ? "" : "disabled"}>Open drawer now</button>
    </div>
    <p class="status" id="drawer-status" hidden></p>
  </section>

  <section class="card" aria-labelledby="h-scanner">
    <h2 id="h-scanner">Barcode scanner</h2>
    <p class="lead">USB and Bluetooth scanners that type what they read (“keyboard mode”, the default for most) work anywhere in the app: scan a label and it opens. Set the scanner to send <strong>Enter</strong> after each scan. Click below and scan something to test it.</p>
    <input type="text" class="scan-test" id="scan-test" placeholder="Click here, then scan a barcode" autocomplete="off" spellcheck="false" />
    <p class="status" id="scan-status" hidden></p>
  </section>

  <section class="card" aria-labelledby="h-start">
    <h2 id="h-start">Start-up and window</h2>
    ${check("launch", s.launchAtLogin, `Start Repairs helper when I sign in to ${view.platform === "darwin" ? "this Mac" : "Windows"}`)}
    ${check("start-tray", s.startInTray, "When it starts by itself, wait in the tray instead of opening the window", undefined, !s.launchAtLogin)}
    ${check("close-tray", s.closeToTray, "Keep running in the tray when the window is closed", "Scans, prints, updates and notifications keep working. Quit from the tray or File → Quit.")}
  </section>

  <section class="card" aria-labelledby="h-diag">
    <h2 id="h-diag">Phone diagnostics</h2>
    <dl class="kv">
      <dt>This PC</dt><dd>${conn.signedIn ? `Connected to <strong>${esc(conn.signedIn.shop)}</strong> as ${esc(conn.signedIn.user)}` : "Not connected yet"}</dd>
      <dt>Shop</dt><dd>${esc(conn.serverUrl)}</dd>
    </dl>
    <div class="row"><button class="btn outline" id="open-diagnostics">${conn.signedIn ? "Open diagnostics" : "Connect this PC"}</button></div>
  </section>

  <section class="card" aria-labelledby="h-updates">
    <h2 id="h-updates">Updates</h2>
    <div class="row">
      <label for="channel">Updates channel</label>
      <select id="channel" class="auto">
        <option value="stable" ${s.updates.channel === "stable" ? "selected" : ""}>Stable</option>
        <option value="beta" ${s.updates.channel === "beta" ? "selected" : ""}>Beta (new features first)</option>
      </select>
    </div>
    <div id="update-block">${updateBlock(view.update)}</div>
  </section>

  <section class="card" aria-labelledby="h-server">
    <h2 id="h-server">Shop web address</h2>
    <p class="lead">Only change this if your shop uses its own address for Repairs helper.</p>
    <div class="row">
      <input type="url" id="server-url" value="${esc(conn.serverUrl)}" class="grow" spellcheck="false" />
      <button class="btn outline" id="server-save">Use this address</button>
    </div>
    <p class="status" id="server-status" hidden></p>
  </section>`;
}

function say(id: string, result: ActionResult | { ok: boolean; message?: string; error?: string }): void {
  const el = $(`#${id}`);
  if (!el) return;
  el.hidden = false;
  el.className = `status ${result.ok ? "ok" : "error"}`;
  el.textContent = result.ok ? (result.message ?? "Done.") : (result as { error: string }).error;
}

async function patch(p: SettingsPatch): Promise<void> {
  view = await shell.updateSettings(p);
  render();
}

document.addEventListener("change", (event) => {
  const el = event.target as HTMLInputElement | HTMLSelectElement;
  if (el.dataset.printer) void patch({ printers: { [el.dataset.printer]: el.value || null } });
  else if (el.id.startsWith("auto-")) void patch({ autoPrint: { [el.id.slice(5)]: (el as HTMLInputElement).checked } });
  else if (el.id === "drawer-enabled") void patch({ drawer: { enabled: (el as HTMLInputElement).checked } });
  else if (el.id === "drawer-after") void patch({ drawer: { afterReceipt: (el as HTMLInputElement).checked } });
  else if (el.id === "drawer-pin") void patch({ drawer: { pin: el.value === "5" ? 5 : 2 } });
  else if (el.id === "launch") void patch({ launchAtLogin: (el as HTMLInputElement).checked });
  else if (el.id === "start-tray") void patch({ startInTray: (el as HTMLInputElement).checked });
  else if (el.id === "close-tray") void patch({ closeToTray: (el as HTMLInputElement).checked });
  else if (el.id === "channel") void patch({ updates: { channel: el.value === "beta" ? "beta" : "stable" } });
});

document.addEventListener("click", (event) => {
  const el = (event.target as Element).closest<HTMLButtonElement>("button");
  if (!el || el.disabled) return;
  if (el.dataset.test) {
    el.disabled = true;
    void shell.testPrint(el.dataset.test as PrintKind).then((r) => {
      el.disabled = false;
      say("print-status", r);
    });
  } else if (el.id === "drawer-test") {
    el.disabled = true;
    void shell.openDrawer().then((r) => {
      el.disabled = false;
      say("drawer-status", r);
    });
  } else if (el.id === "open-diagnostics") void shell.open("diagnostics");
  else if (el.id === "check-updates") void shell.checkForUpdates().then(showUpdate);
  else if (el.id === "install-update") void shell.installUpdate();
  else if (el.id === "server-save") {
    const value = $<HTMLInputElement>("#server-url")!.value;
    void shell.setServerUrl(value).then(async (r) => {
      if (r.ok) {
        view = await shell.settings();
        render();
      }
      say("server-status", r);
    });
  }
});

function showUpdate(status: UpdateStatus): void {
  if (!view) return;
  view = { ...view, update: status };
  const block = $("#update-block");
  if (block) block.innerHTML = updateBlock(status);
}

// ---- scanner test: a gun types a burst (each key within ~50 ms) ending in Enter.
let keyTimes: number[] = [];
document.addEventListener("keydown", (event) => {
  if ((event.target as HTMLElement).id !== "scan-test") return;
  if (event.key === "Enter") {
    event.preventDefault();
    const input = event.target as HTMLInputElement;
    const code = input.value;
    const gaps = keyTimes.slice(1).map((t, i) => t - keyTimes[i]);
    const slowest = gaps.length ? Math.max(...gaps) : 0;
    const scanner = code.length >= 3 && slowest <= 50;
    say("scan-status", scanner
      ? { ok: true, message: `Scanner works: read “${code}” (${code.length} characters in ${Math.round(keyTimes[keyTimes.length - 1] - keyTimes[0])} ms).` }
      : { ok: false, error: code ? `Read “${code}”, but it arrived at typing speed. If that was the scanner, check it is in keyboard (HID) mode.` : "Nothing was read. Check the scanner sends Enter after each scan." });
    input.value = "";
    keyTimes = [];
    return;
  }
  if (event.key.length === 1) keyTimes.push(event.timeStamp);
});

async function start(): Promise<void> {
  [view, printers] = await Promise.all([shell.settings(), shell.printers()]);
  render();
}

shell.onUpdate(showUpdate);
void start();
