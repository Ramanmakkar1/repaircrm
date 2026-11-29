"use client";

import { useSyncExternalStore } from "react";

import type { PreviewTheme } from "@/components/landing-home/data";

/**
 * The landing page's light/dark preference, shared with the homepage through
 * the same storage key and event (moved here unchanged from the old picker).
 */
const STORAGE_KEY = "rh-landing-theme";
const THEME_EVENT = "rh-landing-theme-change";

let fallbackTheme: PreviewTheme = "light";

function normalizeStoredTheme(value: string | null): PreviewTheme | null {
  if (value === "light" || value === "paper") return "light";
  if (value === "dark" || value === "slate" || value === "midnight") return "dark";
  return null;
}

function getClientThemeSnapshot(): PreviewTheme {
  try {
    const saved = normalizeStoredTheme(window.localStorage.getItem(STORAGE_KEY));
    if (saved) {
      fallbackTheme = saved;
      return saved;
    }
  } catch {
    // Ignore restricted storage contexts.
  }
  return fallbackTheme;
}

function getServerThemeSnapshot(): PreviewTheme {
  return "light";
}

function subscribeTheme(onStoreChange: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === STORAGE_KEY) onStoreChange();
  };
  const onCustom = () => onStoreChange();
  window.addEventListener("storage", onStorage);
  window.addEventListener(THEME_EVENT, onCustom);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(THEME_EVENT, onCustom);
  };
}

export function writeLandingTheme(next: PreviewTheme) {
  fallbackTheme = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Ignore storage failures.
  }
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function useLandingTheme(): PreviewTheme {
  return useSyncExternalStore(subscribeTheme, getClientThemeSnapshot, getServerThemeSnapshot);
}
