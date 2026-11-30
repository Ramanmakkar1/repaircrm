"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";

import { cn } from "./cn";
import { DialogOverlay, RememberOpener, useReturnFocus } from "./dialog";

/**
 * A panel that slides over the page: in from the right from 640px up (the
 * record stays beside the list it was opened from), up from the bottom on a
 * phone (a bottom sheet, the way every other dialog already opens there).
 *
 * The same Radix Dialog as `components/ui/dialog.tsx` (focus trap, Escape,
 * click outside, one Close button of 48px), only placed at an edge. Its look
 * lives in these classes rather than in globals.css: the slide is a CSS
 * transition from `@starting-style` (Tailwind's `starting:`), so it needs no
 * keyframes of its own.
 */

export const Sheet = DialogPrimitive.Root;
export const SheetClose = DialogPrimitive.Close;

export function SheetContent({
  className,
  children,
  onCloseAutoFocus,
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>) {
  // Esc puts the cursor back on the card (or button) that opened the panel.
  const focusBack = useReturnFocus(onCloseAutoFocus);
  return (
    <DialogPrimitive.Portal>
      <DialogOverlay />
      <DialogPrimitive.Content
        className={cn(
          "fixed z-50 flex flex-col border-border bg-surface shadow-xl outline-none",
          // Phone: a bottom sheet, rounded on top, clear of the home bar.
          "inset-x-0 bottom-0 max-h-[92dvh] rounded-t-[20px] border-t pb-[env(safe-area-inset-bottom)]",
          // From 640px: a full-height panel on the right.
          "sm:inset-y-0 sm:left-auto sm:max-h-none sm:w-[min(30rem,100vw)] sm:rounded-none sm:border-l sm:border-t-0 sm:pb-0",
          // Slides in; leaves at once (closing is a navigation, and a lingering panel reads as stuck).
          "translate-x-0 translate-y-0 transition-[translate] duration-200 ease-out motion-reduce:transition-none",
          "starting:translate-y-full sm:starting:translate-x-full sm:starting:translate-y-0",
          className,
        )}
        {...props}
        onCloseAutoFocus={focusBack.onCloseAutoFocus}
      >
        <RememberOpener onOpen={focusBack.remember} />
        {children}
        <DialogPrimitive.Close className="absolute right-2.5 top-2.5 flex size-9 items-center justify-center rounded-full text-muted-foreground pointer-coarse:size-12 transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 sm:right-3 sm:top-3">
          <X aria-hidden className="size-[18px]" />
          <span className="sr-only">Close</span>
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function SheetTitle({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      className={cn("text-lead font-semibold leading-snug tracking-[-0.01em] text-foreground", className)}
      {...props}
    />
  );
}

export function SheetDescription({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>) {
  return <DialogPrimitive.Description className={cn("text-label text-muted-foreground", className)} {...props} />;
}
