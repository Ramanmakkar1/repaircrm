import { staffChecksFor } from "../../../lib/diagnostics/evaluate";
import type { CheckStatus, StaffCheckResult } from "../../../lib/diagnostics/types";
import type {
  AppInfo,
  ConnectedPhone,
  CustomerPick,
  DiagnoseResult,
  DiagnosticsContext,
  RhBridge,
  TicketPick,
  UploadResult,
} from "../shared/ipc";

/**
 * The PC app's screen. Plain DOM, no framework: two screens (Connect, and
 * Phones + Report), rendered from one state object. Inputs write to state
 * without re-rendering, so typing never loses focus; buttons re-render.
 */

declare global {
  interface Window {
    rh: RhBridge;
    __rhTest: {
      show(screen: "connect" | "main"): void;
      diagnoseFirst(): Promise<void>;
      openAttach(): void;
    };
  }
}

const rh = window.rh;

type Diagnosed = Extract<DiagnoseResult, { ok: true }> & { phone: ConnectedPhone };

const state = {
  info: null as AppInfo | null,
  screen: "loading" as "loading" | "connect" | "main",
  connect: { serverUrl: "", code: "", busy: false, linking: false, error: "" },
  /** A repair the window was opened for that could not be loaded (deleted, another shop…). */
  contextError: "",
  phones: [] as ConnectedPhone[],
  problems: [] as string[],
  scanning: false,
  diagnosing: null as string | null,
  error: "",
  result: null as Diagnosed | null,
  imei: "",
  serial: "",
  staff: {} as Record<string, { result: StaffCheckResult; note: string }>,
  notes: "",
  ticket: null as TicketPick | null,
  picker: {
    open: false,
    mode: "search" as "search" | "new",
    q: "",
    results: [] as TicketPick[],
    loading: false,
    customerQ: "",
    customers: [] as CustomerPick[],
    customer: null as CustomerPick | null,
    first: "",
    last: "",
    phone: "",
    subject: "",
    error: "",
  },
  saving: false,
  saved: null as Extract<UploadResult, { ok: true }> | null,
};

// ---------------------------------------------------------------- helpers --

const esc = (value: unknown) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T | null;

const WORD: Record<CheckStatus, string> = { pass: "Pass", warn: "Check", fail: "Fail", unknown: "Not read" };
const OVERALL: Record<CheckStatus, string> = { pass: "All good", warn: "Worth a look", fail: "Needs attention", unknown: "Could not read" };

function pill(status: CheckStatus, label = WORD[status]): string {
  return `<span class="pill is-${status}"><span class="dot" aria-hidden="true"></span>${esc(label)}</span>`;
}

function overall(summary: { pass: number; warn: number; fail: number; unknown: number }): CheckStatus {
  if (summary.fail) return "fail";
  if (summary.warn) return "warn";
  if (summary.pass) return "pass";
  return "unknown";
}

