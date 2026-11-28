"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Menu, Moon, Sun, X } from "lucide-react";

import { HomeBrandLogo } from "./brand-logo";
import { NAV_LINKS, type PreviewTheme } from "./data";

export function HomeNavbar({
  theme,
  onThemeChange,
}: {
  theme: PreviewTheme;
  onThemeChange: (next: PreviewTheme) => void;
}) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);

  const isDark = theme === "dark";
  const nextTheme: PreviewTheme = isDark ? "light" : "dark";

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 12);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    const mq = window.matchMedia("(min-width: 1024px)");
    const onMediaChange = (e: MediaQueryListEvent) => {
      if (e.matches) setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    mq.addEventListener("change", onMediaChange);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      mq.removeEventListener("change", onMediaChange);
    };
  }, [mobileOpen]);

  const handleAnchorClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string,
  ) => {
    if (!href.startsWith("#")) {
      setMobileOpen(false);
      return;
    }
    e.preventDefault();
    setMobileOpen(false);
    const target = document.querySelector(href);
    if (target) {
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      target.scrollIntoView({
        behavior: reduced ? "auto" : "smooth",
        block: "start",
      });
    }
  };

  return (
    <header
      className="lp-navbar"
      data-scrolled={scrolled || mobileOpen ? "true" : "false"}
      style={mobileOpen ? { backgroundColor: "var(--lp-bg)" } : undefined}
    >
      <div className="lp-container flex h-[74px] items-center justify-between gap-2 sm:gap-4">
        {/* Left: Logo mark + wordmark */}
        <a
          href="#top"
          onClick={(e) => handleAnchorClick(e, "#top")}
          aria-label="Repairs helper home"
          className="shrink-0 rounded-lg py-1"
        >
          <HomeBrandLogo priority />
        </a>

        {/* Center: 5 navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 lg:flex"
        >
          {NAV_LINKS.map((item) =>
            item.href.startsWith("#") ? (
              <a
                key={item.label}
                href={item.href}
                onClick={(e) => handleAnchorClick(e, item.href)}
                className="lp-nav-link rounded-[10px] px-3.5 py-2 text-[15px] font-medium"
              >
                {item.label}
              </a>
            ) : (
              <Link
                key={item.label}
                href={item.href}
                className="lp-nav-link rounded-[10px] px-3.5 py-2 text-[15px] font-medium"
              >
                {item.label}
              </Link>
            ),
          )}
        </nav>

        {/* Right: Light / Dark toggle + Sign in + Start free */}
        <div className="hidden items-center gap-2.5 lg:flex">
          <button
            type="button"
            onClick={() => onThemeChange(nextTheme)}
            aria-label={isDark ? "Switch to Light theme" : "Switch to Dark theme"}
            aria-pressed={isDark}
            title={isDark ? "Switch to Light theme" : "Switch to Dark theme"}
            className="lp-theme-icon-btn inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-[11px] border"
          >
            {isDark ? (
              <Sun className="h-[18px] w-[18px]" aria-hidden="true" />
            ) : (
              <Moon className="h-[18px] w-[18px]" aria-hidden="true" />
            )}
          </button>

          <Link
            href="/login"
            className="lp-nav-signin rounded-[10px] px-3.5 py-2 text-[15px] font-semibold"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="lp-btn-primary !min-h-[42px] !px-4 !text-[14.5px]"
          >
            Start free
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {/* Mobile controls */}
        <div className="flex items-center gap-2 lg:hidden">
          <button
            type="button"
            onClick={() => onThemeChange(nextTheme)}
            aria-label={isDark ? "Switch to Light theme" : "Switch to Dark theme"}
            aria-pressed={isDark}
            className="lp-theme-icon-btn inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-[11px] border"
          >
            {isDark ? (
              <Sun className="h-[18px] w-[18px]" aria-hidden="true" />
            ) : (
              <Moon className="h-[18px] w-[18px]" aria-hidden="true" />
            )}
          </button>
          <Link
            href="/signup"
            className="lp-btn-primary !min-h-[40px] !px-3.5 !text-[14px]"
          >
            Start free
          </Link>
          <button
            ref={menuButtonRef}
            type="button"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            aria-controls="lp-mobile-drawer"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lp-theme-icon-btn inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-[11px] border"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div
          id="lp-mobile-drawer"
          className="lp-panel-in border-t lg:hidden"
          style={{
            backgroundColor: "var(--lp-bg)",
            borderColor: "var(--lp-border)",
          }}
        >
          <div className="lp-container flex flex-col gap-1 py-4">
            {NAV_LINKS.map((item) =>
              item.href.startsWith("#") ? (
                <a
                  key={item.label}
                  href={item.href}
                  onClick={(e) => handleAnchorClick(e, item.href)}
                  className="flex min-h-[46px] items-center rounded-[12px] px-3 text-[16px] font-medium"
                  style={{ color: "var(--lp-ink)" }}
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[46px] items-center rounded-[12px] px-3 text-[16px] font-medium"
                  style={{ color: "var(--lp-ink)" }}
                >
                  {item.label}
                </Link>
              ),
            )}

            <div
              className="mt-3 flex flex-col gap-2.5 border-t pt-4"
              style={{ borderColor: "var(--lp-border)" }}
            >
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="lp-btn-secondary w-full"
              >
                Sign in
              </Link>
              <Link
                href="/signup"
                onClick={() => setMobileOpen(false)}
                className="lp-btn-primary w-full"
              >
                Start free
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
