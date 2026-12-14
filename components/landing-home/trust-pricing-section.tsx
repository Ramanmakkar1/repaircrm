import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Database,
  EyeOff,
  KeyRound,
  ShieldCheck,
} from "lucide-react";

import { PRICING_CHECKLIST, SECURITY_CARDS } from "./data";

const SECURITY_ICONS = {
  "hide-money": EyeOff,
  "pin-switch": KeyRound,
  "two-factor": ShieldCheck,
  "data-yours": Database,
} as const;

export function TrustPricingSection() {
  return (
    <section
      aria-labelledby="security-heading"
      className="py-20 sm:py-24 lg:py-28"
    >
      <div className="lp-container">
        {/* Trust & Security 4 mini-cards */}
        <div className="mx-auto max-w-[660px] text-center">
          <h2
            id="security-heading"
            className="font-extrabold tracking-[-0.03em]"
            style={{
              fontSize: "clamp(1.9rem, 3.4vw, 2.7rem)",
              lineHeight: 1.12,
              color: "var(--lp-ink)",
            }}
          >
            Built for shared shop tablets and strict owner privacy.
          </h2>
          <p
            className="mt-4 text-[16.5px] leading-[1.6]"
            style={{ color: "var(--lp-muted)" }}
          >
            Give every technician the tools they need at the bench while keeping
            financials, sessions, and customer records protected.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
          {SECURITY_CARDS.map((card) => {
            const Icon = SECURITY_ICONS[card.id];
            return (
              <article
                key={card.id}
                className="lp-card lp-card-hover flex flex-col p-6"
              >
                <span
                  className="inline-flex h-10 w-10 items-center justify-center rounded-[12px]"
                  style={{
                    backgroundColor: "var(--lp-accent-soft)",
                    color: "var(--lp-accent-ink)",
                  }}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3
                  className="mt-4 text-lead font-bold tracking-[-0.015em]"
                  style={{ color: "var(--lp-ink)" }}
                >
                  {card.title}
                </h3>
                <p
                  className="mt-2 text-[14.5px] leading-[1.6]"
                  style={{ color: "var(--lp-muted)" }}
                >
                  {card.description}
                </p>
              </article>
            );
          })}
        </div>

        {/* Clean Centered Pricing Card */}
        <div id="pricing" className="mt-20 scroll-mt-24 sm:mt-24">
          <div className="mx-auto max-w-[640px]">
            <div className="lp-card p-7 sm:p-10 lg:p-12">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2
                    className="text-[22px] font-extrabold tracking-[-0.025em] sm:text-title"
                    style={{ color: "var(--lp-ink)" }}
                  >
                    Early Access
                  </h2>
                  <p
                    className="mt-1 text-body"
                    style={{ color: "var(--lp-muted)" }}
                  >
                    Full shop access with no feature gates or per-seat charges.
                  </p>
                </div>
                <span
                  className="inline-flex items-center rounded-full px-3.5 py-1.5 text-label font-bold"
                  style={{
                    backgroundColor: "var(--lp-accent-soft)",
                    color: "var(--lp-accent-ink)",
                  }}
                >
                  Open now
                </span>
              </div>

              <div
                className="relative mt-7 flex items-baseline gap-2.5 border-y py-6 pr-24 sm:pr-32"
                style={{ borderColor: "var(--lp-border)" }}
              >
                <Image
                  src="/marketing/3d/pricing.webp"
                  alt=""
                  width={546}
                  height={720}
                  sizes="120px"
                  className="pointer-events-none absolute right-0 top-1/2 h-auto w-[84px] -translate-y-1/2 drop-shadow-[0_16px_20px_rgb(15_23_42/0.25)] sm:w-[112px]"
                />
                <span
                  className="lp-nums font-extrabold leading-none tracking-[-0.04em]"
                  style={{
                    fontSize: "clamp(3.25rem, 7vw, 4.5rem)",
                    color: "var(--lp-ink)",
                  }}
                >
                  $0
                </span>
                <span
                  className="text-[16px] font-semibold"
                  style={{ color: "var(--lp-muted)" }}
                >
                  / month during early access
                </span>
              </div>

              <ul className="mt-7 space-y-3.5">
                {PRICING_CHECKLIST.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-3 text-body leading-[1.55]"
                    style={{ color: "var(--lp-ink)" }}
                  >
                    <span
                      className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: "var(--lp-accent-soft)",
                        color: "var(--lp-accent-ink)",
                      }}
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-9 flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
                <Link
                  href="/signup"
                  className="lp-btn-primary w-full sm:w-auto sm:min-w-[200px]"
                >
                  Start free
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <p
                  className="text-[14px] font-medium"
                  style={{ color: "var(--lp-faint)" }}
                >
                  No credit card needed · Export CSV anytime
                </p>
              </div>

              <p
                className="mt-6 border-t pt-5 text-center text-label leading-[1.6]"
                style={{
                  borderColor: "var(--lp-border)",
                  color: "var(--lp-muted)",
                }}
              >
                Built and hosted in Alberta, Canada by Town Media Labs. Connect
                your own Stripe, Square, email/SMS, or AI provider whenever
                you&apos;re ready.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
