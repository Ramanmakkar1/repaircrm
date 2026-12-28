"use client";

import { usePathname } from "next/navigation";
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
  bottom: "calc(var(--rf-dock-space, 5.25rem) + var(--rf-pinned, 0px) + 4px)",
  right: "20px",
} as const;

/** Above the phone tab bar and, when the screen has one, the pinned button bar (`--rf-pinned`, globals.css): a message never covers the next step. */
export const TOAST_MOBILE_OFFSET = {
  bottom: "calc(var(--rf-tabbar, 0px) + var(--rf-pinned, 0px) + 12px)",
  left: "12px",
  right: "12px",
} as const;

/**
 * A message that is itself the fix for something typed ("Enter the tax rate as
 * a number, like 8.25.") already says what to do; "reload the page" under it
 * would send the person the wrong way.
 */
const SAYS_WHAT_TO_TYPE = /^(enter|type|pick|choose|fill|give|add|tell|use|keep|write|select)\b/;

/**
 * A refusal that trying again cannot fix: the email is taken, the role may not
 * do it, the amount is over the limit, the record is gone. "Try again. If it
 * keeps happening, reload the page." under "An account with that email already
 * exists." sent people round in circles.
 */
const A_REFUSAL = /\b(already|only|not allowed|isn't allowed|no longer|more than|less than|at least|at most|can't|cannot|must|needs? (a|an|the|to)|not found|doesn't|don't have|isn't|aren't|too (long|short|many|big|large|small))\b/;

/** What to do, added under an error that does not already say; null when the message is the instruction. */
export function errorNextStep(message: unknown): string | null {
  const words = typeof message === "string" ? message.trim().toLowerCase() : "";
  if (SAYS_WHAT_TO_TYPE.test(words)) return null;
  if (A_REFUSAL.test(words) && !/try again/.test(words)) return null;
  return /try again/.test(words)
    ? "If it keeps happening, reload the page."
    : "Try again. If it keeps happening, reload the page.";
}

/** The options every error toast gets unless the caller chose otherwise. */
export function errorToastOptions(message: unknown, data?: ExternalToast): ExternalToast {
  const nextStep = typeof message === "string" ? errorNextStep(message) : null;
  return {
    duration: Number.POSITIVE_INFINITY,
    closeButton: true,
    ...(data?.description === undefined && nextStep ? { description: nextStep } : {}),
    ...data,
  };
}

type ErrorFn = typeof toast.error & { __rfSticky?: true };
type SuccessFn = typeof toast.success & { __rfClearsErrors?: true };
type StickyTarget = {
  error: ErrorFn;
  success?: SuccessFn;
  dismiss?: (id?: string | number) => unknown;
};

/**
 * Every `toast.error(...)` in the app (there are about 150) gets the sticky,
 * says-what-to-do behaviour without touching each call: the error function
 * is wrapped once, here, when the toaster loads. A caller that passes its own
 * duration or description keeps it.
 *
 * Because an error stays until closed, it also has to go once the thing it
 * complained about has worked: "Enter a tax rate between 0 and 100%." still
 * on screen beside "Saved. Tax rate added." reads as if the save failed. A
 * success therefore clears the errors still showing.
 */
export function makeErrorsSticky(target: StickyTarget = toast as unknown as StickyTarget): void {
  if (target.error.__rfSticky) return;
  const showing = new Set<string | number>();
  const original = target.error;
  const sticky: ErrorFn = ((message: Parameters<ErrorFn>[0], data?: ExternalToast) => {
    const id = original(message, errorToastOptions(message, data));
    showing.add(id);
    return id;
  }) as ErrorFn;
  sticky.__rfSticky = true;
  target.error = sticky;

  const success = target.success;
  const dismiss = target.dismiss;
  if (success && dismiss && !success.__rfClearsErrors) {
    const clearing: SuccessFn = ((...args: Parameters<SuccessFn>) => {
      for (const id of showing) dismiss(id);
      showing.clear();
      return success(...args);
    }) as SuccessFn;
    clearing.__rfClearsErrors = true;
    target.success = clearing;
  }
}

makeErrorsSticky();

export function AppToaster({ theme = "system" }: { theme?: "system" | "light" | "dark" }) {
  // On the till the bottom-right corner is the bill's big button (Pay, Hand over,
  // New sale): messages rise from the bottom of the work area instead.
  const path = usePathname();
  const till = path === "/pos" || path === "/tickets/new";
  return (
    <Toaster
      position={till ? "bottom-center" : "bottom-right"}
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
