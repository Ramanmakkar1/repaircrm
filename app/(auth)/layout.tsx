import type { ReactNode } from "react";
import { Check } from "lucide-react";

import { PublicSite } from "@/components/public/public-site";
import { Sprite, StageFloor, StageParallax } from "@/components/stage/stage";

import { AuthFrame } from "./auth-frame";

/**
 * The sign-in family (sign in, create a shop, email code, forgot / reset /
 * change password, two-step code): one calm card inside the public site's
 * header and footer, which also carry Privacy and Terms, because every one of
 * these screens takes personal details.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <PublicSite>
      <div className="w-full px-4 pt-6 pb-14 sm:px-8 sm:pt-10 sm:pb-20 short-laptop:pt-3">
        <AuthFrame aside={<SignupBenefits />}>{children}</AuthFrame>
      </div>
    </PublicSite>
  );
}

const BENEFITS = [
  "Check in a repair, track it on the bench and hand it back",
  "Sell at the counter, send invoices and keep stock counts",
  "Customers check their own repair status online",
  "Works on a phone, a counter tablet or a desktop",
] as const;

/** What a new shop gets, on a small 3D stage beside the create-a-shop form on wide screens. */
function SignupBenefits() {
  return (
    <StageParallax className="auth-stage">
      <StageFloor />
      <Sprite name="screws" depth={0.4} delay={2} className="right-[8%] top-[8%] w-[48px]" sizes="48px" />
      <div className="relative z-10">
        <p className="text-sm font-semibold text-[#93c5fd]">Free during early access</p>
        <h2 className="rh-stage-title mt-3 text-[2.1rem] leading-[1.12]">Your whole repair counter in one place.</h2>
        <ul className="mt-6 space-y-3.5">
          {BENEFITS.map((line) => (
            <li key={line} className="rh-stage-lede flex items-start gap-3 text-base leading-relaxed">
              <span className="mt-1 flex size-5 shrink-0 items-center justify-center rounded-full bg-[#2563eb]/30 text-[#bfdbfe]">
                <Check aria-hidden className="size-3.5" strokeWidth={3} />
              </span>
              {line}
            </li>
          ))}
        </ul>
        <div className="relative mx-auto mt-6 aspect-[1/1] w-[46%] short-laptop:hidden">
          <Sprite name="toolbox" depth={0.6} className="inset-x-0 top-0 w-full" sizes="280px" />
        </div>
      </div>
    </StageParallax>
  );
}
