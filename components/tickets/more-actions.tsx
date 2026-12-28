"use client";

import * as React from "react";
import { MoreHorizontal } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";

/**
 * "More": the secondary actions of a screen behind one button.
 *
 * It is a small popover rather than a Radix menu on purpose. Several of the
 * actions inside are dialogs (Edit, Make invoice, Delete) that live inside the
 * button that opens them; a menu that unmounts its items when it closes would
 * take an open dialog down with it. Here the panel is only hidden, never
 * removed, so a dialog opened from it keeps its state while the panel closes.
 *
 * Closes on Escape, on a tap anywhere outside, and when an action inside is
 * chosen.
 */
export function MoreActions({
  children,
  label = "More",
  className,
}: {
  children: React.ReactNode;
  label?: string;
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const root = React.useRef<HTMLDivElement>(null);
  const button = React.useRef<HTMLButtonElement>(null);
  const panelId = React.useId();

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // Hiding the panel would drop a focused action onto <body>; hand focus back to More.
      const hadFocus = root.current?.contains(document.activeElement) ?? false;
      setOpen(false);
      if (hadFocus) button.current?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className={cn("relative", className)}>
      <Button
        ref={button}
        type="button"
        variant="outline"
        size="lg"
        className="px-3.5 max-sm:size-12 max-sm:border-0 max-sm:bg-transparent max-sm:p-0 max-sm:shadow-none"
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        <MoreHorizontal aria-hidden className="max-sm:size-6!" />
        <span className="max-sm:hidden">{label}</span>
      </Button>
      <div
        id={panelId}
        // Choosing an action closes the panel; the dialog it opens is portaled
        // out and stays up because this subtree is only hidden.
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("button, a")) setOpen(false);
        }}
        className={cn(
          "absolute right-0 top-full z-30 mt-1.5 flex w-[min(16rem,calc(100vw-2rem))] flex-col gap-1 rounded-xl border border-border bg-surface p-1.5 shadow-lg",
          "[&_a]:w-full [&_a]:justify-start [&_button]:w-full [&_button]:justify-start",
          !open && "hidden",
        )}
      >
        {children}
      </div>
    </div>
  );
}
