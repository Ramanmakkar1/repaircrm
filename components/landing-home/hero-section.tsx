"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, Play } from "lucide-react";

import { Sprite, StageFloor, StageParallax } from "@/components/stage/stage";
import { HERO_TRUST_POINTS } from "./data";
import { Reveal } from "./section";
import { SCREENS } from "./visuals";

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

      {/* The real app rising out of the stage: the Home screen on a counter
          tablet, a repair on the phone in front of it. Both are live-app
          screenshots inside Codex-rendered 3D device frames. */}
      <section aria-label="Repairs helper on a counter tablet and a phone" className="lp-peek relative">
        <div className="lp-container relative">
          <Reveal className="lp-peek-stage relative mx-auto max-w-[980px]">
            <Image
              src={SCREENS.counterTablet.src}
              width={SCREENS.counterTablet.w}
              height={SCREENS.counterTablet.h}
              alt={SCREENS.counterTablet.alt}
              sizes="(min-width: 1060px) 980px, 94vw"
              className="lp-peek-tablet h-auto w-full"
            />
            <Image
              src={SCREENS.jobPhone.src}
              width={SCREENS.jobPhone.w}
              height={SCREENS.jobPhone.h}
              alt={SCREENS.jobPhone.alt}
              sizes="(min-width: 1060px) 230px, 24vw"
              className="lp-peek-phone absolute h-auto"
            />
          </Reveal>
        </div>
      </section>
    </>
  );
}
