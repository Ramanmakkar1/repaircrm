"use client";

import Link from "next/link";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Plus,
  Receipt,
  Search,
  ShoppingBag,
  Sparkles,
  Wrench,
} from "lucide-react";

import { HERO_COUNTER_ROWS, HERO_TRUST_POINTS } from "./data";

function statusVars(tone: "green" | "amber" | "violet" | "blue") {
  switch (tone) {
    case "green":
      return { bg: "var(--lp-green-bg)", fg: "var(--lp-green-fg)" };
    case "amber":
      return { bg: "var(--lp-amber-bg)", fg: "var(--lp-amber-fg)" };
    case "violet":
      return { bg: "var(--lp-violet-bg)", fg: "var(--lp-violet-fg)" };
    case "blue":
      return { bg: "var(--lp-blue-bg)", fg: "var(--lp-blue-fg)" };
  }
}

export function HeroSection() {
  const scrollToExplorer = () => {
    const el = document.getElementById("explorer");
    if (!el) return;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    el.scrollIntoView({
      behavior: reduced ? "auto" : "smooth",
      block: "start",
    });
  };

  return (
    <section
      id="top"
      className="lp-hero-bg relative pb-16 pt-12 sm:pb-24 sm:pt-16 lg:pb-28 lg:pt-20"
    >
      <div className="lp-container">
        {/* Copy block */}
        <div className="mx-auto max-w-[780px] text-center">
          <h1
            className="lp-rise font-extrabold tracking-[-0.038em]"
            style={{
              fontSize: "clamp(2.45rem, 5.4vw, 4.15rem)",
              lineHeight: 1.06,
              color: "var(--lp-ink)",
            }}
          >
            Run your repair counter on one clean system.
          </h1>

          <p
            className="lp-rise lp-delay-1 mx-auto mt-5 max-w-[610px] text-[17px] leading-[1.6] sm:text-[18px]"
            style={{ color: "var(--lp-muted)" }}
          >
            Check in devices in seconds, track every part on the bench, and let
            customers approve quotes and pay right from their phone.
          </p>

          {/* CTA row */}
          <div className="lp-rise lp-delay-2 mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/signup" className="lp-btn-primary w-full sm:w-auto">
              Start free
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={scrollToExplorer}
              className="lp-btn-secondary w-full sm:w-auto"
            >
              See the screens
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* 4 inline trust points */}
          <ul
            aria-label="Key product highlights"
            className="lp-rise lp-delay-3 mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[14.5px] font-medium"
            style={{ color: "var(--lp-muted)" }}
          >
            {HERO_TRUST_POINTS.map((point) => (
              <li key={point} className="inline-flex items-center gap-1.5">
                <Check
                  className="h-4 w-4 shrink-0"
                  style={{ color: "var(--lp-accent)" }}
                  aria-hidden="true"
                />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Layered Visual Stack (CoreHub-inspired) */}
        <div className="mx-auto mt-14 max-w-[1160px] lg:mt-16 lg:pb-32 xl:pb-28">
          {/* Tablet + anchored floating cards wrapper so overlap stays exact from 1024px to 1440px+ */}
          <div className="relative mx-auto max-w-[820px] lg:max-w-[604px] xl:max-w-[700px]">
            {/* Center: Tablet mockup of /counter */}
            <div
              className="lp-rise lp-delay-2 relative rounded-[26px] border-[6px] p-1 sm:rounded-[30px] sm:border-[8px]"
              style={{
                backgroundColor: "var(--lp-bezel)",
                borderColor: "var(--lp-bezel-border)",
                boxShadow: "var(--lp-shadow-tablet)",
              }}
              aria-label="Preview of the Repairs helper Counter screen on a tablet"
            >
            <div
              className="overflow-hidden rounded-[20px] border"
              style={{
                backgroundColor: "var(--lp-card)",
                borderColor: "var(--lp-border)",
              }}
            >
              {/* Tablet app topbar */}
              <div
                className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-6"
                style={{
                  backgroundColor: "var(--lp-surface)",
                  borderColor: "var(--lp-border)",
                }}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="inline-flex h-7 w-7 items-center justify-center rounded-[8px]"
                    style={{
                      backgroundColor: "var(--lp-accent)",
                      color: "var(--lp-accent-fg)",
                    }}
                  >
                    <Wrench className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="text-left">
                    <div
                      className="text-[13.5px] font-bold leading-tight"
                      style={{ color: "var(--lp-ink)" }}
                    >
                      Counter · Easy Mode
                    </div>
                    <div
                      className="text-[12px] leading-tight"
                      style={{ color: "var(--lp-faint)" }}
                    >
                      Northside Mobile &amp; PC · /counter
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className="hidden items-center gap-1.5 rounded-[10px] border px-3 py-1.5 text-[12.5px] sm:inline-flex lg:hidden xl:inline-flex"
                    style={{
                      backgroundColor: "var(--lp-card)",
                      borderColor: "var(--lp-border)",
                      color: "var(--lp-faint)",
                    }}
                  >
                    <Search className="h-3.5 w-3.5" aria-hidden="true" />
                    Search tickets, IMEI...
                  </span>
                  <span
                    className="inline-flex items-center gap-1 rounded-[10px] px-3 py-1.5 text-[12.5px] font-semibold"
                    style={{
                      backgroundColor: "var(--lp-accent)",
                      color: "var(--lp-accent-fg)",
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    New repair
                  </span>
                  <span
                    className="hidden items-center gap-1 rounded-[10px] border px-2.5 py-1.5 text-[12.5px] font-semibold sm:inline-flex"
                    style={{
                      backgroundColor: "var(--lp-card)",
                      borderColor: "var(--lp-border)",
                      color: "var(--lp-ink)",
                    }}
                  >
                    <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                    Quick sale
                  </span>
                </div>
              </div>

              {/* Tablet counter body */}
              <div className="p-4 sm:p-5 xl:p-6">
                {/* 4 counter status tiles */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-2.5 xl:gap-3">
                  {[
                    { label: "Checked in", count: "4", tone: "blue" as const },
                    { label: "On bench", count: "6", tone: "amber" as const },
                    {
                      label: "Waiting parts",
                      count: "2",
                      tone: "violet" as const,
                    },
                    {
                      label: "Ready pickup",
                      count: "5",
                      tone: "green" as const,
                    },
                  ].map((stat) => {
                    const c = statusVars(stat.tone);
                    return (
                      <div
                        key={stat.label}
                        className="rounded-[14px] border p-2.5 text-left xl:p-3"
                        style={{
                          backgroundColor: "var(--lp-card-subtle)",
                          borderColor: "var(--lp-border)",
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="text-[12.5px] font-medium"
                            style={{ color: "var(--lp-muted)" }}
                          >
                            {stat.label}
                          </span>
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: c.fg }}
                            aria-hidden="true"
                          />
                        </div>
                        <div
                          className="lp-nums mt-1.5 text-[24px] font-bold leading-none tracking-[-0.03em]"
                          style={{ color: "var(--lp-ink)" }}
                        >
                          {stat.count}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Live repair queue */}
                <div
                  className="mt-4 overflow-hidden rounded-[14px] border"
                  style={{ borderColor: "var(--lp-border)" }}
                >
                  <div
                    className="flex items-center justify-between border-b px-4 py-2.5 text-[12.5px] font-semibold"
                    style={{
                      backgroundColor: "var(--lp-surface)",
                      borderColor: "var(--lp-border)",
                      color: "var(--lp-muted)",
                    }}
                  >
                    <span>Active counter queue</span>
                    <span className="lp-nums">17 open tickets</span>
                  </div>
                  <div className="divide-y" style={{ borderColor: "var(--lp-border)" }}>
                    {HERO_COUNTER_ROWS.map((row) => {
                      const c = statusVars(row.tone);
                      return (
                        <div
                          key={row.id}
                          className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-4 py-3 text-left"
                          style={{ backgroundColor: "var(--lp-card)" }}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className="lp-nums text-[12.5px] font-bold"
                                style={{ color: "var(--lp-accent-ink)" }}
                              >
                                {row.id}
                              </span>
                              <span
                                className="text-[14px] font-semibold"
                                style={{ color: "var(--lp-ink)" }}
                              >
                                {row.device}
                              </span>
                              <span
                                className="hidden text-[13px] sm:inline"
                                style={{ color: "var(--lp-faint)" }}
                              >
                                · {row.issue}
                              </span>
                            </div>
                            <div
                              className="mt-0.5 text-[12.5px]"
                              style={{ color: "var(--lp-faint)" }}
                            >
                              {row.customer} · Tech: {row.tech}
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5">
                            <span
                              className="lp-nums hidden text-[12.5px] font-medium sm:inline"
                              style={{ color: "var(--lp-muted)" }}
                            >
                              {row.due}
                            </span>
                            <span
                              className="inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-semibold"
                              style={{ backgroundColor: c.bg, color: c.fg }}
                            >
                              {row.status}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Subtle tablet bottom status bar — gives breathing room for the overlapping cards */}
                <div
                  className="mt-4 hidden items-center justify-between rounded-[12px] border px-4 py-2 text-[12px] font-medium sm:flex"
                  style={{
                    backgroundColor: "var(--lp-surface)",
                    borderColor: "var(--lp-border)",
                    color: "var(--lp-faint)",
                  }}
                >
                  <span>Bench sync live · 3 technicians active</span>
                  <span>Counter PIN enabled · /counter</span>
                </div>
              </div>
            </div>
          </div>

          {/* Floating cards wrapper: anchored to tablet bottom corners on lg+, clean 2-col grid below tablet on smaller screens */}
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:pointer-events-none lg:static lg:mt-0 lg:block">
            {/* Overlapping Phone Mockup: Customer Portal (Quote Approved) */}
            <div className="lp-rise lp-delay-3 lg:pointer-events-auto lg:absolute lg:-bottom-[116px] lg:-left-[186px] lg:z-20 lg:w-[220px] xl:-bottom-[112px] xl:-left-[218px] xl:w-[244px]">
              <div
                className="lp-float-phone rounded-[26px] border-[5px] p-1"
                style={{
                  backgroundColor: "var(--lp-bezel)",
                  borderColor: "var(--lp-bezel-border)",
                  boxShadow: "var(--lp-shadow-float)",
                }}
              >
                <div
                  className="rounded-[20px] p-3 text-left xl:p-3.5"
                  style={{ backgroundColor: "var(--lp-card)" }}
                >
                  {/* Phone speaker notch */}
                  <div className="mx-auto mb-2.5 h-1.5 w-12 rounded-full opacity-20" style={{ backgroundColor: "var(--lp-ink)" }} />
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-[12px] font-bold"
                      style={{ color: "var(--lp-ink)" }}
                    >
                      Customer Portal
                    </span>
                    <span
                      className="lp-nums text-[12px] font-semibold"
                      style={{ color: "var(--lp-faint)" }}
                    >
                      #RH-1048
                    </span>
                  </div>
                  <div
                    className="mt-1.5 text-[14px] font-bold leading-snug xl:text-[14.5px]"
                    style={{ color: "var(--lp-ink)" }}
                  >
                    iPhone 15 Pro Screen
                  </div>

                  {/* Step progress bar */}
                  <div className="mt-2.5 flex items-center gap-1.5">
                    <span
                      className="h-1.5 flex-1 rounded-full"
                      style={{ backgroundColor: "var(--lp-accent)" }}
                    />
                    <span
                      className="h-1.5 flex-1 rounded-full"
                      style={{ backgroundColor: "var(--lp-accent)" }}
                    />
                    <span
                      className="h-1.5 flex-1 rounded-full"
                      style={{ backgroundColor: "var(--lp-green-fg)" }}
                    />
                  </div>
                  <div
                    className="mt-1.5 flex justify-between text-[11px] font-medium xl:text-[11.5px]"
                    style={{ color: "var(--lp-faint)" }}
                  >
                    <span>Checked in</span>
                    <span>Bench</span>
                    <span style={{ color: "var(--lp-green-fg)" }}>Ready</span>
                  </div>

                  {/* Quote approved card */}
                  <div
                    className="mt-3 rounded-[14px] p-2.5 xl:p-3"
                    style={{ backgroundColor: "var(--lp-green-bg)" }}
                  >
                    <div
                      className="flex items-center gap-1.5 text-[12.5px] font-bold xl:text-[13px]"
                      style={{ color: "var(--lp-green-fg)" }}
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Quote approved
                    </div>
                    <div
                      className="lp-nums mt-1 whitespace-nowrap text-[11px] font-medium xl:text-[11.5px]"
                      style={{ color: "var(--lp-green-fg)" }}
                    >
                      $219.00 · Approved 2:14 PM
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Floating Mini Receipt / Ticket Card */}
            <div className="lp-rise lp-delay-4 lg:pointer-events-auto lg:absolute lg:-bottom-[98px] lg:-right-[186px] lg:z-20 lg:w-[224px] xl:-bottom-[88px] xl:-right-[218px] xl:w-[252px]">
              <div
                className="lp-float-ticket rounded-[18px] border p-3.5 text-left xl:p-4"
                style={{
                  backgroundColor: "var(--lp-card)",
                  borderColor: "var(--lp-border-strong)",
                  boxShadow: "var(--lp-shadow-float)",
                }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px]"
                      style={{
                        backgroundColor: "var(--lp-green-bg)",
                        color: "var(--lp-green-fg)",
                      }}
                    >
                      <Receipt className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <div
                        className="text-[13.5px] font-bold leading-snug"
                        style={{ color: "var(--lp-ink)" }}
                      >
                        iPhone 15 Pro Screen Repair
                      </div>
                      <div
                        className="mt-0.5 text-[12.5px] font-semibold"
                        style={{ color: "var(--lp-green-fg)" }}
                      >
                        Ready for pickup · Paid
                      </div>
                    </div>
                  </div>
                </div>

                <div
                  className="mt-3 flex items-center justify-between border-t pt-2.5 text-[12.5px]"
                  style={{
                    borderColor: "var(--lp-border)",
                    color: "var(--lp-muted)",
                  }}
                >
                  <span className="inline-flex items-center gap-1">
                    <Sparkles
                      className="h-3.5 w-3.5"
                      style={{ color: "var(--lp-accent)" }}
                      aria-hidden="true"
                    />
                    Receipt #INV-4092
                  </span>
                  <span
                    className="lp-nums font-bold"
                    style={{ color: "var(--lp-ink)" }}
                  >
                    $219.00
                  </span>
                </div>
              </div>
            </div>
          </div>
          </div>
        </div>
      </div>
    </section>
  );
}