function debounce<A extends unknown[]>(fn: (...args: A) => void, ms: number) {
  let t: ReturnType<typeof setTimeout> | undefined;
  return (...args: A) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

// ----------------------------------------------------------------- render --

function render(): void {
  renderTopbar();
  const app = $("#app")!;
  app.dataset.screen = state.screen;
  if (state.screen === "connect") app.innerHTML = connectView();
  else if (state.screen === "main") app.innerHTML = mainView();
  bind();
}

function renderTopbar(): void {
  const s = state.info?.signedIn;
  $("#topbar")!.innerHTML = `
    <div class="brand">
      <img class="mark" src="./assets/husky-mark.png" alt="" />
      <span class="brand-name">Repairs helper</span>
      <span class="tag">Phone diagnostics</span>
      ${state.info?.mock.devices || state.info?.mock.server ? '<span class="tag is-sample">Sample mode</span>' : ""}
    </div>
    ${
      s && state.screen !== "connect"
        ? `<div class="top-actions">
            <span class="who" title="${esc(s.shop.name)} · ${esc(s.user.name)}"><strong>${esc(s.shop.name)}</strong><span> · ${esc(s.user.name)}</span></span>
            <button class="btn outline" data-action="open-web">Open Repairs helper</button>
            <button class="btn ghost" data-action="sign-out">Disconnect</button>
          </div>`
        : ""
    }`;
}

function connectView(): string {
  const c = state.connect;
  return `
  <section class="connect card" aria-labelledby="connect-title">
    <h1 id="connect-title">Connect this PC to your shop</h1>
    <p class="muted">Reports from this PC are saved to your shop, as you.</p>
    <div class="row">
      <button class="btn primary big" data-action="connect-sign-in" ${c.linking || c.busy ? "disabled" : ""}>${c.linking ? "Connecting…" : "Connect with my sign-in"}</button>
    </div>
    <p class="muted small">Uses the account you are signed in with in the Repairs helper window.</p>
    <p class="or"><span>or type a code</span></p>
    <ol class="steps">
      <li>On any device, open Repairs helper and go to <strong>Settings → PC app</strong>.</li>
      <li>Tap <strong>Get a code</strong>.</li>
      <li>Type the 8-character code here.</li>
    </ol>
    <form id="connect-form" class="stack" novalidate>
      <label class="field">
        <span>Code</span>
        <input id="code" class="code-input" autocomplete="off" spellcheck="false" maxlength="12" placeholder="ABCD-2345" value="${esc(c.code)}" />
      </label>
      <details class="advanced">
        <summary>Shop web address</summary>
        <label class="field">
          <span>Only change this if your shop uses its own address</span>
          <input id="server-url" type="url" value="${esc(c.serverUrl)}" />
        </label>
      </details>
      ${c.error ? `<p class="error" role="alert">${esc(c.error)}</p>` : ""}
      <div class="row">
        <button class="btn outline big" type="submit" ${c.busy || c.linking ? "disabled" : ""}>${c.busy ? "Connecting…" : "Connect with code"}</button>
        <button class="btn outline big" type="button" data-action="get-code">Get a code</button>
      </div>
    </form>
  </section>`;
}

function phoneCard(phone: ConnectedPhone): string {
  const busy = state.diagnosing === phone.id;
  const ready = phone.state === "ready";
  // One black primary per screen (DESIGN.md): once a report is showing, Save
  // report is it, and with several phones none of them is singled out.
  const readyCount = state.phones.filter((p) => p.state === "ready").length;
  const primary = ready && !state.result && readyCount === 1;
  return `
    <li class="phone">
      <div class="phone-head">
        <span class="os ${phone.platform}">${phone.platform === "ios" ? "iPhone" : "Android"}</span>
        <span class="phone-name">${esc(phone.name)}</span>
      </div>
      ${phone.message ? `<p class="hint">${esc(phone.message)}</p>` : ""}
      <button class="btn ${primary ? "primary" : "outline"} big wide" data-action="${ready ? "diagnose" : "scan"}" data-id="${esc(phone.id)}" data-platform="${phone.platform}" ${busy || state.diagnosing ? "disabled" : ""}>
        ${busy ? "Reading the phone…" : ready ? "Diagnose" : "Check again"}
      </button>
    </li>`;
}

function help(): string {
  return `
    <details class="help" ${state.phones.length === 0 ? "open" : ""}>
      <summary>iPhone: first time on this PC</summary>
      <ol>
        <li>Unlock the iPhone and plug it into this PC with a cable that carries data.</li>
        <li>On the iPhone, tap <strong>Trust</strong> and enter the passcode.</li>
        <li>Keep it unlocked while it is read (about 10 seconds).</li>
        <li>No iPhone found? Install <strong>Apple Devices</strong> from the Microsoft Store (or iTunes) once.</li>
      </ol>
    </details>
    <details class="help">
      <summary>Android: turn on USB debugging</summary>
      <ol>
        <li>Settings → About phone: tap <strong>Build number</strong> 7 times (Samsung: About phone → Software information).</li>
        <li>Settings → System → <strong>Developer options</strong>: turn on <strong>USB debugging</strong>.</li>
        <li>Plug the phone in and tap <strong>Allow</strong> (tick "Always allow from this computer").</li>
        <li>Turn USB debugging off again before the phone goes back to the customer.</li>
      </ol>
    </details>`;
}

function mainView(): string {
  const problems = state.problems.map((p) => `<p class="warn-line">${esc(p)}</p>`).join("");
  return `
  <div class="layout">
    <aside class="panel phones-panel" aria-labelledby="phones-title">
      <div class="panel-head">
        <h2 id="phones-title">Phones</h2>
        <button class="btn outline" data-action="scan" ${state.scanning ? "disabled" : ""}>${state.scanning ? "Looking…" : "Check for phones"}</button>
      </div>
      ${problems}
      ${
        state.phones.length
          ? `<ul class="phone-list">${state.phones.map(phoneCard).join("")}</ul>`
          : `<p class="empty">${state.scanning ? "Looking for phones…" : "No phone found. Plug one in with a USB cable, then press Check for phones."}</p>`
      }
      ${help()}
    </aside>
    <section class="panel report-panel" aria-labelledby="report-title">
      ${contextBanner()}
      ${state.error ? `<p class="error" role="alert">${esc(state.error)}</p>` : ""}
      ${state.result ? reportView(state.result) : `<div class="placeholder"><h2 id="report-title">Health report</h2><p class="muted">Plug in a phone and press Diagnose. Battery health, storage, security and more are read over USB in about 10 seconds.</p></div>`}
    </section>
  </div>`;
}

/** Opened from a repair page: say which repair the report will be saved to. */
function contextBanner(): string {
  if (state.contextError) return `<p class="warn-line">${esc(state.contextError)} Choose the repair below when you save.</p>`;
  const t = state.ticket;
  if (!t || state.result) return "";
  return `<p class="context">For repair <strong>#${t.number}</strong> · ${esc(t.customerName)}${t.device ? ` · ${esc(t.device)}` : ""}</p>`;
}

function reportView(r: Diagnosed): string {
  const defs = staffChecksFor(r.readings.platform);
  const staffDone = defs.filter((d) => (state.staff[d.id]?.result ?? "not_checked") !== "not_checked");
  const summary = { ...r.summary };
  for (const d of staffDone) summary[state.staff[d.id].result === "pass" ? "pass" : "fail"] += 1;
  const verdict = overall(summary);
  const id = r.readings.identity;

  return `
    <div class="report-head">
      <div>
        <h2 id="report-title">${esc([id.make, id.model].filter(Boolean).join(" ") || r.phone.name)}</h2>
        <p class="muted">${esc(r.readings.platform === "ios" ? "iOS" : "Android")} ${esc(id.osVersion ?? "")}${id.modelCode && id.modelCode !== id.model ? ` · ${esc(id.modelCode)}` : ""}</p>
      </div>
      <button class="btn outline" data-action="diagnose" data-id="${esc(r.phone.id)}" data-platform="${r.phone.platform}" ${state.diagnosing ? "disabled" : ""}>Read again</button>
    </div>

    <div class="verdict is-${verdict}">
      <strong>${OVERALL[verdict]}</strong>
      <span>${summary.fail} fail · ${summary.warn} to check · ${summary.pass} pass · ${summary.unknown} not read</span>
    </div>

    <div class="ids">
      <label class="field"><span>Serial number</span><input id="serial" value="${esc(state.serial)}" placeholder="Not read" /></label>
      <label class="field"><span>IMEI${r.readings.platform === "android" ? " (dial *#06# on the phone)" : ""}</span><input id="imei" inputmode="numeric" value="${esc(state.imei)}" placeholder="Not read" /></label>
    </div>

    <h3>Checked over USB</h3>
    <ul class="checks">
      ${r.checks
        .map(
          (c) => `<li class="check">
            <div class="check-head"><span class="check-label">${esc(c.label)}</span><span class="check-value">${esc(c.value ?? "—")}</span>${pill(c.status)}</div>
            <p class="check-detail">${esc(c.detail)}</p>
          </li>`,
        )
        .join("")}
    </ul>

    ${
      r.facts.length
        ? `<h3>Phone details</h3><dl class="facts">${r.facts.map((f) => `<div><dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd></div>`).join("")}</dl>`
        : ""
    }

    <h3>Check by hand <span class="muted small">USB cannot test these. Tap a result for each one you check.</span></h3>
    <ul class="staff">
      ${defs
        .map((d) => {
          const cur = state.staff[d.id]?.result ?? "not_checked";
          const opt = (value: StaffCheckResult, label: string) =>
            `<button type="button" class="seg ${cur === value ? "is-on" : ""} v-${value}" aria-pressed="${cur === value}" data-action="staff" data-id="${d.id}" data-value="${value}">${label}</button>`;
          return `<li class="staff-row"><span class="staff-label">${esc(d.label)}</span><span class="segs" role="group" aria-label="${esc(d.label)}">${opt("pass", "Pass")}${opt("fail", "Fail")}${opt("not_checked", "Skip")}</span></li>`;
        })
        .join("")}
    </ul>

    <label class="field"><span>Notes for the report (optional)</span><textarea id="notes" rows="3">${esc(state.notes)}</textarea></label>

    ${r.readings.notes.length ? `<details class="help"><summary>What could not be read (${r.readings.notes.length})</summary><ul>${r.readings.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></details>` : ""}

    <div class="attach card">
      <div class="attach-row">
        <div>
          <span class="label">Save to repair</span>
          <div class="attach-value">${state.ticket ? `#${state.ticket.number} · ${esc(state.ticket.customerName)} · ${esc(state.ticket.subject)}` : '<span class="muted">No repair chosen (the report is saved to the shop only)</span>'}</div>
        </div>
        <button class="btn outline" data-action="toggle-picker">${state.picker.open ? "Close" : state.ticket ? "Change" : "Choose repair"}</button>
      </div>
      ${state.picker.open ? pickerView() : ""}
    </div>

    ${state.saved ? savedView(state.saved) : ""}

    <div class="save-bar">
      <button class="btn primary big" data-action="save" ${state.saving ? "disabled" : ""}>${state.saving ? "Saving…" : state.saved ? "Save again" : "Save report"}</button>
    </div>`;
}

function pickerView(): string {
  const p = state.picker;
  const tabs = `<div class="tabs" role="tablist">
      <button role="tab" class="tab ${p.mode === "search" ? "is-on" : ""}" aria-selected="${p.mode === "search"}" data-action="picker-mode" data-value="search">Find a repair</button>
      <button role="tab" class="tab ${p.mode === "new" ? "is-on" : ""}" aria-selected="${p.mode === "new"}" data-action="picker-mode" data-value="new">New repair</button>
    </div>`;
  if (p.mode === "search") {
    return `<div class="picker">${tabs}
      <label class="field"><span>Repair number, customer name or phone</span><input id="ticket-q" type="search" value="${esc(p.q)}" placeholder="#1042 or Maria" /></label>
      <ul class="results" id="ticket-results">${ticketResults()}</ul>
    </div>`;
  }
  const id = state.result?.readings.identity;
  return `<div class="picker">${tabs}
    <label class="field"><span>Existing customer (search)</span><input id="customer-q" type="search" value="${esc(p.customerQ)}" placeholder="Name, phone or email" /></label>
    <ul class="results" id="customer-results">${customerResults()}</ul>
    ${
      p.customer
        ? `<p class="picked">Customer: <strong>${esc(p.customer.name)}</strong> <button class="link" data-action="clear-customer">Change</button></p>`
        : `<div class="grid2">
            <label class="field"><span>First name</span><input id="new-first" value="${esc(p.first)}" /></label>
            <label class="field"><span>Last name</span><input id="new-last" value="${esc(p.last)}" /></label>
            <label class="field"><span>Phone</span><input id="new-phone" value="${esc(p.phone)}" inputmode="tel" /></label>
          </div>`
    }
    <label class="field"><span>What is the repair for?</span><input id="new-subject" value="${esc(p.subject || `Health check: ${[id?.make, id?.model].filter(Boolean).join(" ")}`)}" /></label>
    ${p.error ? `<p class="error" role="alert">${esc(p.error)}</p>` : ""}
    <button class="btn primary" data-action="create-ticket">Start repair and use it</button>
  </div>`;
}

function ticketResults(): string {
  const p = state.picker;
  if (p.loading) return `<li class="muted pad">Searching…</li>`;
  if (!p.results.length) return `<li class="muted pad">No repairs found.</li>`;
  return p.results
    .map(
      (t) => `<li><button class="result" data-action="pick-ticket" data-id="${esc(t.id)}">
        <span class="result-main">#${t.number} · ${esc(t.customerName)}</span>
        <span class="result-sub">${esc(t.subject)}${t.device ? ` · ${esc(t.device)}` : ""} · ${esc(t.status)}</span>
      </button></li>`,
    )
    .join("");
}

function customerResults(): string {
  const p = state.picker;
  if (p.customer || !p.customerQ.trim()) return "";
  if (!p.customers.length) return `<li class="muted pad">No match: fill in a new customer below.</li>`;
  return p.customers
    .map(
      (c) => `<li><button class="result" data-action="pick-customer" data-id="${esc(c.id)}">
        <span class="result-main">${esc(c.name)}</span><span class="result-sub">${esc([c.phone, c.email].filter(Boolean).join(" · "))}</span>
      </button></li>`,
    )
    .join("");
}

function savedView(saved: Extract<UploadResult, { ok: true }>): string {
  return `<div class="saved" role="status">
      <strong>Report saved.</strong>
      <span>${saved.summary.fail} fail · ${saved.summary.warn} to check · ${saved.summary.pass} pass</span>
      <span class="row">
        <button class="btn outline" data-action="open-url" data-url="${esc(saved.reportUrl)}">Open printable report</button>
        ${saved.ticketUrl ? `<button class="btn outline" data-action="open-url" data-url="${esc(saved.ticketUrl)}">Open repair</button>` : ""}
      </span>
    </div>`;
}

// ---------------------------------------------------------------- binding --

function bind(): void {
  const on = (sel: string, ev: string, fn: (e: Event) => void) => $(sel)?.addEventListener(ev, fn);
  const input = (sel: string, fn: (v: string) => void) =>
    on(sel, "input", (e) => fn((e.target as HTMLInputElement | HTMLTextAreaElement).value));

  on("#connect-form", "submit", (e) => {
    e.preventDefault();
    void connect();
  });
  input("#code", (v) => (state.connect.code = v));
  input("#server-url", (v) => (state.connect.serverUrl = v));
  input("#imei", (v) => (state.imei = v));
  input("#serial", (v) => (state.serial = v));
  input("#notes", (v) => (state.notes = v));
  input("#ticket-q", (v) => {
    state.picker.q = v;
    searchTicketsSoon();
  });
  input("#customer-q", (v) => {
    state.picker.customerQ = v;
    searchCustomersSoon();
  });
  input("#new-first", (v) => (state.picker.first = v));
  input("#new-last", (v) => (state.picker.last = v));
  input("#new-phone", (v) => (state.picker.phone = v));
  input("#new-subject", (v) => (state.picker.subject = v));
}

document.addEventListener("click", (event) => {
  const el = (event.target as Element).closest<HTMLElement>("[data-action]");
  if (!el || (el as HTMLButtonElement).disabled) return;
  const { action, id = "", value = "", platform = "", url = "" } = el.dataset;
  switch (action) {
    case "get-code":
      void rh.openPairPage(state.connect.serverUrl);
      break;
    case "connect-sign-in":
      void connectWithSignIn();
      break;
    case "open-web":
      void rh.openWebApp("/counter");
      break;
    case "sign-out":
      void signOut();
      break;
    case "scan":
      void scan();
      break;
    case "diagnose":
      void diagnose(platform === "ios" ? "ios" : "android", id);
      break;
    case "staff": {
      state.staff[id] = { result: value as StaffCheckResult, note: state.staff[id]?.note ?? "" };
      rerenderKeepScroll();
      break;
    }
    case "toggle-picker":
      state.picker.open = !state.picker.open;
      rerenderKeepScroll();
      if (state.picker.open) void searchTickets();
      break;
    case "picker-mode":
      state.picker.mode = value === "new" ? "new" : "search";
      rerenderKeepScroll();
      break;
    case "pick-ticket":
      state.ticket = state.picker.results.find((t) => t.id === id) ?? null;
      state.picker.open = false;
      rerenderKeepScroll();
      break;
    case "pick-customer":
      state.picker.customer = state.picker.customers.find((c) => c.id === id) ?? null;
      rerenderKeepScroll();
      break;
    case "clear-customer":
      state.picker.customer = null;
      rerenderKeepScroll();
      break;
    case "create-ticket":
      void createTicket();
      break;
    case "save":
      void save();
      break;
    case "open-url":
      void rh.openExternal(url);
      break;
  }
});

function rerenderKeepScroll(): void {
  const panel = $(".report-panel");
  const top = panel?.scrollTop ?? 0;
  render();
  const next = $(".report-panel");
  if (next) next.scrollTop = top;
}

// ---------------------------------------------------------------- actions --

async function connect(): Promise<void> {
  state.connect.busy = true;
  state.connect.error = "";
  render();
  const result = await rh.pair(state.connect.serverUrl, state.connect.code);
  state.connect.busy = false;
  if (!result.ok) {
    state.connect.error = result.error;
    render();
    $<HTMLInputElement>("#code")?.focus();
    return;
  }
  state.info = await rh.info();
  state.screen = "main";
  state.connect.code = "";
  render();
  void scan();
}

async function connectWithSignIn(): Promise<void> {
  state.connect.linking = true;
  state.connect.error = "";
  render();
  const result = await rh.connectWithSignIn();
  state.connect.linking = false;
  if (!result.ok) {
    state.connect.error = result.error;
    render();
    return;
  }
  state.info = await rh.info();
  state.screen = "main";
  render();
  void scan();
}

async function signOut(): Promise<void> {
  await rh.signOut();
  state.info = await rh.info();
  state.screen = "connect";
  render();
}

async function scan(): Promise<void> {
  state.scanning = true;
  render();
  const result = await rh.scan();
  state.scanning = false;
  state.phones = result.phones;
  state.problems = result.problems;
  render();
}

async function diagnose(platform: "ios" | "android", id: string): Promise<void> {
  const phone = state.phones.find((p) => p.id === id);
  if (!phone) return;
  state.diagnosing = id;
  state.error = "";
  render();
  const result = await rh.diagnose(platform, id);
  state.diagnosing = null;
  if (!result.ok) {
    state.error = result.error;
  } else {
    const fresh = state.result?.phone.id !== id;
    state.result = { ...result, phone };
    state.imei = result.readings.identity.imei ?? (fresh ? "" : state.imei);
    state.serial = result.readings.identity.serial ?? (fresh ? "" : state.serial);
    if (fresh) {
      state.staff = {};
      state.notes = "";
      state.saved = null;
    }
  }
  render();
}

const searchTicketsSoon = debounce(() => void searchTickets(), 250);
const searchCustomersSoon = debounce(() => void searchCustomers(), 250);

async function searchTickets(): Promise<void> {
  state.picker.loading = true;
  const list = $("#ticket-results");
  if (list) list.innerHTML = ticketResults();
  const result = await rh.searchTickets(state.picker.q);
  state.picker.loading = false;
  state.picker.results = result.ok ? result.data : [];
  const after = $("#ticket-results");
  if (after) after.innerHTML = result.ok ? ticketResults() : `<li class="error pad">${esc(result.error)}</li>`;
}

async function searchCustomers(): Promise<void> {
  const result = await rh.searchCustomers(state.picker.customerQ);
  state.picker.customers = result.ok ? result.data : [];
  const list = $("#customer-results");
  if (list) list.innerHTML = customerResults();
}

async function createTicket(): Promise<void> {
  const p = state.picker;
  const id = state.result?.readings.identity;
  const subject = (p.subject || `Health check: ${[id?.make, id?.model].filter(Boolean).join(" ")}`).trim();
  if (!p.customer && !p.first.trim()) {
    p.error = "Pick a customer, or type the new customer's first name.";
    rerenderKeepScroll();
    return;
  }
  const result = await rh.createTicket({
    customerId: p.customer?.id ?? null,
    customer: p.customer ? null : { firstName: p.first.trim(), lastName: p.last.trim(), phone: p.phone.trim() || null },
    subject,
    device: id ? { make: id.make, model: id.model, serial: state.serial || id.serial } : null,
  });
  if (!result.ok) {
    p.error = result.error;
    rerenderKeepScroll();
    return;
  }
  state.ticket = result.data;
  Object.assign(p, { open: false, error: "", first: "", last: "", phone: "", subject: "", customer: null, customerQ: "" });
  rerenderKeepScroll();
}

async function save(): Promise<void> {
  const r = state.result;
  if (!r) return;
  state.saving = true;
  state.error = "";
  rerenderKeepScroll();
  const readings = {
    ...r.readings,
    identity: { ...r.readings.identity, imei: state.imei.trim() || null, serial: state.serial.trim() || null },
  };
  const staffChecks = staffChecksFor(r.readings.platform).map((d) => ({
    id: d.id,
    label: d.label,
    result: state.staff[d.id]?.result ?? ("not_checked" as const),
    note: state.staff[d.id]?.note?.trim() || null,
  }));
  const result = await rh.upload({
    ticketId: state.ticket?.id ?? null,
    customerId: null,
    readings,
    staffChecks,
    notes: state.notes.trim() || null,
  });
  state.saving = false;
  if (result.ok) state.saved = result;
  else state.error = result.error;
  rerenderKeepScroll();
}

// ------------------------------------------------------------------ start --

function applyContext(context: DiagnosticsContext): void {
  state.contextError = context.ticketError ?? "";
  if (context.ticket) {
    state.ticket = context.ticket;
    state.picker.open = false;
  }
  if (state.screen === "main") rerenderKeepScroll();
}

async function start(): Promise<void> {
  rh.onContext(applyContext);
  applyContext(await rh.context());
  state.info = await rh.info();
  state.connect.serverUrl = state.info.serverUrl;
  state.screen = state.info.signedIn ? "main" : "connect";
  render();
  if (state.screen === "main") void scan();
}

window.__rhTest = {
  show(screen) {
    state.screen = screen;
    render();
  },
  async diagnoseFirst() {
    state.screen = "main";
    if (!state.phones.length) await scan();
    const first = state.phones.find((p) => p.state === "ready");
    if (first) await diagnose(first.platform, first.id);
  },
  openAttach() {
    state.picker.open = true;
    rerenderKeepScroll();
    void searchTickets();
    $(".attach")?.scrollIntoView();
  },
};

void start();
