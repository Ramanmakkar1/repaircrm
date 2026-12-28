/**
 * What the Easy-mode repair screen decides, in plain code so it can be tested
 * without rendering anything.
 *
 * Pure: no `db`, no `next/*`. Imported by the repair page (a Server Component)
 * and by the client pieces of the screen (status row, primary button).
 */

import {
  asPriority,
  isReadyForPickup,
  isResolved,
  PRIORITY_META,
  RESOLVED_STATUS,
} from "./ticket-meta";
import { IN_PROGRESS_STATUS, WAITING_FOR_PARTS_STATUS, isTerminalPartStatus } from "./part-meta";
import { pickIntakePhotoId } from "./repair-card-facts";
import type { PickupMoneyKind } from "./pickup-card-facts";
import { formatCents } from "@/lib/money";

// ---------------------------------------------------------------------------
// The tabs: one section at a time, in the URL
// ---------------------------------------------------------------------------

/**
 * One word each, so all five fit the left column of a counter tablet (1024px)
 * even when four of them carry a count; "Photos & files" and "Customer &
 * device" pushed Money off the edge. Each section still opens under its full
 * heading.
 */
export const JOB_TABS = [
  { id: "work", label: "Work" },
  { id: "updates", label: "Updates" },
  { id: "photos", label: "Photos" },
  { id: "customer", label: "Customer" },
  { id: "money", label: "Money" },
] as const;

export type JobTab = (typeof JOB_TABS)[number]["id"];

export const DEFAULT_JOB_TAB: JobTab = "work";

/** The `?tab=` value, or Work for anything missing or unknown (a stale link must still open). */
export function parseJobTab(value: string | string[] | undefined): JobTab {
  const raw = (Array.isArray(value) ? value[0] : value)?.trim().toLowerCase();
  return JOB_TABS.find((tab) => tab.id === raw)?.id ?? DEFAULT_JOB_TAB;
}

/** What the "Add note" and "Message customer" tiles open the composer as. */
export type ComposeMode = "note" | "message";

export function parseCompose(value: string | string[] | undefined): ComposeMode | null {
  const raw = (Array.isArray(value) ? value[0] : value)?.trim().toLowerCase();
  return raw === "note" || raw === "message" ? raw : null;
}

/** The link for a tab. Work is the default, so it keeps the plain repair URL. */
export function jobTabHref(ticketId: string, tab: JobTab, compose?: ComposeMode): string {
  const query = new URLSearchParams();
  if (tab !== DEFAULT_JOB_TAB) query.set("tab", tab);
  if (compose) query.set("compose", compose);
  const text = query.toString();
  return `/tickets/${ticketId}${text ? `?${text}` : ""}`;
}

export type JobTabCounts = {
  /** Part orders still being chased. */
  openParts: number;
  comments: number;
  attachments: number;
  charges: number;
};

/** A count only where it means something: zero parts, zero files and zero lines say nothing. */
export function jobTabCount(tab: JobTab, counts: JobTabCounts): number | undefined {
  const value =
    tab === "work" ? counts.openParts
    : tab === "updates" ? counts.comments
    : tab === "photos" ? counts.attachments
    : tab === "money" ? counts.charges
    : 0;
  return value > 0 ? value : undefined;
}

/** How many part orders are still outstanding. */
export function openPartCount(parts: readonly { status: string }[]): number {
  return parts.filter((part) => !isTerminalPartStatus(part.status)).length;
}

// ---------------------------------------------------------------------------
// The status row
// ---------------------------------------------------------------------------

/** `skipped`: a step before the current one that this repair never actually went through. */
export type StepState = "done" | "skipped" | "current" | "todo";
export type JobStep = { status: string; state: StepState };

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const key = (status: string) => status.trim().toLowerCase();

/**
 * One pill per state of the shop's pipeline: the current one is filled, the
 * ones after it are still to come, and the ones before it are either done
 * (ticked) or skipped.
 *
 * `visited` is the repair's real history: every status it has been moved to
 * (the `updateType` of its status-change updates). With it, an earlier step the
 * repair jumped straight past (New to Ready for Pickup, never Waiting for Parts)
 * says "Skipped" instead of being ticked as done. The first step counts as
 * visited, because every repair is booked in there and the booking does not
 * record a status. Without a history every earlier step reads as done.
 *
 * A status the shop has since renamed away (a repair written under an old name)
 * is added at the end as the current step, so the row never claims the repair is
 * at a step it is not at.
 */
