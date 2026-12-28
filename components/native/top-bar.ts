/**
 * The colour the page shows at its top edge, so the phone's status bar can match
 * it: blue on the phone Home (light clock text), white on every other screen in
 * Light (dark text), near-black in Dark.
 */

/** Is a computed CSS colour ("rgb(27, 70, 180)") light enough for dark text on it? The same rule as MainActivity.isLight. */
export function isLightColour(css: string): boolean {
  const parts = css.match(/[\d.]+/g)?.map(Number);
  if (!parts || parts.length < 3) return true;
  const [r, g, b] = parts;
  return 0.299 * r + 0.587 * g + 0.114 * b > 150;
}

/** The first solid background under the middle of the top edge. */
export function topBarColour(doc: Document = document): string {
  const view = doc.defaultView;
  if (!view) return "";
  let element: Element | null = doc.elementFromPoint(view.innerWidth / 2, 1);
  while (element) {
    const colour = view.getComputedStyle(element).backgroundColor;
    if (colour && colour !== "transparent" && !/^rgba\(.*,\s*0\)$/.test(colour)) return colour;
    element = element.parentElement;
  }
  return view.getComputedStyle(doc.body).backgroundColor;
}
