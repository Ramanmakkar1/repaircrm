"use client";

import { useState } from "react";
import { ArrowRight, Plus } from "lucide-react";

import { Sprite, StageFloor, StageParallax } from "@/components/stage/stage";
import { FAQ_ITEMS } from "./data";

export function FaqCtaFooter() {
  const [openFaqId, setOpenFaqId] = useState<string | null>(FAQ_ITEMS[0].id);
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const handleCtaSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    const trimmed = email.trim();
    // Empty is fine (the signup page asks for it); only a mistyped address is stopped here.
    if (trimmed && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      e.preventDefault();
      setEmailError("That email looks incomplete. Check it, or leave it empty and add it on the next page.");
      return;
    }
    setEmailError(null);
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
                className="mt-5 text-body"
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
                          className="px-5 pb-5 text-body leading-[1.65] sm:px-6"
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

      {/* Final CTA: back on the 3D stage, the same prompt bar as the top of the page. */}
      <section aria-labelledby="final-cta-heading" className="py-16 sm:py-24">
        <div className="lp-container">
          <StageParallax className="mx-auto max-w-[1080px] rounded-[28px] px-5 pb-16 pt-14 text-center sm:px-12 sm:pb-24 sm:pt-20">
            <StageFloor />
            <Sprite name="screwdriver" depth={0.5} rotate={-20} className="left-[-18px] top-[18px] w-[70px] sm:left-[4%] sm:top-[16%] sm:w-[110px]" sizes="110px" />
            <Sprite name="phoneOpen" depth={0.6} delay={2} rotate={10} className="bottom-[-10px] right-[-12px] w-[84px] sm:bottom-[10%] sm:right-[5%] sm:w-[140px]" sizes="140px" />
            <Sprite name="chip" depth={0.3} delay={4} className="hidden sm:block sm:bottom-[14%] sm:left-[10%] sm:w-[70px]" sizes="70px" />
            <div className="relative z-10">
              <h2
                id="final-cta-heading"
                className="rh-stage-title mx-auto max-w-[620px]"
                style={{ fontSize: "clamp(1.85rem, 3.5vw, 2.85rem)", lineHeight: 1.1 }}
              >
                Ready for a calmer repair counter?
              </h2>
              <p className="rh-stage-lede mx-auto mt-4 max-w-[540px] text-[16.5px] leading-[1.6]">
                Create your Repairs helper workspace in under a minute. Free
                during early access with zero setup fees.
              </p>

              <form action="/signup" method="get" onSubmit={handleCtaSubmit} noValidate className="mx-auto mt-8 max-w-[500px]">
                <div className="rh-prompt">
                  <label htmlFor="lp-cta-email" className="sr-only">
                    Shop email address
                  </label>
                  <input
                    id="lp-cta-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (emailError) setEmailError(null);
                    }}
                    aria-invalid={emailError ? true : undefined}
                    aria-describedby="lp-cta-hint"
                    placeholder="owner@yourrepairshop.com"
                    className="rh-prompt-input"
                  />
                  <button type="submit" className="rh-stage-btn shrink-0">
                    Start free
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <p
                  id="lp-cta-hint"
                  role={emailError ? "alert" : undefined}
                  className="mt-3 text-label font-medium"
                  style={{ color: emailError ? "#fca5a5" : "var(--stage-faint)" }}
                >
                  {emailError ?? "No credit card needed · Works on iPad, Android tablet, phone & desktop"}
                </p>
              </form>
            </div>
          </StageParallax>
        </div>
      </section>

    </>
  );
}
