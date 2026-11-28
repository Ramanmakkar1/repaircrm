"use client";

import "./landing.css";

import { useEffect, useSyncExternalStore } from "react";

import { manrope } from "@/components/landing/fonts";
import { AiAssistantSection } from "./ai-assistant-section";
import { CustomerShowcase } from "./customer-showcase";
import { type PreviewTheme } from "./data";
import { DeviceStrip } from "./device-strip";
import { FaqCtaFooter } from "./faq-cta-footer";
import { HeroSection } from "./hero-section";
import { HomeNavbar } from "./navbar";
import { ScreenExplorer } from "./screen-explorer";
import { TrustPricingSection } from "./trust-pricing-section";
import { TwoModeShowcase } from "./two-mode-showcase";

const STORAGE_KEY = "rh-landing-theme";
const THEME_EVENT = "rh-landing-theme-change";

let fallbackTheme: PreviewTheme = "light";

function normalizeStoredTheme(value: string | null): PreviewTheme | null {
  if (value === "light" || value === "paper") return "light";
  if (value === "dark" || value === "slate" || value === "midnight") {
    return "dark";
  }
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
    // Fall back to in-memory theme when storage is unavailable.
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

function writePreviewTheme(next: PreviewTheme) {
  fallbackTheme = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Ignore storage failures in restricted browsing contexts.
  }
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function LandingHomeClient({ year }: { year: number }) {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getClientThemeSnapshot,
    getServerThemeSnapshot,
  );

  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const prevColorScheme = html.style.colorScheme;
    const prevBodyBg = body.style.backgroundColor;

    html.style.colorScheme = theme;
    body.style.backgroundColor = theme === "dark" ? "#0b1120" : "#ffffff";

    return () => {
      html.style.colorScheme = prevColorScheme;
      body.style.backgroundColor = prevBodyBg;
    };
  }, [theme]);

  return (
    <div
      className={`${manrope.className} ${manrope.variable} lp-root min-h-screen w-full`}
      data-lp-theme={theme}
    >
      <a
        href="#main"
        className="lp-skip-link sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-[10px] focus:px-4 focus:py-2"
      >
        Skip to content
      </a>

      {/* 1. Sticky Navbar */}
      <HomeNavbar theme={theme} onThemeChange={writePreviewTheme} />

      <main id="main">
        {/* 2. Hero Section with Layered Visuals */}
        <HeroSection />

        {/* 3. Device Strip */}
        <DeviceStrip />

        {/* 4. Two-Mode Split Showcase */}
        <TwoModeShowcase />

        {/* 5. Repair Workflow Timeline & App Preview */}
        <ScreenExplorer />

        {/* 6. Customer Self-Service */}
        <CustomerShowcase />

        {/* 7. AI & Voice Shop Assistant */}
        <AiAssistantSection />

        {/* 8. Trust, Security & Simple Pricing */}
        <TrustPricingSection />
      </main>

      {/* 9. Working Accordion FAQ, Final CTA & Compact Footer with Light / Dark Toggle */}
      <FaqCtaFooter
        year={year}
        theme={theme}
        onThemeChange={writePreviewTheme}
      />
    </div>
  );
}
