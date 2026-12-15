/**
 * Is what was typed in a phone box plausibly a phone number?
 *
 * Numbers are stored as typed, so "(512) 555-0178", "+44 20 7946 0958" and
 * "555-0178 ext 12" are all fine. What is refused is a slip that can never
 * reach anyone — "12", "n/a", a ticket number in the wrong box — because the
 * repair texts and the duplicate check both depend on it. Seven digits is the
 * shortest local number in common use; fifteen is the international maximum
 * (E.164), plus room for an extension.
 */
const MIN_DIGITS = 7;
const MAX_DIGITS = 20;

export function phoneProblem(value: string | null | undefined, whose = "the"): string | null {
  const typed = (value ?? "").trim();
  if (!typed) return null;
  const digits = typed.replace(/\D/g, "").length;
  if (/[a-wyz]/i.test(typed.replace(/ext\.?|x/gi, ""))) {
    return `Check ${whose} phone number. Use digits, like (512) 555-0178.`;
  }
  if (digits < MIN_DIGITS) return `Check ${whose} phone number. It needs at least ${MIN_DIGITS} digits (${digits} so far).`;
  if (digits > MAX_DIGITS) return `Check ${whose} phone number. It has too many digits.`;
  return null;
}
