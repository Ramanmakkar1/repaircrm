import type { DiagnosticSummary } from "../../../lib/diagnostics/types";
import type { CustomerPick, NewTicketInput, Result, SignedIn, TicketPick, UploadInput, UploadResult } from "../shared/ipc";

/**
 * The PC app's client for /api/desktop on the shop's Repairs helper.
 * Runs in the main process (Node fetch), so the token never enters the
 * renderer. With --mock-server every call answers locally with sample data,
 * so the whole flow can be tried without an account or a network.
 */

type Conn = { serverUrl: string; token: string | null; mock: boolean; appVersion: string };

async function call<T>(conn: Conn, path: string, init: { method?: string; body?: unknown; auth?: boolean } = {}): Promise<Result<T>> {
  const headers: Record<string, string> = { accept: "application/json" };
  if (init.body !== undefined) headers["content-type"] = "application/json";
  if (init.auth !== false) {
    if (!conn.token) return { ok: false, error: "This PC is not connected to a shop yet." };
    headers.authorization = `Bearer ${conn.token}`;
  }
  try {
    const response = await fetch(`${conn.serverUrl}${path}`, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(20_000),
    });
    const json = (await response.json().catch(() => null)) as { data?: T; error?: { message?: string } } | null;
    if (!response.ok || !json || json.data === undefined) {
      return { ok: false, error: json?.error?.message ?? `The server answered ${response.status}.` };
    }
    return { ok: true, data: json.data };
  } catch {
    return { ok: false, error: `Could not reach ${conn.serverUrl}. Check the internet connection.` };
  }
}

// --------------------------------------------------------------- mock data --

const MOCK_TICKETS: TicketPick[] = [
  { id: "t_1042", number: 1042, subject: "Screen cracked, battery drains fast", status: "In Progress", customerName: "Maria Lopez", device: "Apple iPhone 13", updatedAt: new Date().toISOString() },
  { id: "t_1041", number: 1041, subject: "Won't charge", status: "New", customerName: "Dev Patel", device: "Google Pixel 7", updatedAt: new Date().toISOString() },
  { id: "t_1038", number: 1038, subject: "Battery swap", status: "Waiting for Parts", customerName: "Ana Silva", device: "Samsung Galaxy S22", updatedAt: new Date().toISOString() },
];

const mockSignedIn: SignedIn = { user: { name: "Sample Tech", role: "TECH" }, shop: { name: "Sample Repair Shop" }, device: { id: "pc_mock", name: "Counter PC" } };

// ------------------------------------------------------------------- calls --

export async function pair(conn: Conn, code: string, deviceName: string): Promise<Result<{ token: string } & SignedIn>> {
  if (conn.mock) {
    return code.replace(/[\s-]/g, "").length === 8
      ? { ok: true, data: { token: `rhd_${"0".repeat(40)}`, ...mockSignedIn } }
      : { ok: false, error: "That code did not work. Codes are 8 letters and numbers." };
  }
  return call(conn, "/api/desktop/pair", { body: { code, deviceName, appVersion: conn.appVersion }, auth: false });
}

export async function me(conn: Conn): Promise<Result<SignedIn>> {
  if (conn.mock) return conn.token ? { ok: true, data: mockSignedIn } : { ok: false, error: "Not connected." };
  return call(conn, "/api/desktop/me");
}

export async function signOut(conn: Conn): Promise<void> {
  if (conn.mock || !conn.token) return;
  await call(conn, "/api/desktop/signout", { body: {} });
}

export async function searchTickets(conn: Conn, q: string): Promise<Result<TicketPick[]>> {
  if (conn.mock) {
    const needle = q.trim().toLowerCase().replace(/^#/, "");
    return { ok: true, data: MOCK_TICKETS.filter((t) => !needle || `${t.number} ${t.customerName} ${t.subject}`.toLowerCase().includes(needle)) };
  }
  return call(conn, `/api/desktop/tickets?${new URLSearchParams({ q })}`);
}

export async function ticketById(conn: Conn, id: string): Promise<Result<TicketPick>> {
  if (conn.mock) {
    const found = MOCK_TICKETS.find((t) => t.id === id);
    return found ? { ok: true, data: found } : { ok: false, error: "That repair was not found in this shop." };
  }
  const result = await call<TicketPick | TicketPick[]>(conn, `/api/desktop/tickets?${new URLSearchParams({ id })}`);
  if (!result.ok) return result;
  // A server from before ?id= answers with the latest repairs instead: use the match if it is there.
  if (Array.isArray(result.data)) {
    const match = result.data.find((t) => t.id === id);
    return match ? { ok: true, data: match } : { ok: false, error: "Could not open that repair here. Choose it below when you save." };
  }
  return { ok: true, data: result.data };
}

export async function searchCustomers(conn: Conn, q: string): Promise<Result<CustomerPick[]>> {
  if (conn.mock) {
    return { ok: true, data: q.trim() ? [{ id: "c_1", name: "Maria Lopez", phone: "(587) 555-0142", email: "maria@example.com" }] : [] };
  }
  return call(conn, `/api/desktop/customers?${new URLSearchParams({ q })}`);
}

export async function createTicket(conn: Conn, input: NewTicketInput): Promise<Result<TicketPick>> {
  if (conn.mock) {
    const name = input.customer ? `${input.customer.firstName} ${input.customer.lastName}`.trim() : "Maria Lopez";
    return { ok: true, data: { id: "t_new", number: 1043, subject: input.subject, status: "New", customerName: name, device: [input.device?.make, input.device?.model].filter(Boolean).join(" ") || null, updatedAt: new Date().toISOString() } };
  }
  return call(conn, "/api/desktop/tickets", { body: input });
}

export async function upload(conn: Conn, input: UploadInput, mockSummary: DiagnosticSummary): Promise<UploadResult> {
  if (conn.mock) {
    return { ok: true, id: "dx_mock", reportUrl: `${conn.serverUrl}/print/diagnostics/dx_mock`, ticketUrl: input.ticketId ? `${conn.serverUrl}/tickets/${input.ticketId}` : null, summary: mockSummary };
  }
  const result = await call<{ id: string; reportPath: string; ticketPath: string | null; summary: DiagnosticSummary }>(conn, "/api/desktop/diagnostics", {
    body: { ...input, appVersion: conn.appVersion },
  });
  if (!result.ok) return result;
  return {
    ok: true,
    id: result.data.id,
    reportUrl: `${conn.serverUrl}${result.data.reportPath}`,
    ticketUrl: result.data.ticketPath ? `${conn.serverUrl}${result.data.ticketPath}` : null,
    summary: result.data.summary,
  };
}
