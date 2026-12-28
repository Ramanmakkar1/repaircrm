/**
 * True where putting the cursor in a field raises an on-screen keyboard: a
 * phone (even one with a stylus, which reports a fine pointer), or a tablet
 * with no mouse. Code that moves focus as a convenience asks this first.
 * Barcode scanners do not need the focus: components/scan/use-hardware-scanner.ts
 * catches them anywhere on the page.
 */
export function focusRaisesKeyboard(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  const is = (query: string) => window.matchMedia(query).matches;
  return is("(pointer: coarse)") && (is("(max-width: 47.99rem)") || !is("(any-pointer: fine)"));
}