export function jobSteps(statuses: readonly string[], current: string, visited?: readonly string[]): JobStep[] {
  const list = [...statuses];
  let index = list.findIndex((status) => same(status, current));
  if (index < 0) {
    list.push(current);
    index = list.length - 1;
  }
  const been = visited ? new Set(visited.map(key)) : null;
  return list.map((status, i) => ({
    status,
    state:
      i === index ? "current"
      : i > index ? "todo"
      : !been || i === 0 || been.has(key(status)) ? "done"
      : "skipped",
  }));
}

/** A state that is not work on the bench: waiting on someone, ready to collect, or finished. */
function isWorkingStatus(status: string): boolean {
  const name = key(status);
  if (/\bwait|\bhold\b|\bpaused?\b/.test(name)) return false;
  if (isReadyForPickup(status) || same(status, RESOLVED_STATUS)) return false;
  return !/\b(closed|completed?|cancell?ed|picked up|collected|done)\b/.test(name);
}

/**
 * The state a "start", "resume" or "reopen" press moves a repair to: the shop's
 * In Progress; for a pipeline without one, the first working step (not the
 * booking-in step, not a waiting state, not ready or finished); and only when
 * there is no such step at all, the next step. Resuming from "Waiting for
 * Parts" in New / Diagnosing / Waiting for Parts / Ready / Resolved goes back to
 * Diagnosing, never on to Ready.
 */
export function inProgressTarget(statuses: readonly string[], current: string): string | null {
  const found = statuses.find((status) => same(status, IN_PROGRESS_STATUS));
  if (found) return found;
  const working = statuses.slice(1).find(isWorkingStatus);
  if (working) return working;
  const index = statuses.findIndex((status) => same(status, current));
  return statuses[index + 1] ?? null;
}

// ---------------------------------------------------------------------------
// The one big button
// ---------------------------------------------------------------------------

/**
 * Every button the big action area can show.
 *
 *   start            New -> In Progress (a plain status move, no message)
 *   ready            mark Ready for Pickup (and tell the customer, when they can be told)
 *   resume           a Waiting state -> In Progress
 *   payment          money is owed: open the invoice to take it ("Take payment $X")
 *   invoice          charges or time are not on an invoice yet: make the invoice
 *   charge           nothing is billed at all: add a charge first
 *   handover         paid (or nothing to pay): mark picked up and close
 *   handover-anyway  the same hand-over while money is NOT sorted out; never the big button, and its dialog warns
 *   view-invoice     open the invoice
 *   reopen           move a Resolved repair back to work
 */
export type JobActionKind =
  | "start"
  | "ready"
  | "resume"
  | "payment"
  | "invoice"
  | "till"
  | "charge"
  | "handover"
  | "handover-anyway"
  | "view-invoice"
  | "reopen";

export type JobActionPair = { primary: JobActionKind | null; secondary: JobActionKind | null };

export type JobInvoice = { id: string; number: number; status: string };

/** The invoice a repair is being collected against: the newest one that is not void. */
export function pickJobInvoice<T extends { status: string }>(invoices: readonly T[]): T | null {
  return invoices.find((invoice) => invoice.status !== "VOID") ?? null;
}

/**
 * Offer "Put the $X quote on the bill" only while it can still become the
 * bill: a quote, no charges yet, and no live invoice. Once an invoice exists
 * (an approved estimate converted, say) the offer would start a second bill.
 */
export function offerQuoteToBill(input: { quotedCents: number | null; charges: number; invoices: readonly { status: string }[] }): boolean {
  return input.quotedCents !== null && input.quotedCents > 0 && input.charges === 0 && pickJobInvoice(input.invoices) === null;
}

/**
 * Where every "Take payment" goes: the repair's invoice with the payment window
 * already open, so taking the money is one step, not a second "Take payment"
 * button on the invoice (QA hand-off 4).
 */
export function takePaymentHref(invoiceId: string): string {
  return `/invoices/${invoiceId}?from=repair&pay=1`;
}

/** An invoice that still has money to collect. */
export function invoiceOwes(invoice: { status: string } | null): boolean {
  return invoice !== null && ["DRAFT", "SENT", "PARTIAL"].includes(invoice.status);
}

