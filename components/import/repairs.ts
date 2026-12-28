import { phoneProblem } from "@/lib/customers/phone-check";
import { dayKeyIn, parseWallDateTime } from "@/lib/dashboard/zone";
import { parseZonedDateInput } from "@/lib/shop-time";
import { READY_FOR_PICKUP_STATUS, RESOLVED_STATUS, isReadyForPickup, isResolved } from "@/components/tickets/ticket-meta";
import { looksLikeEmail, normalizeHeader, type Mapping } from "./fields";

/**
 * Reading one row of another system's repair history. Pure: no database, so
 * the check step and the save step cannot read the same row two ways.
 */

/** How a date like 03/04/2024 is to be read. "" = not chosen, so such a row is refused. */
export type DateOrder = "" | "mdy" | "dmy";

export type RepairImportOptions = {
  /** Old status (see statusKey) -> one of this shop's statuses. */
  statuses: Record<string, string>;
  dateOrder: DateOrder;
};

// ---------------------------------------------------------------------------
// Passcodes: never stored, not even in the scratch copy of the file
// ---------------------------------------------------------------------------

const PASSCODE_HEADER = /passw|passc|^pwd$|^pin(code|number|no)?$|(device|phone|unlock|screen|lock)(pin|code|pattern)|patternlock|^pattern$|securitycode/;

export function isPasscodeHeader(header: string): boolean {
  return PASSCODE_HEADER.test(normalizeHeader(header));
}

/** The table without any passcode column, and the names of the ones left out. */
export function dropPasscodeColumns<T extends { headers: string[]; rows: string[][] }>(table: T): { table: T; ignored: string[] } {
  const keep = table.headers.map((header) => !isPasscodeHeader(header));
  const ignored = table.headers.filter((_, index) => !keep[index]);
  if (ignored.length === 0) return { table, ignored };
  const pick = (row: string[]) => row.filter((_, index) => keep[index]);
  return { table: { ...table, headers: pick(table.headers), rows: table.rows.map(pick) }, ignored };
}

