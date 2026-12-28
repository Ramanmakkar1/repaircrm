"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "./cn";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;
export const DialogPortal = DialogPrimitive.Portal;

export function DialogOverlay({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      className={cn(
        "rf-overlay fixed inset-0 z-50 bg-overlay backdrop-blur-[2px]",
        className,
      )}
      {...props}
    />
  );
}

/** What had focus when a dialog opened, and where to go if that is gone by the time it closes. */
type Opener = { element: HTMLElement; fallback: HTMLElement | null };

/**
 * An item in a menu or a pop-out panel is usually gone (or hidden) once the
 * dialog it opened is up, so it carries the button that opened its menu as a
 * fallback ("More" → Delete → Esc lands on "More"): the nearest control whose
 * `aria-controls` names a box around it. A menu that stays open behind the
 * dialog gets its item back instead.
 */
function openerOf(active: Element | null): Opener | null {
  if (!(active instanceof HTMLElement) || active === document.body) return null;
  let fallback: HTMLElement | null = null;
  for (let box = active.parentElement; box && box !== document.body && !fallback; box = box.parentElement) {
    if (!box.id) continue;
    const control = document.querySelector<HTMLElement>(`[aria-controls="${CSS.escape(box.id)}"]`);
    if (control && !box.contains(control)) fallback = control;
  }
  return { element: active, fallback };
}

/** Still on the page and drawn (a `hidden` panel's button cannot take focus). */
function canTakeFocus(element: HTMLElement | null | undefined): element is HTMLElement {
  return Boolean(element?.isConnected && element.getClientRects().length > 0);
}

/**
 * Closing a dialog (Esc, Close, a click outside) puts the cursor back on
 * whatever opened it, without scrolling the page.
 *
 * Radix does that only for a `<DialogTrigger>`. Most dialogs here open from
 * state instead (a row's button, a menu item, Ctrl-K, the Repairs board's
 * `?open=`), and for those focus fell to <body>: the next Tab started from the
 * top of the page and a barcode gun typed into nothing. A caller's own
 * `onCloseAutoFocus` runs first, and if it calls `preventDefault()` it wins.
 *
 *   const focusBack = useReturnFocus(props.onCloseAutoFocus);
 *   <DialogPrimitive.Content onCloseAutoFocus={focusBack.onCloseAutoFocus}>
 *     <RememberOpener onOpen={focusBack.remember} />
 */
export function useReturnFocus(onCloseAutoFocus?: (event: Event) => void) {
  const opener = React.useRef<Opener | null>(null);
  const leaving = React.useRef(false);
  const remember = React.useCallback((next: Opener | null) => {
    opener.current = next;
  }, []);
  /** Call before a close that goes to another screen: that screen decides its own focus. */
  const leaveFocus = React.useCallback(() => {
    leaving.current = true;
  }, []);
  const onClose = React.useCallback(
    (event: Event) => {
      onCloseAutoFocus?.(event);
      const element = [opener.current?.element, opener.current?.fallback].find(canTakeFocus);
      opener.current = null;
      if (leaving.current) {
        leaving.current = false;
        event.preventDefault();
        return;
      }
      // No opener on file (a dialog open on arrival): Radix's own rule stands.
      if (event.defaultPrevented || !element) return;
      event.preventDefault();
      element.focus({ preventScroll: true });
    },
    [onCloseAutoFocus],
  );
  return { remember, leaveFocus, onCloseAutoFocus: onClose };
}

/** Rendered first inside a dialog's content; notes what had focus before the dialog took it. */
export function RememberOpener({ onOpen }: { onOpen: (opener: Opener | null) => void }) {
  // Read while rendering: by the time effects run, an `autoFocus` field inside
  // the dialog has already moved the focus.
  const [opener] = React.useState(() => (typeof document === "undefined" ? null : openerOf(document.activeElement)));
  React.useEffect(() => onOpen(opener), [onOpen, opener]);
  return null;
}

export function DialogContent({
  className,
  children,
  onCloseAutoFocus,
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>) {
  const focusBack = useReturnFocus(onCloseAutoFocus);
  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        className={cn(
          "rf-dialog-content fixed left-1/2 top-1/2 z-50 grid w-full max-w-md -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl border border-border bg-surface p-5 shadow-xl outline-none",
          className,
        )}
        {...props}
        onCloseAutoFocus={focusBack.onCloseAutoFocus}
      >
        <RememberOpener onOpen={focusBack.remember} />
        {children}
        {/* 48px everywhere: a finger on a counter tablet is the same size as one on a phone. */}
        <DialogPrimitive.Close className="absolute right-2.5 top-2.5 flex size-9 items-center justify-center rounded-full text-muted-foreground pointer-coarse:size-12 transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 sm:right-3 sm:top-3">
          <X aria-hidden className="size-[18px]" />
          <span className="sr-only">Close</span>
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

export function DialogHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex flex-col gap-1 pr-12", className)} {...props} />;
}

export function DialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      // On a phone it stays at the foot of the sheet while a long form scrolls (globals.css).
      data-slot="dialog-footer"
      className={cn("flex items-center justify-end gap-2.5 pt-1", className)}
      {...props}
    />
  );
}

export function DialogTitle({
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

export function DialogDescription({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      className={cn("text-[14.5px] leading-snug text-muted-foreground", className)}
      {...props}
    />
  );
}
