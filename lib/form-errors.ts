import type { z } from "zod";

/**
 * Plain-English form errors.
 *
 * A schema rule written without its own message falls back to zod's built-in
 * English ("Invalid input", "Too small: expected string to have >=1
 * characters", "Invalid input: expected number, received NaN"), and a caught
 * error's `.message` can be anything from a sentence we wrote to a Prisma
 * dump. Neither may reach a person at a counter. These helpers keep every
 * message a schema or a domain error wrote on purpose, and swap anything
 * technical for a short sentence that says what to do.
 *
 * Wording only: nothing here changes what is valid.
 */

type Issue = z.ZodError["issues"][number];

/** zod's own English, recognised by how it starts. Messages we wrote never start like this. */
const ZOD_DEFAULT =
  /^(Invalid input|Invalid option|Invalid (email|url|string|number|date|uuid|guid|cuid2?|ulid|nanoid|base64|e164|jwt|ipv4|ipv6|cidr|iso|key|element|value|type|discriminator|union|literal|enum)\b|Too (big|small)\b|Unrecognized key|Expected\b|Required$|String must|Number must|Array must|Invalid$)/i;

/** The words a person knows a field by, for a message shown away from the field itself. */
const FIELD_WORDS: Record<string, string> = {
  name: "name",
  firstName: "first name",
  lastName: "last name",
  businessName: "business name",
  contactName: "contact name",
  email: "email",
  phone: "phone number",
  mobile: "mobile number",
  notes: "notes",
  note: "note",
  label: "label",
  title: "title",
  subject: "problem",
  description: "description",
  message: "message",
  body: "message",
  sku: "SKU",
  upc: "barcode",
  price: "price",
  priceCents: "price",
  unitPriceCents: "price",
  cost: "cost",
  costCents: "cost",
  amount: "amount",
  amountCents: "amount",
  quantity: "quantity",
  qty: "quantity",
  stockQty: "stock count",
  lowStockAt: "low-stock level",
  reorderQty: "reorder amount",
  category: "category",
  type: "type",
  make: "brand",
  model: "model",
  serial: "serial number",
  address1: "address",
  address2: "address line 2",
  city: "city",
  state: "state",
  postalCode: "postcode",
  country: "country",
  website: "website",
  lines: "items",
  items: "items",
  startsAt: "start time",
  endsAt: "end time",
  date: "date",
  time: "time",
  reason: "reason",
  pin: "PIN",
};

function noun(issue: Issue): string | null {
  for (let i = issue.path.length - 1; i >= 0; i--) {
    const key = issue.path[i];
    if (typeof key === "string") return FIELD_WORDS[key] ?? null;
  }
  return null;
}

/** What to do about one problem, in a short sentence. Keeps a message the schema wrote on purpose. */
export function plainIssueMessage(issue: Issue): string {
  if (issue.message && !ZOD_DEFAULT.test(issue.message.trim())) return issue.message;

  const detail = issue as Issue & {
    origin?: string;
    minimum?: number | bigint;
    maximum?: number | bigint;
    inclusive?: boolean;
    expected?: string;
    format?: string;
    divisor?: number;
  };

  switch (issue.code) {
    case "too_small": {
      const min = Number(detail.minimum ?? 0);
      if (detail.origin === "string") return min <= 1 ? "Fill this in." : `Use at least ${min} characters.`;
      if (detail.origin === "array" || detail.origin === "set") return min <= 1 ? "Add at least one." : `Add at least ${min}.`;
      if (detail.origin === "number" || detail.origin === "int" || detail.origin === "bigint") {
        return detail.inclusive === false ? `Enter a number above ${min}.` : `Enter ${min} or more.`;
      }
      return "Fill this in.";
    }
    case "too_big": {
      const max = Number(detail.maximum ?? 0);
      if (detail.origin === "string") return `Keep it to ${max.toLocaleString("en-US")} characters or fewer.`;
      if (detail.origin === "array" || detail.origin === "set") return `That’s too many. Keep it to ${max}.`;
      if (detail.origin === "number" || detail.origin === "int" || detail.origin === "bigint") {
        return detail.inclusive === false ? `Enter a number below ${max.toLocaleString("en-US")}.` : `Enter ${max.toLocaleString("en-US")} or less.`;
      }
      return "That’s too long. Shorten it and try again.";
    }
    case "invalid_type": {
      const expected = detail.expected ?? "";
      if (expected === "int") return "Use a whole number, like 5.";
      if (expected === "number" || expected === "bigint") return "Enter a number, like 5.";
      if (expected === "date") return "Pick a date.";
      if (expected === "boolean") return "Choose yes or no.";
      return "Fill this in.";
    }
    case "invalid_format": {
      if (detail.format === "email") return "Enter a full email address, like name@example.com.";
      if (detail.format === "url") return "Enter a web address, like https://example.com.";
      if (detail.format === "datetime" || detail.format === "date" || detail.format === "time") return "Pick a date and time.";
      return "That doesn’t look right. Check it and try again.";
    }
    case "invalid_value":
      return "Pick one of the choices.";
    case "not_multiple_of":
      return detail.divisor === 1 ? "Use a whole number, like 5." : "Check this number and try again.";
    default:
      return "That doesn’t look right. Check it and try again.";
  }
}

/**
 * One message per field, for a form that shows each one beside its box.
 * `rename` maps a schema key to the form's field name (priceCents -> price).
 */
export function fieldErrorsOf(error: z.ZodError, rename: Record<string, string> = {}): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const raw = issue.path[0];
    if (typeof raw !== "string") continue;
    const key = rename[raw] ?? raw;
    if (!out[key]) out[key] = plainIssueMessage(issue);
  }
  return out;
}

/**
 * The first problem as one sentence for a form-level message or a toast, where
 * it is read away from its field: "Email: enter a full email address, like…".
 */
export function firstIssueMessage(error: z.ZodError, fallback = "Something in the form needs another look. Check it and try again."): string {
  const issue = error.issues[0];
  if (!issue) return fallback;
  const message = plainIssueMessage(issue);
  // A message the schema wrote already names what it is about.
  if (issue.message && !ZOD_DEFAULT.test(issue.message.trim())) return message;
  const what = noun(issue);
  if (!what) return message;
  return `${what.charAt(0).toUpperCase()}${what.slice(1)}: ${message.charAt(0).toLowerCase()}${message.slice(1)}`;
}

/** Text that came from a library or the database, not from a sentence we wrote. */
const TECHNICAL =
  /prisma|invocation|constraint|\bP\d{4}\b|\bat [\w.<>]+ \(|ECONN|ETIMEDOUT|EAI_AGAIN|fetch failed|socket|\bundefined\b|\bnull\b|\bNaN\b|TypeError|ReferenceError|SyntaxError|RangeError|Unexpected token|JSON|stack|SQL|database|\n/i;

/**
 * A caught error's message when it is one of our own plain sentences (a
 * domain error thrown on purpose: "That would refund more than was paid."),
 * otherwise the fallback. Never a Prisma code, a stack line or a library's text.
 */
export function plainErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof Error)) return fallback;
  const name = `${error.name} ${error.constructor?.name ?? ""}`;
  if (/prisma/i.test(name)) return fallback;
  const message = error.message.trim();
  if (!message || message.length > 200 || TECHNICAL.test(message) || ZOD_DEFAULT.test(message)) return fallback;
  return message;
}
