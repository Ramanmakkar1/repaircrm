/**
 * What the Today home draws, cut from the shop overview (lib/dashboard/overview).
 *
 * Pure and dependency-light (no `db`, no `next/*`), so the page can build it
 * on the server and hand the client component only the few fields it draws,
 * and the tests can build it from a plain object.
 *
 * EVERY NUMBER ONCE. Each figure on Home appears in exactly one place and is a
 * link to the list behind it: open repairs (and, for money roles, how many are
 * late) in the line under the greeting; ready, in progress, due today and owed
 * (or late, for a technician) in the numbers strip; low stock in the Today
 * column. Nothing here repeats one of those.
 *
 * ROLE RULE: a technician never gets a money figure. The overview already
 * leaves `owed` null for them; this file checks `showMoney` as well, so a money
 * figure cannot reach a technician's Home even if that ever changed.
 */

import { formatCents } from "@/lib/money";
import type { NeedsYouRow } from "@/lib/dashboard/logic";
import type { AppointmentRow, ShopOverview } from "@/lib/dashboard/overview";
import type { EnabledModules, PrimaryActionDef, ShopTypePreset } from "@/lib/shop-profile-ui";
import { READY_FOR_PICKUP_STATUS } from "@/components/tickets/ticket-meta";
import type { StatusTone } from "@/components/ui/badge";

const IN_PROGRESS_STATUS = "In Progress";

export const READY_HREF = `/tickets?status=${encodeURIComponent(READY_FOR_PICKUP_STATUS)}`;
export const IN_PROGRESS_HREF = `/tickets?status=${encodeURIComponent(IN_PROGRESS_STATUS)}`;
export const DUE_TODAY_HREF = "/tickets?due=today";
export const LATE_HREF = "/tickets?due=overdue";
export const OWED_HREF = "/invoices?status=unpaid";
export const LOW_STOCK_HREF = "/inventory?filter=low";
export const BOOK_HREF = "/appointments?new=1";

/** One figure in the numbers strip. */
export type TodayNumber = { key: "ready" | "inProgress" | "dueToday" | "owed" | "late"; label: string; value: string; href: string };

/** A piece of the line under the greeting: words, and a link when the words carry a number. */
export type LinePart = { text: string; href?: string };

export type TodayHomeData = {
  role: string;
  greeting: string;
  firstName: string;
  dateLabel: string;
  benchLine: LinePart[];
  numbers: TodayNumber[];
  /** The one thing to do first, or null when nothing needs anyone. */
  upNext: NeedsYouRow | null;
  /** Everything after the first, in the order to do them. */
  attention: NeedsYouRow[];
  /** Today's visits only (the overview reads the next few, on any day). */
  appointments: AppointmentRow[];
  lowStock: number;
};

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/**
 * "12 open repairs. 2 are late." — the overview's bench sentence, in pieces so
 * each number is a link. A technician's Home shows "Late" in the strip, so
 * their line stops after the open count (`withLate: false`).
 */
export function benchLine(open: number, late: number, withLate: boolean): LinePart[] {
  if (open <= 0) return [{ text: "Nothing is on the bench." }];
  const head: LinePart[] = [{ text: plural(open, "open repair"), href: "/tickets" }, { text: "." }];
  if (!withLate) return head;
  if (late <= 0) return [...head, { text: " None are late." }];
  const lateWords = late >= open ? (open === 1 ? "It is late" : "All are late") : late === 1 ? "1 is late" : `${late} are late`;
  return [...head, { text: " " }, { text: lateWords, href: LATE_HREF }, { text: "." }];
}

/** The repairs on one status, read from the overview's pipeline tiles. */
function tileCount(overview: ShopOverview, status: string): number {
  return overview.bench.tiles.find((tile) => tile.status === status)?.count ?? 0;
}

export function buildTodayHome(overview: ShopOverview, role: string): TodayHomeData {
  const owed = overview.showMoney && role !== "TECH" ? overview.owed : null;
  const numbers: TodayNumber[] = [
    { key: "ready", label: "Ready for pickup", value: String(tileCount(overview, READY_FOR_PICKUP_STATUS)), href: READY_HREF },
    { key: "inProgress", label: "In progress", value: String(tileCount(overview, IN_PROGRESS_STATUS)), href: IN_PROGRESS_HREF },
    { key: "dueToday", label: "Due today", value: String(overview.bench.dueToday), href: DUE_TODAY_HREF },
    owed
      ? { key: "owed", label: "Owed to you", value: `${formatCents(owed.totalCents)}${owed.truncated ? "+" : ""}`, href: OWED_HREF }
      : { key: "late", label: "Late", value: String(overview.bench.late), href: LATE_HREF },
  ];
  const [upNext = null, ...attention] = overview.needsYou.rows;
  return {
    role,
    greeting: overview.greeting,
    firstName: overview.firstName,
    dateLabel: overview.dateLabel,
    // Late is already in the strip when owed is not: say it once.
    benchLine: benchLine(overview.bench.open, overview.bench.late, Boolean(owed)),
    numbers,
    upNext,
    attention,
    appointments: overview.appointments.filter((appointment) => appointment.day === "Today"),
    lowStock: overview.stockWatch.total,
  };
}

/** The colour of a row's one status word: the app's shared tones (components/ui/badge.tsx). */
export const ROW_TONE: Record<NeedsYouRow["kind"], StatusTone> = {
  "overdue-repair": "danger",
  "invoice-late": "danger",
  "ready-unpaid": "waiting",
  "ready-waiting": "ready",
  reply: "info",
  "low-stock": "active",
};

const DEFAULT_PRIMARY: PrimaryActionDef = {
  label: "New repair",
  shortSubtitle: "Check in",
  subtitle: "Check in a device",
  href: "/tickets/new",
  icon: "wrench",
};

export function primaryActionFor(preset: ShopTypePreset | null | undefined): PrimaryActionDef {
  return preset?.primaryAction ?? DEFAULT_PRIMARY;
}

/**
 * The shop type's second button, unless the role may not see money or the shop
 * switched that module off; then its fallback, unless that is money too.
 */
export function secondaryActionFor(
  preset: ShopTypePreset | null | undefined,
  canSeeMoney: boolean,
  enabledModules: Partial<EnabledModules> | null | undefined,
): PrimaryActionDef | null {
  if (!preset) return null;
  const allowed = (action: PrimaryActionDef) =>
    !(action.money && !canSeeMoney) && !(action.requiresModule && enabledModules && enabledModules[action.requiresModule] === false);
  if (allowed(preset.secondaryAction)) return preset.secondaryAction;
  return allowed(preset.fallbackSecondaryAction) ? preset.fallbackSecondaryAction : null;
}
