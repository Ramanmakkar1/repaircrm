"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";

/**
 * The side panel's frame on the Repairs board. The URL is the state
 * (`?open=<id>`, like `?edit=` on Appointments): the page renders this only
 * while the URL names a repair, and closing it replaces the URL with the same
 * board, filters and all, without `open`. `scroll: false` keeps the board where
 * it was, so closing a panel never throws you back to the top of the columns.
 *
 * It closes on screen at once (local state) and the URL follows, rather than
 * waiting for the round trip with a panel that looks stuck.
 */
export function RepairSheet({
  closeHref,
  title,
  subtitle,
  children,
}: {
  /** This board's URL without `open`. */
  closeHref: string;
  /** The device, or the problem when no device is recorded. */
  title: string;
  /** "#1008 · Owen Fitzgerald". */
  subtitle: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  // Opens one frame after mounting, not during the first paint: a panel that is
  // already open while the page hydrates (a shared `?open=` link) marks the rest
  // of the page aria-hidden before React has finished, which React reports as a
  // hydration mismatch. A frame later it slides in as it does from the board.
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => {
    const frame = requestAnimationFrame(() => setOpen(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const onOpenChange = React.useCallback(
    (next: boolean) => {
      if (next) return;
      setOpen(false);
      router.replace(closeHref, { scroll: false });
    },
    [router, closeHref],
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent data-repair-panel>
        <div className="flex flex-col gap-0.5 border-b border-border py-4 pl-5 pr-16 sm:py-5">
          <SheetTitle className="truncate">{title}</SheetTitle>
          <SheetDescription className="truncate">{subtitle}</SheetDescription>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
