import * as React from "react";

import { RecordCard } from "@/components/ui/record-card";
import { cn } from "@/components/ui/cn";

/**
 * A RecordCard row with controls beside it.
 *
 * The row is one big link, and a link may not contain buttons, so anything you
 * can do to a record without opening it (add one to the shelf, edit a supplier)
 * sits in a SIBLING. In a wide list the buttons are the last column; in a
 * narrow one (a phone) they are a strip under the row, sharing its width.
 *
 * Give each control `FOOTER_ACTION`. When only some rows of a list have
 * actions, pass `actions={null}` on the others so their columns still line up.
 */
export function RecordWithActions({
  actions,
  className,
  actionsClassName,
  menu,
  ...card
}: React.ComponentProps<typeof RecordCard> & {
  /** Buttons, laid out side by side. `null` keeps the empty column. */
  actions: React.ReactNode;
  /** The width of the actions column in a wide list; every row of one list passes the same. */
  actionsClassName?: string;
  /** For rare actions (Edit, Deactivate): one row menu at the end of a narrow row, in place of the strip under it. */
  menu?: React.ReactNode;
}) {
  return (
    <li className={cn("flex @3xl:flex-row @3xl:items-center", menu ? "items-center" : "flex-col", className)}>
      <RecordCard {...card} className="min-w-0 flex-1" />
      <div
        className={cn(
          "divide-x divide-border border-t border-border",
          "@3xl:flex @3xl:w-52 @3xl:shrink-0 @3xl:justify-end @3xl:gap-1 @3xl:divide-x-0 @3xl:border-t-0 @3xl:pr-3",
          actions ? (menu ? "hidden" : "flex") : "hidden",
          actionsClassName,
        )}
      >
        {actions}
      </div>
      {menu ? <div className="shrink-0 pr-1.5 @3xl:hidden">{menu}</div> : null}
    </li>
  );
}

/**
 * The class every row control shares. Under the row: full strip height (40px,
 * 48px on touch), an equal share of the width. Beside it: an ordinary button.
 */
export const FOOTER_ACTION =
  "h-10 flex-1 rounded-none text-[13px] pointer-coarse:h-12 @3xl:min-w-10 @3xl:flex-none @3xl:rounded-md @3xl:px-3";
