/**
 * The look of the quick tiles under the big button on a bill (Easy mode).
 *
 * A plain string in its own module, not an export of a client component: the
 * server page, the send dialog and the action menus all need the same classes,
 * and a constant exported from a "use client" file is not a value a server
 * component can read.
 *
 * Tiles are secondary buttons: a 16px icon beside a one-line label, 40px tall
 * with a mouse (48px on a touch screen). They sit two to a row in an even grid
 * (`tilesLayoutClass`), so every row has the same widths and heights.
 */
export const TILE_CLASS =
  "inline-flex h-10 min-w-0 items-center justify-center gap-2 rounded-lg border border-border-strong bg-surface px-3 text-[14px] font-medium leading-none whitespace-nowrap text-foreground pointer-coarse:h-12 " +
  "transition-[background-color,transform] duration-150 hover:bg-surface-hover active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0";

/**
 * Sizes the trigger of a dialog the page does not own (the take-payment dialog
 * only takes a `size`) to the one big button: 48px (56px on a touch screen), full width.
 * Selector based on purpose, the same idea as `ActionSlot` in document-header.
 */
export const BIG_BUTTON_SLOT =
  "w-full [&_[data-slot=button]]:h-12 [&_[data-slot=button]]:w-full [&_[data-slot=button]]:px-5 [&_[data-slot=button]]:text-[15px] pointer-coarse:[&_[data-slot=button]]:h-14 pointer-coarse:[&_[data-slot=button]]:text-lg [&_svg]:size-[18px]";
