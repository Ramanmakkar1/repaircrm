/**
 * Checks on money and percentage boxes, BEFORE anything is parsed.
 *
 * `parseCents` and `parseBps` (lib/money) are forgiving on purpose: they strip
 * anything that isn't a digit, a dot or a minus and read the rest, and give 0
 * for nothing. That is right for reading a value already known to be good, and
 * wrong for a box a person just typed into: a blank or "abc" price saved as
 * $0.00 and an "abc" tax rate as 0%, without a word (seen in the shop drill),
 * and "12abc" read as 12.
 *
 * So every check here looks at the WHOLE trimmed string against a strict
 * pattern and says, in the counter's words, what to type instead. Null means
 * the box can be read as it stands. Wording only on the way out; the parsing
 * (and so what is stored) is unchanged.
 */

/** Thousands commas, a dollar sign and spaces are how people write money; nothing else is stripped. */
function cleanMoney(raw: string): string {
  return raw.replace(/[$,\s]/g, "");
}

const MONEY = /^(\d+(\.\d{1,2})?|\.\d{1,2})$/;

/**
 * Why a typed price can't be saved as it stands, or null when it can.
 *
 * - `required`: a blank box is a problem (a free item is typed as 0). Without
 *   it a blank box is fine and means "not known" (a product's cost).
 * - `allowNegative`: only for a repair charge, where −10 is a discount line.
 */
export function priceProblem(raw: string | null | undefined, options: { required?: boolean; allowNegative?: boolean } = {}): string | null {
  const cleaned = cleanMoney(raw ?? "");
  if (!cleaned) return options.required ? "Enter a price. Type 0 if it's free." : null;
  const negative = cleaned.startsWith("-");
  const digits = negative ? cleaned.slice(1) : cleaned;
  if (!MONEY.test(digits)) return "Enter the price as a number, like 189.00.";
  if (negative && !options.allowNegative && Number(digits) !== 0) return "Enter a price of 0 or more.";
  return null;
}

/**
 * Why a typed tax rate can't be saved as it stands, or null when it can.
 * Blank is fine: it means the shop charges no tax. No commas, so "8,25" is
 * refused instead of being read as 825%. Storage is basis points, so a third
 * decimal (8.875) still rounds to two, as it always has.
 */
export function percentProblem(raw: string | null | undefined): string | null {
  const cleaned = (raw ?? "").replace(/\s/g, "").replace(/%$/, "");
  if (!cleaned) return null;
  if (!/^-?(\d+(\.\d+)?|\.\d+)$/.test(cleaned)) return "Enter the tax rate as a number, like 8.25.";
  const value = Number(cleaned);
  if (value < 0 || value > 100) return "Enter a tax rate between 0 and 100%.";
  return null;
}