/** "Passcode: 1234" typed into a notes or problem cell. */
function withoutPasscode(text: string): string {
  return text.replace(/\b(pass\s?(?:code|word)|pin(?:\s?code)?|unlock\s?code)\b(\s*(?:is|[:=#-])\s*)[^\s,;]+/gi, "$1$2[left out]");
}

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

export type ReadDate = { at: Date } | { error: string; ambiguous?: boolean };

const TIME = String.raw`(?:(?:T|,?\s+)(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?\s*(am|pm|a\.m\.|p\.m\.)?\s*(Z|[+-]\d{2}:?\d{2})?)?$`;
const DAY_NAME = String.raw`(?:(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?\s+)?`;
const YEAR_FIRST = new RegExp(String.raw`^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})${TIME}`, "i");
const NUMBERS = new RegExp(String.raw`^${DAY_NAME}(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})${TIME}`, "i");
const DAY_MONTH = new RegExp(String.raw`^${DAY_NAME}(\d{1,2})(?:st|nd|rd|th)?[\s-]+([a-z]{3,9})\.?,?[\s-]+(\d{4}|\d{2})${TIME}`, "i");
const MONTH_DAY = new RegExp(String.raw`^${DAY_NAME}([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})${TIME}`, "i");
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

function monthNumber(word: string): number {
  const wanted = word.toLowerCase();
  if (wanted === "sept") return 9;
  return MONTHS.findIndex((month) => month === wanted || month.slice(0, 3) === wanted) + 1;
}

const pad = (value: number) => String(value).padStart(2, "0");

/**
 * A date cell as an instant on the shop's own clock (a day with no time is the
 * start of that day there). 03/04/2024 is two different days depending on the
 * country, so without `order` it is refused rather than guessed.
 */
export function readImportDate(raw: string, zone: string, order: DateOrder, now: Date): ReadDate {
  const text = raw.trim();
  const unreadable = { error: `“${text.slice(0, 40)}” isn't a date we can read. Use a date like 2024-03-25.` };

  let year: number, month: number, day: number;
  let time: (string | undefined)[];
  let match: RegExpExecArray | null;
  if ((match = YEAR_FIRST.exec(text))) {
    [year, month, day, time] = [Number(match[1]), Number(match[2]), Number(match[3]), match.slice(4)];
  } else if ((match = NUMBERS.exec(text))) {
    const [first, second] = [Number(match[1]), Number(match[2])];
    if (!order && first <= 12 && second <= 12 && first !== second) {
      return { ambiguous: true, error: `“${text}” could be two different days. Choose whether the month or the day comes first.` };
    }
    const dayFirst = order ? order === "dmy" : first > 12;
    [month, day] = dayFirst ? [second, first] : [first, second];
    if (order && month > 12) return { error: `“${text}” doesn't fit ${dayFirst ? "day" : "month"}-first dates.` };
    year = Number(match[3]);
    time = match.slice(4);
  } else if ((match = DAY_MONTH.exec(text))) {
    [day, month, year, time] = [Number(match[1]), monthNumber(match[2]), Number(match[3]), match.slice(4)];
  } else if ((match = MONTH_DAY.exec(text))) {
    [month, day, year, time] = [monthNumber(match[1]), Number(match[2]), Number(match[3]), match.slice(4)];
  } else {
    return unreadable;
  }
  if (year < 100) year += 2000;

  const key = `${year}-${pad(month)}-${pad(day)}`;
  let at = parseZonedDateInput(key, zone);
  if (!at) return unreadable;
  if (time[0] !== undefined) {
    let hour = Number(time[0]);
    const half = time[2]?.[0].toLowerCase();
    if (half && (hour < 1 || hour > 12)) return unreadable;
    if (half) hour = (hour % 12) + (half === "p" ? 12 : 0);
    const clock = `${pad(hour)}:${time[1]}`;
    // A time that names its own offset is already an exact moment.
    const offset = time[3] && (/^z$/i.test(time[3]) ? "Z" : time[3].replace(/^(.{3}):?/, "$1:"));
    const ms = offset ? Date.parse(`${key}T${clock}:00${offset}`) : parseWallDateTime(`${key}T${clock}`, zone);
    if (ms === null || !Number.isFinite(ms)) return unreadable;
    at = new Date(ms);
  }
  if (year < 1990) return { error: `“${text}” is too long ago. Check the year.` };
  if (at.getTime() > now.getTime()) return { error: `“${text}” is in the future.` };
  return { at };
}

// ---------------------------------------------------------------------------
// Statuses
// ---------------------------------------------------------------------------

export function statusKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

/** What an old status may be turned into: the shop's own, and always "Resolved". */
export function statusChoices(statuses: readonly string[]): string[] {
  const names = statuses.map((status) => (isResolved(status) ? RESOLVED_STATUS : isReadyForPickup(status) ? READY_FOR_PICKUP_STATUS : status));
  return [...new Set([...names, RESOLVED_STATUS])];
}

/** Our guess at an old status, or "" when only the owner can say. */
export function guessStatus(old: string, choices: readonly string[]): string {
  const key = statusKey(old);
  // No status at all on a repair from the old system: it is history.
  if (!key) return RESOLVED_STATUS;
  const own = (name: string) => choices.find((choice) => statusKey(choice) === statusKey(name)) ?? "";
  if (own(key)) return own(key);
  if (/^(new|open|received|checked[ -]?in|booked( in)?|intake|queued?|to do|not started)$/.test(key)) return own("New");
  if (/\bready\b|(waiting|awaiting|pending) (for )?(pick ?-?up|collection)|to be collected/.test(key)) return own(READY_FOR_PICKUP_STATUS);
  if (/\b(not|partially|partly)\b/.test(key) && !/repairable|worth|viable/.test(key)) return "";
  if (/\bparts?\b/.test(key) && /wait|await|hold|pending|order/.test(key)) return own("Waiting for Parts");
  if (/wait|await|hold|pending/.test(key)) return /customer|client|approv|authori|quote|estimate|response|reply/.test(key) ? own("Waiting on Customer") : "";
  if (/in progress|in repair|under repair|\brepairing\b|being repaired|diagnos|\btesting\b|working on/.test(key)) return own("In Progress");
  if (/\b(resolved|completed?|closed|finished|done|collected|picked ?-?up|delivered|invoiced|paid|cancell?ed|declined|rejected|refunded|returned|repaired|fixed|unrepairable|repairable|scrapped|abandoned|disposed|archived)\b/.test(key)) return RESOLVED_STATUS;
  return "";
}

// ---------------------------------------------------------------------------
// One row
// ---------------------------------------------------------------------------

export type RepairRow = {
  oldNumber: string;
  name: string;
  phone: string;
  email: string;
  type: string;
  brand: string;
  model: string;
  serial: string;
  problem: string;
  oldStatus: string;
  /** The shop status it becomes; "" when not chosen yet. */
  status: string;
  createdAt: Date | null;
  completedAt: Date | null;
  notes: string;
  /** As written. It is only ever shown, never added up. */
  total: string;
  errors: string[];
  ambiguousDate: boolean;
};

const LIMITS: [keyof RepairRow & string, string, number][] = [
  ["oldNumber", "The old ticket number", 40],
  ["name", "The customer name", 160],
  ["phone", "The phone number", 40],
  ["email", "The email", 200],
  ["type", "The device type", 80],
  ["brand", "The device brand", 80],
  ["model", "The device model", 120],
  ["serial", "The serial or IMEI", 120],
  ["total", "The total charged", 60],
];

/** Cells people type when there is no serial. */
const NO_SERIAL = /^(n\/?a|none|no|nil|unknown|not? (available|provided)|x+|0+|[-.?]+)$/i;

export function readRepairRow(
  row: readonly string[],
  mapping: Mapping,
  options: { statuses: ReadonlyMap<string, string>; choices: readonly string[]; dateOrder: DateOrder; zone: string; now: Date },
): RepairRow {
  const cell = (key: string) => {
    const index = mapping[key] ?? -1;
    return index < 0 ? "" : (row[index] ?? "").trim();
  };
  const oneLine = (key: string) => cell(key).replace(/\s+/g, " ");
  const errors: string[] = [];
  let ambiguousDate = false;

  const date = (key: string, label: string): Date | null => {
    const raw = cell(key);
    if (!raw) return null;
    const read = readImportDate(raw, options.zone, options.dateOrder, options.now);
    if ("at" in read) return read.at;
    ambiguousDate ||= read.ambiguous === true;
    errors.push(`${label}: ${read.error}`);
    return null;
  };

  const oldStatus = oneLine("status");
  // Some exports carry the full name AND the last name again in its own column.
  const [name, lastName] = [oneLine("customerName"), oneLine("customerLastName")];
  const fullName = name.toLowerCase().endsWith(` ${lastName.toLowerCase()}`) ? name : `${name} ${lastName}`.trim();
  const serial = oneLine("serial");
  const read: RepairRow = {
    oldNumber: oneLine("oldNumber").replace(/^#\s*/, ""),
    name: fullName,
    phone: oneLine("phone"),
    email: oneLine("email").toLowerCase(),
    type: oneLine("deviceType"),
    brand: oneLine("deviceBrand"),
    model: oneLine("deviceModel"),
    serial: NO_SERIAL.test(serial) ? "" : serial,
    problem: withoutPasscode(oneLine("problem")),
    oldStatus,
    status: options.statuses.get(statusKey(oldStatus)) ?? guessStatus(oldStatus, options.choices),
    createdAt: null,
    completedAt: null,
    notes: withoutPasscode(cell("notes")),
    total: oneLine("totalCharged"),
    errors,
    ambiguousDate: false,
  };

  if (!read.name && !read.phone && !read.email) errors.push("No customer: a name, phone or email is needed");
  if (!read.problem && !read.type && !read.brand && !read.model && !read.serial) errors.push("No problem or device");
  const phone = phoneProblem(read.phone, "the customer’s");
  if (phone) errors.push(phone);
  if (read.email && !looksLikeEmail(read.email)) errors.push(`${read.email} doesn't look like an email address`);
  if (/^\d(\.\d+)?e\+\d+$/i.test(read.serial)) {
    errors.push("The spreadsheet cut the serial or IMEI short. Set that column to Text in the spreadsheet and save it again");
  }
  for (const [key, label, max] of LIMITS) {
    if (String(read[key]).length > max) errors.push(`${label} is longer than ${max} characters`);
  }

  read.createdAt = date("createdDate", "Created date");
  read.completedAt = date("completedDate", "Completed date");
  if (read.createdAt && read.completedAt && read.completedAt < read.createdAt) {
    // A completed DAY starts before the time of day it was checked in at; an earlier day is a mistake.
    const day = (at: Date) => dayKeyIn(at.getTime(), options.zone);
    if (day(read.createdAt) === day(read.completedAt)) read.completedAt = read.createdAt;
    else errors.push("It was completed before it was created");
  }
  if (!read.status) errors.push(`Choose what the status “${oldStatus}” means here`);
  read.ambiguousDate = ambiguousDate;
  return read;
}

/** "(512) 555-0178", "1 512 555 0178" and "+1-512-555-0178" are one phone. "" when too short to identify anybody. */
export function phoneKey(value: string | null | undefined): string {
  const digits = (value ?? "").replace(/(?:ext\.?|x)\s*\d+\s*$/i, "").replace(/\D/g, "");
  return digits.length < 7 ? "" : digits.slice(-10);
}

export function serialKey(value: string | null | undefined): string {
  return (value ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** Which of the shop's problem types a free-text problem belongs to. */
export function problemTypeFor(problem: string, types: readonly string[]): string {
  const text = problem.toLowerCase();
  return types.find((type) => type.toLowerCase() !== "other" && text.includes(type.toLowerCase())) ?? types.find((type) => type.toLowerCase() === "other") ?? "Other";
}
