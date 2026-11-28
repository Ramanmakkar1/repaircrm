"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Moon, Plus, Sun } from "lucide-react";

import { HomeBrandLogo } from "./brand-logo";
import {
  FAQ_ITEMS,
  FOOTER_COLUMNS,
  THEME_OPTIONS,
  type PreviewTheme,
} from "./data";

export function FaqCtaFooter({
  year,
  theme,
  onThemeChange,
}: {
  year: number;
  theme: PreviewTheme;
  onThemeChange: (next: PreviewTheme) => void;
}) {
  const [openFaqId, setOpenFaqId] = useState<string | null>(FAQ_ITEMS[0].id);
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const radioRefs = useRef<Partial<Record<PreviewTheme, HTMLButtonElement | null>>>({});

  const handleThemeKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number,
  ) => {
    let nextIdx = idx;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      nextIdx = (idx + 1) % THEME_OPTIONS.length;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      nextIdx = (idx - 1 + THEME_OPTIONS.length) % THEME_OPTIONS.length;
    } else if (e.key === "Home") {
      nextIdx = 0;
    } else if (e.key === "End") {
      nextIdx = THEME_OPTIONS.length - 1;
    } else {
      return;
    }
    e.preventDefault();
    const nextTheme = THEME_OPTIONS[nextIdx].id;
    onThemeChange(nextTheme);
    radioRefs.current[nextTheme]?.focus();
  };

  const handleCtaSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      e.preventDefault();
      setEmailError("Enter a valid shop email address to continue.");
      return;
    }
    setEmailError(null);
  };

  const handleAnchorClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string,
  ) => {
    if (!href.startsWith("#")) return;
    e.preventDefault();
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
    <>
      {/* Working Accordion FAQ */}
      <section
        id="faq"
        aria-labelledby="faq-heading"
        className="scroll-mt-24 border-y py-20 sm:py-24"
        style={{
          backgroundColor: "var(--lp-surface)",
          borderColor: "var(--lp-border)",
        }}
      >
        <div className="lp-container">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-4">
              <h2
                id="faq-heading"
                className="font-extrabold tracking-[-0.03em]"
                style={{
                  fontSize: "clamp(1.85rem, 3.2vw, 2.55rem)",
                  lineHeight: 1.12,
                  color: "var(--lp-ink)",
                }}
              >
                Common questions
              </h2>
              <p
                className="mt-4 text-[16px] leading-[1.6]"
                style={{ color: "var(--lp-muted)" }}
              >
                Straight answers about counter tablets, technician privacy,
                imports, and early access.
              </p>
              <p
                className="mt-5 text-[15px]"
                style={{ color: "var(--lp-muted)" }}
              >
                Need something specific?{" "}
                <a
                  href="mailto:support@repairshelper.com"
                  className="font-semibold underline underline-offset-4"
                  style={{ color: "var(--lp-accent-ink)" }}
                >
                  support@repairshelper.com
                </a>
              </p>
            </div>

            <div className="space-y-3 lg:col-span-8">
              {FAQ_ITEMS.map((item) => {
                const isOpen = openFaqId === item.id;
                return (
                  <div
                    key={item.id}
                    className="lp-card overflow-hidden transition-colors duration-150"
                    style={{
                      borderColor: isOpen
                        ? "var(--lp-border-strong)"
                        : "var(--lp-border)",
                    }}
                  >
                    <h3>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={`lp-faq-panel-${item.id}`}
                        onClick={() =>
                          setOpenFaqId((prev) =>
                            prev === item.id ? null : item.id,
                          )
                        }
                        className="flex min-h-[62px] w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left text-[16.5px] font-bold tracking-[-0.015em] sm:px-6"
                        style={{ color: "var(--lp-ink)" }}
                      >
                        <span>{item.q}</span>
                        <span
                          aria-hidden="true"
                          className="lp-faq-icon inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                          style={{
                            backgroundColor: isOpen
                              ? "var(--lp-accent-soft)"
                              : "var(--lp-surface)",
                            color: isOpen
                              ? "var(--lp-accent-ink)"
                              : "var(--lp-muted)",
                            transform: isOpen ? "rotate(45deg)" : "rotate(0deg)",
                          }}
                        >
                          <Plus className="h-4 w-4" />
                        </span>
                      </button>
                    </h3>

                    <div
                      id={`lp-faq-panel-${item.id}`}
                      className="lp-accordion-body"
                      data-open={isOpen ? "true" : "false"}
                      aria-hidden={!isOpen}
                    >
                      <div className="lp-accordion-inner">
                        <p
                          className="px-5 pb-5 text-[15.5px] leading-[1.65] sm:px-6"
                          style={{ color: "var(--lp-muted)" }}
                        >
                          {item.a}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA Band */}
      <section aria-labelledby="final-cta-heading" className="py-20 sm:py-24">
        <div className="lp-container">
          <div
            className="lp-card mx-auto max-w-[960px] p-8 text-center sm:p-12 lg:p-14"
            style={{ backgroundColor: "var(--lp-surface)" }}
          >
            <h2
              id="final-cta-heading"
              className="mx-auto max-w-[600px] font-extrabold tracking-[-0.03em]"
              style={{
                fontSize: "clamp(1.85rem, 3.5vw, 2.75rem)",
                lineHeight: 1.12,
                color: "var(--lp-ink)",
              }}
            >
              Ready for a calmer repair counter?
            </h2>
            <p
              className="mx-auto mt-4 max-w-[540px] text-[16.5px] leading-[1.6]"
              style={{ color: "var(--lp-muted)" }}
            >
              Create your Repairs helper workspace in under a minute. Free
              during early access with zero setup fees.
            </p>

            <form
              action="/signup"
              method="get"
              onSubmit={handleCtaSubmit}
              noValidate
              className="mx-auto mt-8 max-w-[480px]"
            >
              <div className="flex flex-col gap-3 sm:flex-row">
                <label htmlFor="lp-cta-email" className="sr-only">
                  Shop email address
                </label>
                <input
                  id="lp-cta-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (emailError) setEmailError(null);
                  }}
                  placeholder="owner@yourrepairshop.com"
                  className="lp-input min-h-[48px] flex-1 rounded-[12px] border px-4 text-[15.5px] outline-none transition-colors duration-150"
                  style={{
                    backgroundColor: "var(--lp-card)",
                    borderColor: emailError
                      ? "var(--lp-red-fg)"
                      : "var(--lp-border-strong)",
                    color: "var(--lp-ink)",
                  }}
                />
                <button type="submit" className="lp-btn-primary shrink-0">
                  Start free
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              {emailError ? (
                <p
                  role="alert"
                  className="mt-2.5 text-left text-[13.5px] font-medium"
                  style={{ color: "var(--lp-red-fg)" }}
                >
                  {emailError}
                </p>
              ) : (
                <p
                  className="mt-3 text-[13.5px]"
                  style={{ color: "var(--lp-faint)" }}
                >
                  No credit card needed · Works on iPad, Android tablet, phone
                  &amp; desktop
                </p>
              )}
            </form>
          </div>
        </div>
      </section>

      {/* Compact 4-Column Footer with Light / Dark Toggle */}
      <footer
        className="border-t py-14 sm:py-16"
        style={{
          backgroundColor: "var(--lp-bg)",
          borderColor: "var(--lp-border)",
        }}
      >
        <div className="lp-container">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            {/* Brand summary */}
            <div className="lg:col-span-4">
              <HomeBrandLogo size="sm" />
              <p
                className="mt-4 max-w-[290px] text-[14.5px] leading-[1.6]"
                style={{ color: "var(--lp-muted)" }}
              >
                Clean repair tickets, counter POS, live parts stock, and
                customer self-service for independent electronics repair shops.
              </p>
              <p
                className="mt-3 text-[13px]"
                style={{ color: "var(--lp-faint)" }}
              >
                Built by Town Media Labs · Edmonton, Alberta
              </p>
            </div>

            {/* 4 link columns */}
            <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:col-span-8">
              {FOOTER_COLUMNS.map((col) => (
                <nav
                  key={col.title}
                  aria-label={`Footer ${col.title.toLowerCase()}`}
                >
                  <h3
                    className="text-[13.5px] font-bold"
                    style={{ color: "var(--lp-ink)" }}
                  >
                    {col.title}
                  </h3>
                  <ul className="mt-3.5 space-y-2.5 text-[14px]">
                    {col.links.map((link) => (
                      <li key={link.label}>
                        {link.href.startsWith("#") ? (
                          <a
                            href={link.href}
                            onClick={(e) => handleAnchorClick(e, link.href)}
                            className="lp-footer-link underline-offset-4 hover:underline"
                          >
                            {link.label}
                          </a>
                        ) : (
                          <Link
                            href={link.href}
                            className="lp-footer-link underline-offset-4 hover:underline"
                          >
                            {link.label}
                          </Link>
                        )}
                      </li>
                    ))}
                  </ul>
                </nav>
              ))}
            </div>
          </div>

          {/* Bottom bar + Light / Dark Toggle */}
          <div
            className="mt-12 flex flex-col items-start justify-between gap-5 border-t pt-7 sm:flex-row sm:items-center"
            style={{ borderColor: "var(--lp-border)" }}
          >
            <p className="text-[13.5px]" style={{ color: "var(--lp-faint)" }}>
              © {year} Repairs helper · Town Media Labs, Edmonton, Alberta
            </p>

            {/* Clean Light / Dark Toggle */}
            <div
              role="radiogroup"
              aria-label="Color theme"
              className="inline-flex items-center gap-1 rounded-[12px] border p-1"
              style={{
                backgroundColor: "var(--lp-surface)",
                borderColor: "var(--lp-border)",
              }}
            >
              {THEME_OPTIONS.map((opt, idx) => {
                const active = theme === opt.id;
                const Icon = opt.id === "light" ? Sun : Moon;
                return (
                  <button
                    key={opt.id}
                    ref={(el) => {
                      radioRefs.current[opt.id] = el;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    tabIndex={active ? 0 : -1}
                    onClick={() => onThemeChange(opt.id)}
                    onKeyDown={(e) => handleThemeKeyDown(e, idx)}
                    className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[9px] px-3.5 text-[13px] font-semibold transition-colors duration-150"
                    style={{
                      backgroundColor: active ? "var(--lp-card)" : "transparent",
                      color: active ? "var(--lp-ink)" : "var(--lp-muted)",
                      boxShadow: active ? "var(--lp-shadow-tab)" : "none",
                    }}
                  >
                    <Icon
                      className="h-3.5 w-3.5"
                      style={{
                        color: active ? "var(--lp-accent)" : "var(--lp-faint)",
                      }}
                      aria-hidden="true"
                    />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