/** Where the repair stands on money: `pickupMoney()` from the pickup counter, so both screens say the same. */
export type JobMoney = { kind: PickupMoneyKind; dueCents: number };

export type JobActionInput = {
  status: string;
  /** `pickedUpAt` is stamped: the device has gone home. */
  pickedUp: boolean;
  /** Charges or billable time are still waiting to go on an invoice. */
  unbilled: boolean;
  /**
   * All that is left to bill is logged time. The till bills charges, not time, so it would open with an
   * empty bill: the repair goes to Make invoice instead, which bills the time.
   */
  timeOnly?: boolean;
  invoice: { status: string } | null;
  /**
   * The repair's balance, from `pickupMoney()`. Without it the invoice's status
   * stands in (owing, settled or none) and no amount is shown.
   */
  money?: JobMoney | null;
  /** False for a technician: no money button is ever offered (lib/money-access.ts). Default true. */
  seesMoney?: boolean;
  /** A warranty repair with nothing billed is handed over, not charged. */
  warranty?: boolean;
  /** False when the shop's counter POS module is switched off: use "Make invoice" instead of the till. Default true. */
  counterPos?: boolean;
};

/** The money the input describes, falling back to the invoice's status when no balance was loaded. */
export function jobMoney(input: Pick<JobActionInput, "money" | "invoice">): JobMoney {
  if (input.money) return input.money;
  const { invoice } = input;
  return { kind: invoiceOwes(invoice) ? "due" : invoice ? "paid" : "none", dueCents: 0 };
}

/**
 * The big button for each state, and at most one quieter button beside it.
 * ONE function for both the Easy and the Full repair screen, so the two can
 * never disagree about what to do next.
 *
 * At the pickup shelf the button follows the money, the same way the pickup
 * counter's cards do: take what is owed, bill what is not billed, add a charge
 * when nothing is, and only then hand the device over. Handing over before the
 * money is sorted is still possible, but only as the quiet "Hand over anyway",
 * whose dialog says what is still owed.
 */
export function jobActions(input: JobActionInput): JobActionPair {
  const { status, pickedUp, unbilled, invoice } = input;
  const seesMoney = input.seesMoney !== false;
  const money = jobMoney(input);

  // The device is gone: what is left is the money.
  if (pickedUp) {
    if (!seesMoney) return { primary: null, secondary: null };
    return { primary: unbilled ? "invoice" : invoice ? "view-invoice" : null, secondary: null };
  }

  if (isResolved(status)) {
    const view: JobActionKind | null = !seesMoney ? null : unbilled ? "invoice" : invoice ? "view-invoice" : null;
    return view ? { primary: view, secondary: "reopen" } : { primary: "reopen", secondary: null };
  }

  if (isReadyForPickup(status)) {
    // A technician cannot see whether it is paid, so the counter decides when it goes home.
    if (!seesMoney) return { primary: null, secondary: null };
    if (money.kind === "due") return { primary: "payment", secondary: "handover-anyway" };
    // Collected at the counter: the till bills it, takes the money and hands it over in one place.
    // Shops whose counter POS module is off keep the "Make invoice" path instead.
    if (unbilled || money.kind === "unbilled") {
      return { primary: input.counterPos === false || input.timeOnly ? "invoice" : "till", secondary: "handover-anyway" };
    }
    if (money.kind === "paid") return { primary: "handover", secondary: invoice ? "view-invoice" : null };
    // Nothing billed at all.
    if (input.warranty) return { primary: "handover", secondary: "charge" };
    return { primary: "charge", secondary: "handover-anyway" };
  }

  if (same(status, "New")) return { primary: "start", secondary: null };
  if (same(status, WAITING_ON_CUSTOMER_STATUS) || same(status, WAITING_FOR_PARTS_STATUS)) {
    return { primary: "resume", secondary: null };
  }
  // In Progress, and any state a shop invented: the next real step is finishing.
  return { primary: "ready", secondary: null };
}

/**
 * Where the repair screen links to its invoice: ONE place, never two (QA round 3).
 *
 * Three things on the Easy screen could each open the same invoice: the big
 * button ("View invoice #1010", or "Take payment", which opens it with the
 * payment window up), the bill line ("On the bill: invoice #1010") and the
 * "Invoice #1010" quick-action tile. Showing two or three of them made it
 * look like there were two invoices. The first that applies wins:
 *
 *   "action"  the big button (or the quieter one beside it) opens the invoice;
 *             the bill line still says what is on the bill, but is not a link
 *   "bill"    the bill line names the invoice (the repair has no charges of
 *             its own and is billed on one, a quote made into one, say)
 *   "tile"    nothing else opens it: the quick-action tile does
 *   null      there is no invoice, or the person does not see money
 */
