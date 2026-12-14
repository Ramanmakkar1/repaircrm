import "@/components/landing/site.css";

import type { ReactNode } from "react";

import { manrope } from "@/components/landing/fonts";
import { SiteFooter } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/hero/navbar";

/**
 * The frame for every public marketing page: the website's one header and
 * footer (the same pair as the home page and sign in), its typeface and
 * palette. Every page here opens on the 3D stage (PageHero), so the header
 * starts transparent over it.
 */
export function MarketingShell({ children }: { children: ReactNode }) {
  return (
    <div
      id="top"
      className={`${manrope.className} ${manrope.variable} site min-h-screen w-full bg-(--site-page) p-0`}
    >
      <a href="#main" className="site-skip">
        Skip to content
      </a>
      <header className="contents">
        <Navbar tone="stage" />
      </header>
      <main id="main" className="flex flex-col">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
