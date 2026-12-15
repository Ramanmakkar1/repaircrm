import type { DiagnosticFact } from "../../../lib/diagnostics/evaluate";
import type {
  DeviceReadings,
  DiagnosticCheck,
  DiagnosticPlatform,
  DiagnosticSummary,
  StaffCheck,
} from "../../../lib/diagnostics/types";

/**
 * The contract between the renderer (UI) and the main process. The renderer
 * never touches Node, the network or the USB tools; it asks the main process
 * through `window.rh` (src/preload/preload.ts), and everything it gets back is
 * plain data.
 */

export type SignedIn = {
  user: { name: string; role: string };
  shop: { name: string };
  device: { id: string; name: string };
};

export type AppInfo = {
  version: string;
  serverUrl: string;
  mock: { devices: boolean; server: boolean };
  signedIn: SignedIn | null;
  /** Which USB tools were found, for the setup hints. */
  tools: { adb: boolean; libimobiledevice: boolean };
};

/**
 * One phone on USB, and what is stopping a diagnosis if anything:
 *   ready        - go ahead
 *   needs_trust  - iPhone: unlock it and tap Trust (and enter the passcode)
 *   unauthorized - Android: tap "Allow USB debugging" on the phone
 *   offline      - connected but not answering; replug it
 */
export type ConnectedPhone = {
  platform: DiagnosticPlatform;
  id: string;
  name: string;
  state: "ready" | "needs_trust" | "unauthorized" | "offline";
  message: string | null;
};

export type ScanResult = {
  phones: ConnectedPhone[];
  /** Tool problems worth showing ("adb was not found"). */
  problems: string[];
};

export type DiagnoseResult =
  | {
      ok: true;
      readings: DeviceReadings;
      checks: DiagnosticCheck[];
      facts: DiagnosticFact[];
      summary: DiagnosticSummary;
    }
  | { ok: false; error: string };

export type TicketPick = {
  id: string;
  number: number;
  subject: string;
  status: string;
  customerName: string;
  device: string | null;
  updatedAt: string;
};

export type CustomerPick = { id: string; name: string; phone: string | null; email: string | null };

export type NewTicketInput = {
  customerId?: string | null;
  customer?: { firstName: string; lastName: string; phone?: string | null; email?: string | null } | null;
  subject: string;
  device?: { make?: string | null; model?: string | null; serial?: string | null } | null;
};

export type UploadInput = {
  ticketId: string | null;
  customerId: string | null;
  readings: DeviceReadings;
  staffChecks: StaffCheck[];
  notes: string | null;
};

export type UploadResult =
  | { ok: true; id: string; reportUrl: string; ticketUrl: string | null; summary: DiagnosticSummary }
  | { ok: false; error: string };

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

/**
 * What the diagnostics window was opened for. From a repair page in the app
 * (toolbar, menu, Ctrl+Shift+D, or the web app's bridge) it carries that
 * repair, so the report is saved to it without searching.
 */
export type DiagnosticsContext = { ticket: TicketPick | null; ticketError: string | null };

export interface RhBridge {
  info(): Promise<AppInfo>;
  pair(serverUrl: string, code: string): Promise<Result<SignedIn>>;
  signOut(): Promise<void>;
  openPairPage(serverUrl: string): Promise<void>;
  /** Shows the app window, at `path` when given (a same-site path). */
  openWebApp(path?: string): Promise<void>;
  /** Pairs this PC using the person signed in to the app window (no code to type). */
  connectWithSignIn(): Promise<Result<SignedIn>>;
  context(): Promise<DiagnosticsContext>;
  onContext(listener: (context: DiagnosticsContext) => void): () => void;
  openExternal(url: string): Promise<void>;
  scan(): Promise<ScanResult>;
  diagnose(platform: DiagnosticPlatform, id: string): Promise<DiagnoseResult>;
  searchTickets(q: string): Promise<Result<TicketPick[]>>;
  searchCustomers(q: string): Promise<Result<CustomerPick[]>>;
  createTicket(input: NewTicketInput): Promise<Result<TicketPick>>;
  upload(input: UploadInput): Promise<UploadResult>;
}

export const CHANNELS = {
  info: "rh:info",
  pair: "rh:pair",
  signOut: "rh:sign-out",
  openPairPage: "rh:open-pair-page",
  openWebApp: "rh:open-web-app",
  openExternal: "rh:open-external",
  scan: "rh:scan",
  diagnose: "rh:diagnose",
  searchTickets: "rh:search-tickets",
  searchCustomers: "rh:search-customers",
  createTicket: "rh:create-ticket",
  upload: "rh:upload",
  connectWithSignIn: "rh:connect-with-sign-in",
  context: "rh:context",
  contextChanged: "rh:context-changed",
} as const;