export type InvoiceDoorway = "action" | "bill" | "tile" | null;

export function invoiceDoorway(input: {
  pair: JobActionPair;
  hasInvoice: boolean;
  /** The bill line would say "On the bill: invoice #N" (no charges of its own). */
  billNamesInvoice: boolean;
  seesMoney?: boolean;
}): InvoiceDoorway {
  if (!input.hasInvoice || input.seesMoney === false) return null;
  const opens = (kind: JobActionKind | null) => kind === "view-invoice" || kind === "payment";
  if (opens(input.pair.primary) || opens(input.pair.secondary)) return "action";
  if (input.billNamesInvoice) return "bill";
  return "tile";
}

export type JobActionCopy = {
  label: string;
  /** One quiet line under the button, saying what pressing it does. */
  hint?: string;
};

/** Plain words for each button. */
export function jobActionCopy(
  kind: JobActionKind,
  context: {
    customerName?: string;
    invoiceNumber?: number | null;
    inProgress?: string;
    /** What is owed, for "Take payment $120.00". */
    dueCents?: number;
    /** How the customer hears it is ready; without it the hint names text or email. */
    reach?: ReadyReach;
  } = {},
): JobActionCopy {
  const who = context.customerName?.trim() || "the customer";
  switch (kind) {
    case "start":
      return { label: "Start repair", hint: `Moves this repair to ${context.inProgress ?? IN_PROGRESS_STATUS}.` };
    case "ready":
      return { label: "Mark ready for pickup", hint: readyHint(who, context.reach) };
    case "resume":
      return { label: "Resume repair", hint: `Moves this repair back to ${context.inProgress ?? IN_PROGRESS_STATUS}.` };
    case "payment":
      return {
        label: context.dueCents && context.dueCents > 0 ? `Take payment ${formatCents(context.dueCents)}` : "Take payment",
        hint: context.invoiceNumber ? `Opens the payment window for invoice #${context.invoiceNumber}.` : "Opens the payment window.",
      };
    case "invoice":
      return { label: "Make invoice", hint: "Then take payment on the invoice." };
    case "till":
      return { label: "Take payment at the till", hint: "Opens the POS with this repair on the bill, deposit already off." };
    case "charge":
      return { label: "Add a charge", hint: "Nothing is billed on this repair yet." };
    case "handover":
      return { label: "Hand over to customer", hint: "Marks it picked up and closes the repair." };
    case "handover-anyway":
      return { label: "Hand over anyway", hint: "The money is not sorted out yet." };
    case "view-invoice":
      return { label: context.invoiceNumber ? `View invoice #${context.invoiceNumber}` : "View invoice" };
    case "reopen":
      return { label: "Reopen repair", hint: "Moves it back to work." };
  }
}

function readyHint(who: string, reach: ReadyReach | undefined): string {
  if (!reach) return `Tells ${who} by text or email.`;
  if (reach.kind === "message") return `Tells ${who} by ${reach.channel === "text" ? "text" : "email"}.`;
  return reach.phone ? `${capitalise(READY_CALL_REASON[reach.reason])}. Call them on ${unbreakable(reach.phone)}.` : `${capitalise(READY_CALL_REASON[reach.reason])}.`;
}

/** A phone number never splits across lines: non-breaking spaces and hyphens. */
const unbreakable = (phone: string) => phone.replace(/ /g, " ").replace(/-/g, "‑");

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// ---------------------------------------------------------------------------
// Telling the customer it is ready
// ---------------------------------------------------------------------------

export const WAITING_ON_CUSTOMER_STATUS = "Waiting on Customer";

/**
 * Moving a repair to Waiting on Customer needs a message the customer can read:
 * their portal says "We need your answer", and an answer to nothing is a phone
 * call to the shop asking what the question was.
 */
export function needsCustomerMessage(target: string, current: string): boolean {
  return same(target, WAITING_ON_CUSTOMER_STATUS) && !same(target, current);
}

