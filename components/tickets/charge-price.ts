/**
 * The Add charge dialog's check on the Unit price box.
 *
 * The server reads a blank or unreadable price as $0 (lib/money parseCents),
 * so without this a line saved with the price box empty quietly billed
 * nothing. A free line is still allowed: it just has to be typed as 0.
 */

/** Why a typed unit price can't be saved as it stands, in the counter's words; null when it can. */
export function chargePriceProblem(value: string): string | null {
  const cleaned = value.replace(/[$,\s]/g, "");
  if (!cleaned) return "Enter a price. Type 0 if this line is free.";
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(cleaned)) return "Enter the price as a number, like 189.00.";
  return null;
}
