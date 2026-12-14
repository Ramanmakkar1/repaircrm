"use client";

import "./landing.css";

import { manrope } from "@/components/landing/fonts";
import { SiteFooter } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/hero/navbar";
import { AiAssistantSection } from "./ai-assistant-section";
import { CustomerShowcase } from "./customer-showcase";
import { BenchSection } from "./bench-section";
import { FaqCtaFooter } from "./faq-cta-footer";
import { HeroSection } from "./hero-section";
import { ScreenExplorer } from "./screen-explorer";
import { TrustPricingSection } from "./trust-pricing-section";
import { TwoModeShowcase } from "./two-mode-showcase";

/**
 * The public home page. It opens on the dark 3D stage under the website's
 * one header (the same bar as every other public page, light words over the
 * stage) and ends on the website's one footer.
 */
export function LandingHomeClient({ year }: { year: number }) {
  return (
    <div className={`${manrope.className} ${manrope.variable} lp-root min-h-screen w-full`} data-lp-theme="light">
      <a
        href="#main"
        className="lp-skip-link sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-[10px] focus:px-4 focus:py-2"
      >
        Skip to content
      </a>

      <header className="contents">
        <Navbar tone="stage" />
      </header>

      <main id="main">
        <HeroSection />
        <BenchSection />
        <TwoModeShowcase />
        <ScreenExplorer />
        <CustomerShowcase />
        <AiAssistantSection />
        <TrustPricingSection />
        <FaqCtaFooter />
      </main>

      <SiteFooter year={year} />
    </div>
  );
}
