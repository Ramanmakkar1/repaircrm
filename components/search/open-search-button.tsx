"use client";

import * as React from "react";
import { Search } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";

/** Any screen can open the shell's search sheet with this event (a not-found page, an empty list). */
export const OPEN_SEARCH = "repairs-helper:search-open";

export function openSearch() {
  window.dispatchEvent(new CustomEvent(OPEN_SEARCH));
}

const noSubscription = () => () => {};

/**
 * The search shortcut as this computer's keyboard spells it: ⌘K on a Mac,
 * Ctrl K on the Windows PC most counters run. (CommandPalette answers both.)
 * The server, which cannot know, says Ctrl K; a Mac swaps it in after hydration.
 */
export function useSearchShortcutLabel(): string {
  return React.useSyncExternalStore(
    noSubscription,
    () => (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? "⌘K" : "Ctrl K"),
    () => "Ctrl K",
  );
}

/** A big button that opens the search sheet, for screens where finding something is the way out. */
export function OpenSearchButton({ children = "Search the shop", ...props }: Omit<ButtonProps, "onClick" | "type">) {
  return (
    <Button type="button" size="lg" onClick={openSearch} {...props}>
      <Search aria-hidden />
      {children}
    </Button>
  );
}
