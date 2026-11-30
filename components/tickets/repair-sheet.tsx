"use client";

import * as React from "react";
import Image from "next/image";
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
  photo = null,
  children,
}: {
  /** This board's URL without `open`. */
  closeHref: string;
  /** The device, or the problem when no device is recorded. */
  title: string;
  /** "#1008 · Owen Fitzgerald". */
  subtitle: string;
  /** The device family's photo beside the title, as on the board card; null shows none. */
  photo?: string | null;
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

  // Opening focus goes to the panel's one primary action (the repair screen's big
  // button), or to the title when it has none. Left to itself the dialog would
  // focus the first BUTTON, skipping links, which lit up a secondary like
  // "Hand over anyway" as if it were chosen while the real next step is a link.
  const onOpenAutoFocus = React.useCallback((event: Event) => {
    const panel = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
    if (!panel) return;
    event.preventDefault();
    const target =
      panel.querySelector<HTMLElement>("[data-primary-action]:not([disabled])") ??
      panel.querySelector<HTMLElement>("[data-repair-panel-title]");
    target?.focus({ preventScroll: true });
  }, []);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent data-repair-panel onOpenAutoFocus={onOpenAutoFocus}>
        <div className="flex items-center gap-3 border-b border-border py-3.5 pl-5 pr-16">
          {photo ? (
            <span aria-hidden className="rf-photo-frame relative block size-11 shrink-0 overflow-hidden rounded-lg border border-border">
              <Image src={photo} alt="" fill sizes="44px" className="object-contain p-1" />
            </span>
          ) : null}
          <div className="flex min-w-0 flex-col gap-0.5">
            <SheetTitle data-repair-panel-title tabIndex={-1} className="truncate outline-none">
              {title}
            </SheetTitle>
            <SheetDescription className="truncate">{subtitle}</SheetDescription>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
