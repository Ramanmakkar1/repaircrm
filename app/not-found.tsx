import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";

import { PublicSite } from "@/components/public/public-site";
import { Sprite, StageFloor, StageParallax } from "@/components/stage/stage";

export const metadata: Metadata = {
  title: "Page not found · Repairs helper",
};

/**
 * Every link that goes nowhere: a mistyped address, an old window sticker, a
 * shop page or check-in desk that is not switched on (those call notFound() so
 * an unused shop link reads exactly like one that never existed).
 *
 * The 3D stage again, with a mended phone, so a dead end still looks like the
 * website. Home is the one main way out; customers hunting for a repair get
 * the portal and staff get Sign in.
 */
export default function NotFound() {
  return (
    <PublicSite tone="stage">
      <StageParallax as="section" aria-labelledby="nf-title" className="public-stage flex flex-1 items-center">
        <StageFloor />
        <Sprite name="screws" depth={0.4} delay={2} className="hidden sm:block sm:left-[8%] sm:top-[22%] sm:w-[64px]" sizes="64px" />
        <Sprite name="screwdriver" depth={0.5} delay={4} rotate={-22} className="hidden md:block md:bottom-[14%] md:left-[12%] md:w-[96px]" sizes="96px" />
        <div className="relative z-10 mx-auto grid w-full max-w-[1080px] items-center gap-6 px-5 sm:px-8 md:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)] md:gap-12">
          <div className="text-center md:text-left">
            <p className="text-label font-semibold uppercase tracking-[0.08em] text-[#93c5fd]">Error 404</p>
            <h1 id="nf-title" className="rh-stage-title mt-3 text-[clamp(2rem,4.4vw,3.25rem)] leading-[1.08]">
              We can&apos;t find that page
            </h1>
            <p className="rh-stage-lede mx-auto mt-4 max-w-[46ch] text-lead leading-relaxed md:mx-0">
              The link may be old or have a typo in it. Pick where you want to go.
            </p>
            <div className="mt-7 flex flex-col items-center gap-2 sm:flex-row sm:flex-wrap md:justify-start">
              <Link href="/" className="rh-stage-btn w-full sm:w-auto">
                Go to the home page
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/portal" className="rh-stage-link">
                Check your repair
              </Link>
              <Link href="/login" className="rh-stage-link">
                Shop staff: sign in
              </Link>
            </div>
          </div>
          <div className="relative mx-auto aspect-square w-full max-w-[180px] sm:max-w-[240px] md:max-w-[340px]">
            <Sprite name="mendedPhone" priority depth={0.6} rotate={-6} className="inset-x-[14%] top-0 w-[72%]" sizes="(min-width: 768px) 260px, 180px" />
          </div>
        </div>
      </StageParallax>
    </PublicSite>
  );
}