/**
 * Whether moving a repair this way should hand it to the person doing it:
 * Start (or Resume) on a repair nobody has, pressed by someone who does the
 * bench work. Front desk often presses Start FOR a technician, so it never
 * claims; a repair that already has someone is never taken from them; and a
 * note on a repair that is already In Progress (in any letter case) is not a
 * start. The write itself is guarded too (`assignedToId: null`), so two people
 * starting at once can't both win.
 */
export function claimsOnStart(input: {
  from: string;
  to: string;
  assignedToId: string | null;
  role: string;
}): boolean {
  return (
    !input.assignedToId &&
    (input.role === "TECH" || input.role === "OWNER") &&
    same(input.to, IN_PROGRESS_STATUS) &&
    !same(input.from, IN_PROGRESS_STATUS)
  );
}

/**
 * How the "it is ready" notice would reach the customer, decided BEFORE anyone
 * presses the button: the same rule `notifyReadyForPickupAction` sends by (a
 * text to a mobile when they asked for texts, otherwise email), with the
 * customer's consent and the shop's messaging switched on.
 *
 * "call": nothing would reach them, and why. The Ready dialog then offers
 * "Mark ready · Call" instead of promising a message that never goes out.
 */
export type ReadyReach =
  | { kind: "message"; channel: "text" | "email"; to: string }
  | { kind: "call"; reason: "opted-out" | "no-address" | "messaging-off"; phone: string | null };

export const READY_CALL_REASON: Record<Extract<ReadyReach, { kind: "call" }>["reason"], string> = {
  "opted-out": "they said no to messages",
  "no-address": "there is no mobile or email on file",
  // Read after "No message will be sent:" in the Ready dialog, so it doesn't repeat that.
  "messaging-off": "texts and emails are not switched on yet",
};

export function readyReach(
  customer: { smsOptIn: boolean; emailOptIn: boolean; mobile: string | null; email: string | null; phone: string | null },
  /** Whether the shop's text and email drivers really send (not the "log" driver). */
  sending: { sms: boolean; email: boolean },
): ReadyReach {
  const mobile = customer.mobile?.trim() || null;
  const email = customer.email?.trim() || null;
  const phone = mobile ?? (customer.phone?.trim() || null);

  if (customer.smsOptIn && mobile) {
    if (sending.sms) return { kind: "message", channel: "text", to: mobile };
    // The action falls back to email when a text does not go.
    if (email && customer.emailOptIn && sending.email) return { kind: "message", channel: "email", to: email };
    return { kind: "call", reason: "messaging-off", phone };
  }
  if (email && customer.emailOptIn) {
    return sending.email ? { kind: "message", channel: "email", to: email } : { kind: "call", reason: "messaging-off", phone };
  }
  // They have a way to be reached and did not agree to it, or there is none.
  return { kind: "call", reason: email || mobile ? "opted-out" : "no-address", phone };
}

// ---------------------------------------------------------------------------
// The header
// ---------------------------------------------------------------------------

/** "tel:" and "sms:" links and the number as written, or null when there is nothing to dial. */
export function phoneLinks(phone: string | null | undefined): { display: string; tel: string; sms: string } | null {
  const display = phone?.trim();
  if (!display) return null;
  const digits = display.replace(/[^\d+]/g, "");
  if (!digits) return null;
  return { display, tel: `tel:${digits}`, sms: `sms:${digits}` };
}

/** "Low priority", "Urgent priority": the word, never only a dot. */
export function priorityWords(priority: string | null | undefined): string {
  return `${PRIORITY_META[asPriority(priority)].label} priority`;
}

/**
 * The intake photo of the device: an image the shop took at check-in. The list
 * arrives newest first (the Photos tab wants it that way); the picker wants the
 * oldest first, and only images.
 */
export function intakePhotoId(
  attachments: readonly { id: string; fileName: string; mimeType: string }[],
): string | undefined {
  const images = attachments.filter((file) => file.mimeType.startsWith("image/")).reverse();
  return pickIntakePhotoId(images);
}

/** Where a status the shop calls "Ready for Pickup" or "Resolved" sits, for the shortcut blocks in the status sheet. */
export function sheetShortcut(
  target: string,
  current: string,
  pickedUp: boolean,
): "notify" | "handover" | null {
  if (same(target, current)) return null;
  if (isReadyForPickup(target)) return "notify";
  if (same(target, RESOLVED_STATUS) && isReadyForPickup(current) && !pickedUp) return "handover";
  return null;
}
