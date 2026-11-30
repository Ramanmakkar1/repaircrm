/**
 * The one look for every list's search box (Repairs, Customers, Stock,
 * Suppliers, Purchase orders, Invoices, Estimates). Each list keeps its own
 * searching (URL, debounce, submit); only the shape is shared, so a search box
 * is the same size, with its magnifier in the same place, on every screen.
 *
 *   large    Easy mode: 44px with a mouse, 48px on a touch screen
 *   compact  Full view at a desk: the 40px default input
 *
 * Use with a `relative` wrapper: the icon is absolutely placed inside it.
 */
export const SEARCH_FIELD = {
  large: {
    input: "h-11 rounded-lg pl-10 pr-11 text-[14.5px] pointer-coarse:h-12 pointer-coarse:text-base",
    icon: "pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-faint-foreground",
    trailing: "absolute right-2 top-1/2 -translate-y-1/2",
  },
  compact: {
    input: "pl-10 pr-10",
    icon: "pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint-foreground",
    trailing: "absolute right-3 top-1/2 -translate-y-1/2",
  },
} as const;

export function searchField(large: boolean) {
  return large ? SEARCH_FIELD.large : SEARCH_FIELD.compact;
}

/**
 * For a box a barcode gun types into (a SKU, a UPC, a serial number). The gun
 * ends every code with Enter, and that Enter must not send the form around the
 * box: the code is one field of a record that is not finished yet.
 *
 *   <Input {...field("upc")} onKeyDown={keepScanEnter} />
 */
export function keepScanEnter(event: { key: string; nativeEvent: { isComposing: boolean }; preventDefault: () => void }) {
  if (event.key === "Enter" && !event.nativeEvent.isComposing) event.preventDefault();
}
