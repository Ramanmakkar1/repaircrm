"use client";

import Link from "next/link";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Play,
  Plus,
  Receipt,
  Search,
  ShoppingBag,
  Sparkles,
  Wrench,
} from "lucide-react";

import { Sprite, StageFloor, StageParallax } from "@/components/stage/stage";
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
  return (
    <>
      <StageParallax as="section" id="top" aria-labelledby="hero-title" className="lp-hero-stage">
        <StageFloor />

        {/* Glossy repair objects at different depths, around the words (never under them). */}
        <Sprite name="phoneOpen" priority depth={0.55} delay={1} rotate={-8} className="left-[-30px] top-[76px] w-[92px] sm:left-[2%] sm:top-[13%] sm:w-[118px] lg:w-[140px] xl:left-[4%] xl:w-[170px]" sizes="(min-width: 1280px) 170px, 140px" />
        <Sprite name="laptop" priority depth={0.45} delay={3} className="right-[-46px] top-[84px] w-[132px] sm:right-[1%] sm:top-[12%] sm:w-[150px] lg:w-[190px] xl:right-[3%] xl:w-[250px]" sizes="(min-width: 1280px) 250px, 190px" />
        <Sprite name="controller" depth={0.8} delay={2} rotate={-10} className="bottom-[14px] left-[-30px] w-[124px] sm:bottom-[6%] sm:left-[2%] sm:w-[150px] lg:w-[190px] xl:left-[5%] xl:w-[230px]" sizes="(min-width: 1280px) 230px, 190px" />
        <Sprite name="tablet" depth={0.7} delay={4} rotate={6} className="bottom-[10px] right-[-34px] w-[124px] sm:bottom-[5%] sm:right-[2%] sm:w-[150px] lg:w-[190px] xl:right-[4%] xl:w-[240px]" sizes="(min-width: 1280px) 240px, 190px" />
        <Sprite name="screwdriver" depth={0.35} delay={5} rotate={-24} className="lp-hero-minor hidden md:block md:left-[17%] md:top-[50%] md:w-[96px] lg:w-[110px]" sizes="110px" />
        <Sprite name="chip" depth={0.3} delay={2.5} className="lp-hero-minor hidden md:block md:right-[19%] md:top-[44%] md:w-[70px] lg:w-[84px]" sizes="84px" />
        <Sprite name="battery" depth={0.25} delay={6} rotate={18} className="lp-hero-minor hidden lg:block lg:left-[21%] lg:top-[14%] lg:w-[84px]" sizes="84px" />
        <Sprite name="screws" depth={0.4} delay={1.5} className="hidden md:block md:bottom-[20%] md:right-[22%] md:w-[60px] lg:w-[70px]" sizes="70px" />
        <Sprite name="watch" depth={0.2} delay={3.5} rotate={12} className="hidden xl:block xl:right-[21%] xl:top-[13%] xl:w-[72px]" sizes="72px" />

        <div className="lp-hero-copy lp-container relative z-10 mx-auto flex max-w-[920px] flex-col items-center text-center">
          <p className="rh-stage-pill lp-rise">Free during early access · No credit card</p>
          <h1 id="hero-title" className="lp-hero-h1 rh-stage-title lp-rise lp-delay-1">
            Run your repair counter on one clean system.
          </h1>
          <p className="lp-hero-lede rh-stage-lede lp-rise lp-delay-2 mx-auto max-w-[600px]">
            Check in devices in seconds, track every part on the bench, and let
            customers approve quotes and pay right from their phone.
          </p>

          {/* The prompt bar: the shop's email opens sign-up with it filled in. */}
          <form action="/signup" method="get" className="lp-hero-form rh-prompt lp-rise lp-delay-2 mx-auto max-w-[520px]">
            <label htmlFor="hero-email" className="sr-only">
              Your shop email
            </label>
            <input
              id="hero-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="Your shop email"
              className="rh-prompt-input"
            />
            <button type="submit" className="rh-stage-btn">
              Start free
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>

          <div className="lp-hero-secondary lp-rise lp-delay-3 flex flex-wrap items-center justify-center gap-x-6 gap-y-1">
            <Link href="/demo" className="rh-stage-link">
              <Play className="h-4 w-4" aria-hidden="true" />
              Try the live demo
            </Link>
            <ul aria-label="Key product highlights" className="lp-hero-trust flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-label font-medium" style={{ color: "var(--stage-faint)" }}>
              {HERO_TRUST_POINTS.slice(1).map((point) => (
                <li key={point} className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 shrink-0 text-[#93c5fd]" aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </StageParallax>

      {/* The real counter, rising out of the stage into the page. */}
      <section aria-label="The Counter screen" className="lp-peek relative">
        <div className="lp-container relative">
        <div className="mx-auto max-w-[1160px]">
          {/* Tablet + anchored floating cards wrapper so overlap stays exact from 1024px to 1440px+ */}
          <div className="relative mx-auto max-w-[820px] lg:max-w-[604px] xl:max-w-[700px]">
            {/* Center: Tablet mockup of /counter */}
            <div
              className="relative rounded-[26px] border-[6px] p-1 sm:rounded-[30px] sm:border-[8px]"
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
                      className="text-label font-bold leading-tight"
                      style={{ color: "var(--lp-ink)" }}
                    >
                      Counter · Easy Mode
                    </div>
                    <div
                      className="text-caption leading-tight"
                      style={{ color: "var(--lp-faint)" }}
                    >
                      Northside Mobile &amp; PC · /counter
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className="hidden items-center gap-1.5 rounded-[10px] border px-3 py-1.5 text-caption sm:inline-flex lg:hidden xl:inline-flex"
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
                    className="inline-flex items-center gap-1 rounded-[10px] px-3 py-1.5 text-caption font-semibold"
                    style={{
                      backgroundColor: "var(--lp-accent)",
                      color: "var(--lp-accent-fg)",
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    New repair
                  </span>
                  <span
                    className="hidden items-center gap-1 rounded-[10px] border px-2.5 py-1.5 text-caption font-semibold sm:inline-flex"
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
                            className="text-caption font-medium"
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
                          className="lp-nums mt-1.5 text-title font-bold leading-none tracking-[-0.03em]"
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
                    className="flex items-center justify-between border-b px-4 py-2.5 text-caption font-semibold"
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
                                className="lp-nums text-caption font-bold"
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
                                className="hidden text-label sm:inline"
                                style={{ color: "var(--lp-faint)" }}
                              >
                                · {row.issue}
                              </span>
                            </div>
                            <div
                              className="mt-0.5 text-caption"
                              style={{ color: "var(--lp-faint)" }}
                            >
                              {row.customer} · Tech: {row.tech}
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5">
                            <span
                              className="lp-nums hidden text-caption font-medium sm:inline"
                              style={{ color: "var(--lp-muted)" }}
                            >
                              {row.due}
                            </span>
                            <span
                              className="inline-flex items-center rounded-full px-2.5 py-1 text-caption font-semibold"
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
                  className="mt-4 hidden items-center justify-between rounded-[12px] border px-4 py-2 text-caption font-medium sm:flex"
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
            <div className="lg:pointer-events-auto lg:absolute lg:-bottom-10 lg:-left-[170px] lg:z-20 lg:w-[220px] xl:-left-[200px] xl:w-[244px]">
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
                      className="text-caption font-bold"
                      style={{ color: "var(--lp-ink)" }}
                    >
                      Customer Portal
                    </span>
                    <span
                      className="lp-nums text-caption font-semibold"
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
                      className="flex items-center gap-1.5 text-caption font-bold xl:text-label"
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
            <div className="lg:pointer-events-auto lg:absolute lg:-bottom-8 lg:-right-[170px] lg:z-20 lg:w-[224px] xl:-right-[200px] xl:w-[252px]">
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
                        className="text-label font-bold leading-snug"
                        style={{ color: "var(--lp-ink)" }}
                      >
                        iPhone 15 Pro Screen Repair
                      </div>
                      <div
                        className="mt-0.5 text-caption font-semibold"
                        style={{ color: "var(--lp-green-fg)" }}
                      >
                        Ready for pickup · Paid
                      </div>
                    </div>
                  </div>
                </div>

                <div
                  className="mt-3 flex items-center justify-between border-t pt-2.5 text-caption"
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
    </>
  );
}
