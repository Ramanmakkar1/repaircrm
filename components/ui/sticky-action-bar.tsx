import * as React from "react";
import { cn } from "./cn";

/**
 * The one bar pinned to the bottom of a phone or tablet screen for a page's
 * main action (Next, Save, Pay, Check in). It always sits just above the tab
 * bar while the tab bar is showing (globals.css, `--rf-tabbar`), clears the
 * notch and the home indicator, and is frosted so the page reads under it.
 *
 *   <StickyActionBar className="lg:hidden">…</StickyActionBar>
 *
 * Pass the breakpoint where the page shows the action inline instead
 * (`lg:hidden`, `md:hidden`), and `sm:pr-24` when the round Ask button floats
 * bottom-right on that screen.
 */
export function StickyActionBar({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("rf-sticky-bar flex items-center gap-3 print:hidden", className)} {...props}>
      {children}
    </div>
  );
}
