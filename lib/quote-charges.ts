/**
 * A quote for a repair and the repair's own charges: which quote line bills
 * which charge, so a charge is never billed twice (QA round 3).
 *
 * THE BUG. "New quote" on a repair, then "From repair", copies the repair's
 * charges onto the quote as plain lines. Converting the quote wrote an invoice
 * with those lines but left the charges unbilled, so the repair still offered
 * Make invoice (or the till) for the same parts and labour: billed twice.
 * Converting a quote AFTER the repair was invoiced did the same from the
 * other side.
 *
 * THE RULE. When a quote linked to a repair becomes an invoice, each quote
 * line that is one of the repair's charges is matched to it:
 *
 *   · the charge is not billed yet: the new invoice bills it (the charge is
 *     stamped with the invoice, so Make invoice and the till skip it);
 *   · the charge is already on a live invoice: the conversion is refused, and
 *     the message names the charge and the invoice it is on;
 *   · a charge on a VOID invoice is not billed anywhere, so it counts as free.
 *
 * A line is "the same" as a charge when both name the same product, or their
 * descriptions are the same words (case and spacing aside). That is what From
 * repair copies, and it still holds when the price or quantity was changed on
 * the quote. Lines and charges pair one to one; an exact copy (same quantity
 * and price) and a charge that is still free are preferred.
 *
 * Pure: the caller loads the rows. Used by the conversion (which enforces it)
 * and the quote page (which says so before anyone presses Convert).
 */

export type QuoteLineForMatch = {
  productId: string | null;
  description: string;
  quantity: number;
  unitPriceCents: number;
};

export type RepairChargeForMatch = {
  id: string;
  productId: string | null;
  description: string;
  quantity: number;
  unitPriceCents: number;
  /** The invoice the charge is on, or null while it is not billed. */
  invoice: { id: string; number: number; status: string } | null;
};

export type ChargeMatch<C extends RepairChargeForMatch = RepairChargeForMatch> = { lineIndex: number; charge: C };

const words = (text: string) => text.trim().replace(/\s+/g, " ").toLowerCase();

/** The charge is not billed on any live invoice. */
export function chargeIsFree(charge: Pick<RepairChargeForMatch, "invoice">): boolean {
  return charge.invoice === null || charge.invoice.status === "VOID";
}

function same(line: QuoteLineForMatch, charge: RepairChargeForMatch): boolean {
  if (line.productId && charge.productId && line.productId === charge.productId) return true;
  const a = words(line.description);
  return a !== "" && a === words(charge.description);
}

function exact(line: QuoteLineForMatch, charge: RepairChargeForMatch): boolean {
  return line.quantity === charge.quantity && line.unitPriceCents === charge.unitPriceCents;
}

/** Each quote line that is one of the repair's charges, paired one to one. */
export function matchQuoteLinesToCharges<C extends RepairChargeForMatch>(
  lines: readonly QuoteLineForMatch[],
  charges: readonly C[],
): ChargeMatch<C>[] {
  const usedLines = new Set<number>();
  const usedCharges = new Set<string>();
  const matches: ChargeMatch<C>[] = [];
  // Best pairings first: an exact copy of a free charge, then any free charge,
  // and only then a charge that is already billed (which will refuse).
  const passes: ((line: QuoteLineForMatch, charge: C) => boolean)[] = [
    (line, charge) => chargeIsFree(charge) && exact(line, charge),
    (line, charge) => chargeIsFree(charge),
    (line, charge) => exact(line, charge),
    () => true,
  ];
  for (const accept of passes) {
    lines.forEach((line, lineIndex) => {
      if (usedLines.has(lineIndex)) return;
      const charge = charges.find((candidate) => !usedCharges.has(candidate.id) && same(line, candidate) && accept(line, candidate));
      if (!charge) return;
      usedLines.add(lineIndex);
      usedCharges.add(charge.id);
      matches.push({ lineIndex, charge });
    });
  }
  return matches.sort((a, b) => a.lineIndex - b.lineIndex);
}

export type BilledElsewhere = { description: string; invoiceId: string; invoiceNumber: number };

/** The quote's lines whose charge is already on a live invoice. */
export function billedElsewhere(matches: readonly ChargeMatch[]): BilledElsewhere[] {
  return matches.flatMap(({ charge }) =>
    chargeIsFree(charge) || !charge.invoice
      ? []
      : [{ description: charge.description, invoiceId: charge.invoice.id, invoiceNumber: charge.invoice.number }],
  );
}

const quoted = (text: string) => `“${text}”`;

function list(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/**
 * Why the quote cannot become an invoice, in words that say where each charge
 * already is: “Battery” is already on invoice #1020 for repair #1003. Take it
 * off this quote, then make the invoice.
 */
export function billedElsewhereMessage(conflicts: readonly BilledElsewhere[], ticketNumber: number | null): string {
  if (conflicts.length === 0) return "";
  const repair = ticketNumber === null ? "" : ` for repair #${ticketNumber}`;
  const invoices = [...new Set(conflicts.map((conflict) => conflict.invoiceNumber))];
  const them = conflicts.length === 1 ? "it" : "them";
  const where =
    invoices.length === 1
      ? `${list(conflicts.map((conflict) => quoted(conflict.description)))} ${conflicts.length === 1 ? "is" : "are"} already on invoice #${invoices[0]}${repair}`
      : `Already billed${repair}: ${list(conflicts.map((conflict) => `${quoted(conflict.description)} on invoice #${conflict.invoiceNumber}`))}`;
  return `${where}. Take ${them} off this quote, then make the invoice, so nothing is billed twice.`;
}

/**
 * The stock the repair has already covered, per product, for the stock rule
 * (`quoteStockMoves`): what the bench took out for this repair, and at least
 * the quantity of the matched charges, since a repair charge's part leaves the
 * shelf at the bench, not on the bill.
 */
export function stockCoveredByRepair(
  matches: readonly ChargeMatch[],
  takenAtBench: ReadonlyMap<string, number>,
): Map<string, number> {
  const covered = new Map(takenAtBench);
  const charged = new Map<string, number>();
  for (const { charge } of matches) {
    if (!charge.productId) continue;
    charged.set(charge.productId, (charged.get(charge.productId) ?? 0) + Math.max(0, charge.quantity));
  }
  for (const [productId, quantity] of charged) {
    covered.set(productId, Math.max(covered.get(productId) ?? 0, quantity));
  }
  return covered;
}
