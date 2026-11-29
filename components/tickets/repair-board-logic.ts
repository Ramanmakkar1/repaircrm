/**
 * What the Repairs board decides, in plain code so it can be tested without
 * rendering anything.
 *
 * Pure: no `db`, no `next/*`. Imported by the page (to load and order the
 * cards) and by the board (a client component, to regroup a card the moment
 * Start or Resume is pressed).
 *
 * FOUR FIXED COLUMNS. A shop can invent statuses, but the board does not grow a
 * column for each: every status lands in one of the four stages a repair goes
 * through (the same tone families the status pills use, `normalizeStatus`).
 *
 *   Checked in ....... New, and any status the app does not recognise
 *   In progress ...... In Progress (Working, Active...)
 *   Waiting .......... Waiting for Parts, Waiting on Customer, On hold...
 *   Ready for pickup . Ready for Pickup
 *
 * Finished work (Resolved, and a shop's own Closed / Picked up / Done) is never
 * on the board: it is in the list, under All or Resolved.
 */

import { normalizeStatus } from "@/components/ui/badge";
import { compareUrgency, type UrgencyRow } from "./ticket-sort";
import { inProgressTarget, jobActions } from "./job-screen-logic";

export const BOARD_COLUMNS = [
  { id: "checked-in", label: "Checked in" },
  { id: "in-progress", label: "In progress" },
  { id: "waiting", label: "Waiting" },
  { id: "ready", label: "Ready for pickup" },
] as const;

export type BoardColumnId = (typeof BOARD_COLUMNS)[number]["id"];

/** How many open repairs the board loads; a shop with more sees the newest this many, and is told so. */
export const BOARD_CAP = 300;

/** The column a status sits in, or null for finished work (never on the board). */
export function boardColumnOf(status: string): BoardColumnId | null {
  switch (normalizeStatus(status)) {
    case "in-progress":
      return "in-progress";
    case "waiting":
      return "waiting";
    case "ready":
      return "ready";
    case "resolved":
      return null;
    // "new", and every status the app does not know (a shop's own "Diagnosing",
    // or one that only happens to share a word with "overdue"): it has been
    // checked in, and nobody has said more about it than that.
    default:
      return "checked-in";
  }
}

/**
 * The small line under the problem, when the column's name does not already
 * say where the repair is: which kind of waiting it is, or the shop's own
 * status word for one that landed in a column by family.
 */
export function boardStatusNote(status: string): string | null {
  const column = boardColumnOf(status);
  const name = status.trim().toLowerCase();
  if (column === "waiting") {
    if (/\bparts?\b/.test(name)) return "Waiting for parts";
    if (/\bcustomer\b/.test(name)) return "Waiting on customer";
    return status.trim();
  }
  if (column === "checked-in" && name === "new") return null;
  if (column === "in-progress" && name === "in progress") return null;
  if (column === "ready" && name === "ready for pickup") return null;
  return status.trim() || null;
}

export type BoardStep = { kind: "start" | "resume"; label: "Start" | "Resume"; target: string };

/**
 * The one button a card carries, straight from the repair screen's own table
 * (`jobActions`): New gets Start, a waiting repair gets Resume, both moving it
 * to the shop's In Progress. Every other card just opens its panel, where the
 * real next step is (Mark ready needs its message sheet; the money steps need
 * the counter). Nothing when the pipeline has no step to move to.
 */
export function boardNextStep(status: string, statuses: readonly string[]): BoardStep | null {
  const { primary } = jobActions({ status, pickedUp: false, unbilled: false, invoice: null, seesMoney: false });
  if (primary !== "start" && primary !== "resume") return null;
  const target = inProgressTarget(statuses, status);
  if (!target || target.trim().toLowerCase() === status.trim().toLowerCase()) return null;
  return primary === "start" ? { kind: "start", label: "Start", target } : { kind: "resume", label: "Resume", target };
}

export type BoardColumn<T> = { id: BoardColumnId; label: string; cards: T[] };

/** The four columns in their fixed order, each card in the column its status belongs to, finished work dropped. */
export function groupBoard<T extends { status: string }>(cards: readonly T[]): BoardColumn<T>[] {
  const columns = BOARD_COLUMNS.map((column) => ({ id: column.id, label: column.label, cards: [] as T[] }));
  const byId = new Map(columns.map((column) => [column.id, column]));
  for (const card of cards) {
    const id = boardColumnOf(card.status);
    if (id) byId.get(id)?.cards.push(card);
  }
  return columns;
}

/**
 * The order inside every column: the list's own `?sort=` (most urgent first by
 * default, so the late repair is at the top of its column), never a second
 * sort of the board's own.
 */
export function sortBoardCards<T extends UrgencyRow>(rows: readonly T[], sort: string): T[] {
  const copy = [...rows];
  if (sort === "created") return copy.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  if (sort === "due") {
    return copy.sort((a, b) => {
      const dueA = a.dueDate?.getTime() ?? null;
      const dueB = b.dueDate?.getTime() ?? null;
      if (dueA !== null && dueB !== null && dueA !== dueB) return dueA - dueB;
      if (dueA === null && dueB !== null) return 1;
      if (dueA !== null && dueB === null) return -1;
      return b.createdAt.getTime() - a.createdAt.getTime();
    });
  }
  return copy.sort(compareUrgency);
}

/** "11 open · 2 ready · 1 late": the one plain line under the title. Late only when something is. */
export function boardSummary(counts: { open: number; ready: number; late: number }): string {
  const parts = [`${counts.open} open`, `${counts.ready} ready`];
  if (counts.late > 0) parts.push(`${counts.late} late`);
  return parts.join(" · ");
}
