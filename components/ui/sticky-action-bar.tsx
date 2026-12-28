import * as React from "react";
import { cn } from "./cn";

/**
 * The one bar pinned to the bottom of a phone or tablet screen for a page's
 * main action (Next, Save, Pay, Check in). It always sits just above the tab
 * bar while the tab bar is showing (globals.css, `--rf-tabbar`), clears the
 * notch and the home indicator, and is solid, so nothing shows through it.
 *
 *   <StickyActionBar className="lg:hidden">…</StickyActionBar>
 *
 * Pass the breakpoint where the page shows the action inline instead
 * (`lg:hidden`, `md:hidden`), or `inline` for a form whose one bar is pinned on
 * a phone and sits at the end of the form from `sm`. Never pin with `sticky`
 * and a hand-worked offset: <main> has bottom padding, so it floats mid-page.
 */
export function StickyActionBar({ className, inline = false, children, ...props }: React.HTMLAttributes<HTMLDivElement> & { inline?: boolean }) {
  return (
    <div
      className={cn(
        "rf-sticky-bar flex items-center gap-3 print:hidden",
        inline && "sm:static sm:z-auto sm:border-0 sm:bg-transparent sm:p-0",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
