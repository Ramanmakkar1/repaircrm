"use client";

import { Toaster, toast } from "sonner";
import type { ExternalToast } from "sonner";

/**
 * The app's one toast stack.
 *
 *   - Bottom-right, tucked out of the way: never over a page header, a
 *     title or the controls row. It sits above the round Ask button (the
 *     shell's --rf-dock-space) so it never covers it either.
 *   - On a phone (Sonner's own breakpoint, under 600px) it spans the bottom,
 *     riding above the tab bar and its safe-area inset.
 *   - Big: 16px words, a 48px close button and a 44px Undo (globals.css,
 *     "Toasts").
 *   - Colours from the theme tokens, so Dark mode has dark toasts.
 *   - An error stays until it is closed, and says what to do next. A
 *     "Could not save" that vanishes after four seconds is a problem nobody
 *     saw.
 */

/** Clear of the Ask button bottom-right on tablets and desktops. */
export const TOAST_OFFSET = {
  bottom: "calc(var(--rf-dock-space, 5.25rem) + 4px)",
  right: "20px",
} as const;

/** Above the phone tab bar (4rem) and the home-indicator inset. */
export const TOAST_MOBILE_OFFSET = {
  bottom: "calc(4rem + env(safe-area-inset-bottom) + 12px)",
  left: "12px",
  right: "12px",
} as const;

/** What to do, added under an error that does not already say. */
export function errorNextStep(message: unknown): string {
  const words = typeof message === "string" ? message.toLowerCase() : "";
  return /try again/.test(words)
    ? "If it keeps happening, reload the page."
    : "Try again. If it keeps happening, reload the page.";
}

/** The options every error toast gets unless the caller chose otherwise. */
export function errorToastOptions(message: unknown, data?: ExternalToast): ExternalToast {
  return {
    duration: Number.POSITIVE_INFINITY,
    closeButton: true,
    ...(data?.description === undefined && typeof message === "string" ? { description: errorNextStep(message) } : {}),
    ...data,
  };
}

type ErrorFn = typeof toast.error & { __rfSticky?: true };

/**
 * Every `toast.error(...)` in the app (there are about 150) gets the sticky,
 * says-what-to-do behaviour without touching each call: the error function
 * is wrapped once, here, when the toaster loads. A caller that passes its own
 * duration or description keeps it.
 */
export function makeErrorsSticky(target: { error: ErrorFn } = toast as unknown as { error: ErrorFn }): void {
  if (target.error.__rfSticky) return;
  const original = target.error;
  const sticky: ErrorFn = ((message: Parameters<ErrorFn>[0], data?: ExternalToast) =>
    original(message, errorToastOptions(message, data))) as ErrorFn;
  sticky.__rfSticky = true;
  target.error = sticky;
}

makeErrorsSticky();

export function AppToaster({ theme = "system" }: { theme?: "system" | "light" | "dark" }) {
  return (
    <Toaster
      position="bottom-right"
      offset={TOAST_OFFSET}
      mobileOffset={TOAST_MOBILE_OFFSET}
      theme={theme}
      richColors
      closeButton
      visibleToasts={4}
      toastOptions={{ closeButtonAriaLabel: "Close message" }}
      containerAriaLabel="Messages"
    />
  );
}
