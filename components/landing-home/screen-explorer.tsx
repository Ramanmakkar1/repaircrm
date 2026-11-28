"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Check } from "lucide-react";

import { STICKY_FEATURES, type StickyFeatureId } from "./data";

function formatStepNumber(index: number): string {
  return String(index + 1).padStart(2, "0");
}

export function ScreenExplorer() {
  const [stage, setStage] = useState<{
    activeId: StickyFeatureId;
    prevId: StickyFeatureId | null;
  }>({
    activeId: STICKY_FEATURES[0].id,
    prevId: null,
  });

  const timelineContainerRef = useRef<HTMLDivElement | null>(null);
  const railTrackRef = useRef<HTMLDivElement | null>(null);
  const stepRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const dotRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const progressLineRef = useRef<HTMLDivElement | null>(null);
  const clickLockRef = useRef<boolean>(false);
  const clickLockTimerRef = useRef<number | null>(null);
  const unlockCleanupRef = useRef<(() => void) | null>(null);

  const activeIndex = Math.max(
    0,
    STICKY_FEATURES.findIndex((item) => item.id === stage.activeId),
  );
  const activeFeature = STICKY_FEATURES[activeIndex] ?? STICKY_FEATURES[0];
  const totalStepsFormatted = formatStepNumber(STICKY_FEATURES.length - 1);

  const clearClickLock = useCallback(() => {
    clickLockRef.current = false;
    if (clickLockTimerRef.current !== null) {
      window.clearTimeout(clickLockTimerRef.current);
      clickLockTimerRef.current = null;
    }
    if (unlockCleanupRef.current) {
      unlockCleanupRef.current();
      unlockCleanupRef.current = null;
    }
  }, []);

  const syncFromScroll = useCallback(() => {
    const viewportAnchor = window.innerHeight * 0.5;
    let bestId: StickyFeatureId = STICKY_FEATURES[0].id;
    let bestDistance = Number.POSITIVE_INFINITY;

    const stepCenters: number[] = [];
    const dotCenters: number[] = [];

    for (const item of STICKY_FEATURES) {
      const el = stepRefs.current[item.id];
      const dot = dotRefs.current[item.id];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;
      const itemCenter = rect.top + rect.height / 2;
      stepCenters.push(itemCenter);
      if (dot) {
        const dotRect = dot.getBoundingClientRect();
        dotCenters.push(dotRect.top + dotRect.height / 2);
      }
      const distance = Math.abs(itemCenter - viewportAnchor);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestId = item.id;
      }
    }

    const container = timelineContainerRef.current;
    const railTrack = railTrackRef.current;
    const progressLine = progressLineRef.current;
    const count = stepCenters.length;

    if (
      container &&
      railTrack &&
      progressLine &&
      count >= 2 &&
      dotCenters.length === count
    ) {
      const containerRect = container.getBoundingClientRect();
      const firstDotY = dotCenters[0];
      const lastDotY = dotCenters[count - 1];
      const railHeight = Math.max(0, lastDotY - firstDotY);

      if (railHeight > 0) {
        railTrack.style.top = `${(firstDotY - containerRect.top).toFixed(2)}px`;
        railTrack.style.height = `${railHeight.toFixed(2)}px`;

        let ratio = 0;
        if (viewportAnchor <= stepCenters[0]) {
          ratio = 0;
        } else if (viewportAnchor >= stepCenters[count - 1]) {
          ratio = 1;
        } else {
          for (let i = 0; i < count - 1; i++) {
            const startY = stepCenters[i];
            const endY = stepCenters[i + 1];
            if (viewportAnchor >= startY && viewportAnchor <= endY) {
              const segSpan = endY - startY;
              const segT = segSpan > 0 ? (viewportAnchor - startY) / segSpan : 0;
              const dotStartRatio = (dotCenters[i] - firstDotY) / railHeight;
              const dotEndRatio = (dotCenters[i + 1] - firstDotY) / railHeight;
              ratio = dotStartRatio + segT * (dotEndRatio - dotStartRatio);
              break;
            }
          }
        }

        const clamped = Math.max(0, Math.min(1, ratio));
        progressLine.style.transform = `scaleY(${clamped.toFixed(4)})`;
      }
    }

    if (clickLockRef.current) return;

    setStage((prev) =>
      prev.activeId === bestId
        ? prev
        : { activeId: bestId, prevId: prev.activeId },
    );
  }, []);

  useEffect(() => {
    let rafId = 0;
    const onScrollOrResize = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        syncFromScroll();
      });
    };

    onScrollOrResize();
    window.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", onScrollOrResize, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (
      typeof ResizeObserver !== "undefined" &&
      timelineContainerRef.current
    ) {
      resizeObserver = new ResizeObserver(onScrollOrResize);
      resizeObserver.observe(timelineContainerRef.current);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      clearClickLock();
      resizeObserver?.disconnect();
      window.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, [clearClickLock, syncFromScroll]);

  const handleStepSelect = (id: StickyFeatureId, shouldScroll: boolean) => {
    setStage((prev) =>
      prev.activeId === id ? prev : { activeId: id, prevId: prev.activeId },
    );

    if (!shouldScroll) return;

    const el = stepRefs.current[id];
    if (!el) return;

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    clearClickLock();

    if (!reduced) {
      clickLockRef.current = true;
      const onFinish = () => {
        clearClickLock();
        syncFromScroll();
      };
      const onManualInterrupt = () => {
        clearClickLock();
      };
      window.addEventListener("scrollend", onFinish, { once: true });
      window.addEventListener("wheel", onManualInterrupt, {
        passive: true,
        once: true,
      });
      window.addEventListener("touchstart", onManualInterrupt, {
        passive: true,
        once: true,
      });
      unlockCleanupRef.current = () => {
        window.removeEventListener("scrollend", onFinish);
        window.removeEventListener("wheel", onManualInterrupt);
        window.removeEventListener("touchstart", onManualInterrupt);
      };
      clickLockTimerRef.current = window.setTimeout(() => {
        clearClickLock();
        syncFromScroll();
      }, 950);
    }

    el.scrollIntoView({
      behavior: reduced ? "auto" : "smooth",
      block: "center",
    });

    if (reduced) {
      window.requestAnimationFrame(() => syncFromScroll());
    }
  };

  const scrollToCustomerFlow = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const target = document.getElementById("customer-screens");
    if (!target) return;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    target.scrollIntoView({
      behavior: reduced ? "auto" : "smooth",
      block: "start",
    });
  };

  return (
    <section
      id="features"
      aria-labelledby="features-heading"
      className="scroll-mt-24 border-y py-20 sm:py-24 lg:py-28"
      style={{
        backgroundColor: "var(--lp-surface)",
        borderColor: "var(--lp-border)",
      }}
    >
      <div className="lp-container">
        <div className="mx-auto max-w-[700px] text-center">
          <h2
            id="features-heading"
            className="font-extrabold tracking-[-0.03em]"
            style={{
              fontSize: "clamp(1.95rem, 3.6vw, 2.85rem)",
              lineHeight: 1.12,
              color: "var(--lp-ink)",
            }}
          >
            What your counter actually does
          </h2>
          <p
            className="mt-4 text-[16.5px] leading-[1.6] sm:text-[17.5px]"
            style={{ color: "var(--lp-muted)" }}
          >
            Follow a real repair from front-desk intake to checkout and owner
            close-out. Scroll the timeline or click any step to inspect the live
            Repairs helper screen.
          </p>
        </div>

        {/* Flipped 2-Column Showcase: Left (~58%) Pinned App Preview, Right (~42%) Workflow Timeline */}
        <div
          id="explorer"
          className="mt-12 grid scroll-mt-24 grid-cols-1 items-start gap-10 lg:mt-16 lg:grid-cols-12 lg:gap-10 xl:gap-12"
        >
          {/* LEFT (~58% width): Sticky Borderless Screenshot on Soft Tinted Dot-Grid Backdrop */}
          <div className="hidden lg:sticky lg:top-[max(6.25rem,calc(50vh-275px))] lg:col-span-7 lg:block">
            <div
              className="lp-stage-backdrop rounded-[24px] p-5 xl:p-6"
              aria-label={`Repairs helper screen preview showing step ${formatStepNumber(activeIndex)} of ${totalStepsFormatted}: ${activeFeature.title}`}
            >
              {/* Clean Step Bar ABOVE the Screenshot */}
              <div className="mb-4 flex items-center justify-between gap-4 px-1">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: "var(--lp-accent)" }}
                    aria-hidden="true"
                  />
                  <span
                    className="lp-nums shrink-0 text-[13.5px] font-extrabold tracking-[-0.01em]"
                    style={{ color: "var(--lp-accent-ink)" }}
                  >
                    {formatStepNumber(activeIndex)} / {totalStepsFormatted}
                  </span>
                  <span
                    className="text-[13.5px]"
                    style={{ color: "var(--lp-faint)" }}
                    aria-hidden="true"
                  >
                    ·
                  </span>
                  <span
                    className="truncate text-[14.5px] font-bold tracking-[-0.01em]"
                    style={{ color: "var(--lp-ink)" }}
                  >
                    {activeFeature.title}
                  </span>
                </div>

                {/* Compact Step Selector Dots (24px+ accessible hit targets) */}
                <div
                  className="flex shrink-0 items-center"
                  aria-label="Jump to workflow step"
                >
                  {STICKY_FEATURES.map((item, idx) => {
                    const isCurrent = item.id === stage.activeId;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleStepSelect(item.id, true)}
                        aria-label={`Go to step ${formatStepNumber(idx)}: ${item.title}`}
                        aria-current={isCurrent ? "step" : undefined}
                        className="inline-flex h-6 min-w-[24px] cursor-pointer items-center justify-center rounded-full px-1"
                      >
                        <span
                          aria-hidden="true"
                          className="h-2 rounded-full transition-[width,background-color] duration-200"
                          style={{
                            width: isCurrent ? "22px" : "8px",
                            backgroundColor: isCurrent
                              ? "var(--lp-accent)"
                              : "var(--lp-border-strong)",
                          }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Borderless Rounded Screenshot Frame with 10px Upward Glide & Zero-Flash Cross-Fade */}
              <div
                className="relative aspect-[4/3] w-full overflow-hidden rounded-[16px]"
                style={{
                  backgroundColor: "var(--lp-card)",
                  boxShadow: "var(--lp-shadow-float)",
                }}
              >
                {STICKY_FEATURES.map((item) => {
                  const isCurrent = item.id === stage.activeId;
                  const isPrev = item.id === stage.prevId && !isCurrent;
                  return (
                    // eslint-disable-next-line @next/next/no-img-element -- all 6 stacked for zero-flash cross-fade
                    <img
                      key={item.id}
                      src={item.imageSrc}
                      alt={item.imageAlt}
                      width={2048}
                      height={1536}
                      loading="eager"
                      decoding="async"
                      aria-hidden={!isCurrent}
                      data-active={isCurrent ? "true" : "false"}
                      data-prev={isPrev ? "true" : "false"}
                      data-animate={stage.prevId !== null ? "true" : "false"}
                      className="lp-stage-shot absolute inset-0 h-full w-full object-cover object-top"
                    />
                  );
                })}
              </div>
            </div>
          </div>

          {/* RIGHT (~42% width): Repair Workflow Timeline */}
          <div className="lg:col-span-5">
            <div className="lg:pl-8">
              <div ref={timelineContainerRef} className="relative">
                {/* Desktop Vertical Progress Rail (anchored dot 01 center -> dot 06 center) */}
                <div
                  ref={railTrackRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute -left-[21px] top-[52px] hidden w-[2px] overflow-hidden rounded-full lg:block"
                  style={{
                    backgroundColor: "var(--lp-border-strong)",
                    height: "calc(100% - 260px)",
                  }}
                >
                  <div
                    ref={progressLineRef}
                    className="lp-timeline-fill absolute inset-0 rounded-full"
                    style={{
                      backgroundColor: "var(--lp-accent)",
                      transform: "scaleY(0)",
                    }}
                  />
                </div>

                <div className="space-y-6 lg:space-y-12 lg:py-4">
                  {STICKY_FEATURES.map((item, idx) => {
                    const isActive = item.id === stage.activeId;
                    const isReached = idx <= activeIndex;
                    const stepNum = formatStepNumber(idx);

                    return (
                      <div key={item.id} className="relative">
                        {/* Desktop Timeline Node on Vertical Rail */}
                        <span
                          ref={(el) => {
                            dotRefs.current[item.id] = el;
                          }}
                          aria-hidden="true"
                          className="pointer-events-none absolute -left-[28px] top-[28px] hidden h-4 w-4 items-center justify-center rounded-full border-2 transition-colors duration-200 lg:flex"
                          style={{
                            backgroundColor: isReached
                              ? "var(--lp-accent)"
                              : "var(--lp-card)",
                            borderColor: isReached
                              ? "var(--lp-accent)"
                              : "var(--lp-border-strong)",
                            boxShadow: isActive
                              ? "0 0 0 4px var(--lp-accent-soft)"
                              : "0 0 0 3px var(--lp-surface)",
                          }}
                        >
                          {isActive ? (
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: "var(--lp-accent-fg)" }}
                            />
                          ) : null}
                        </span>

                      {/* Desktop Interactive Step Button */}
                      <button
                        ref={(el) => {
                          stepRefs.current[item.id] = el;
                        }}
                        type="button"
                        onClick={() => handleStepSelect(item.id, true)}
                        data-active={isActive ? "true" : "false"}
                        aria-current={isActive ? "step" : undefined}
                        className="lp-timeline-step relative hidden w-full cursor-pointer overflow-hidden rounded-[18px] p-5 text-left lg:block"
                      >
                        {/* Active Blue Left Accent Bar */}
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute bottom-3 left-0 top-3 w-[3.5px] rounded-r-full transition-opacity duration-200"
                          style={{
                            backgroundColor: "var(--lp-accent)",
                            opacity: isActive ? 1 : 0,
                          }}
                        />

                        <span className="flex items-center gap-2 text-[13px] font-bold">
                          <span
                            className="lp-nums"
                            style={{
                              color: isActive
                                ? "var(--lp-accent-ink)"
                                : "var(--lp-faint)",
                            }}
                          >
                            {stepNum}
                          </span>
                          <span
                            style={{ color: "var(--lp-faint)" }}
                            aria-hidden="true"
                          >
                            ·
                          </span>
                          <span
                            style={{
                              color: isActive
                                ? "var(--lp-accent-ink)"
                                : "var(--lp-muted)",
                            }}
                          >
                            {item.pillLabel}
                          </span>
                        </span>

                        <span
                          className="mt-2 block text-[20px] font-extrabold tracking-[-0.025em] xl:text-[21px]"
                          style={{ color: "var(--lp-ink)" }}
                        >
                          {item.title}
                        </span>

                        <span
                          className="mt-2 block text-[15px] leading-[1.6]"
                          style={{ color: "var(--lp-muted)" }}
                        >
                          {item.description}
                        </span>

                        <span className="mt-3.5 block space-y-2">
                          {item.highlights.map((point) => (
                            <span
                              key={point}
                              className="flex items-start gap-2.5 text-[14px] leading-[1.5]"
                              style={{ color: "var(--lp-ink)" }}
                            >
                              <Check
                                className="mt-0.5 h-4 w-4 shrink-0"
                                style={{ color: "var(--lp-accent)" }}
                                aria-hidden="true"
                              />
                              <span>{point}</span>
                            </span>
                          ))}
                        </span>
                      </button>

                      {/* Mobile Stacked Card (< lg): Clean Theme-Aware Card + Dot-Grid Borderless Screenshot */}
                      <article className="lp-card overflow-hidden p-5 sm:p-6 lg:hidden">
                        <div className="flex items-center gap-2 text-[13px] font-bold">
                          <span
                            className="lp-nums"
                            style={{ color: "var(--lp-accent-ink)" }}
                          >
                            {stepNum} / {totalStepsFormatted}
                          </span>
                          <span
                            style={{ color: "var(--lp-faint)" }}
                            aria-hidden="true"
                          >
                            ·
                          </span>
                          <span style={{ color: "var(--lp-muted)" }}>
                            {item.pillLabel}
                          </span>
                        </div>

                        <h3
                          className="mt-2 text-[20px] font-extrabold tracking-[-0.025em]"
                          style={{ color: "var(--lp-ink)" }}
                        >
                          {item.title}
                        </h3>

                        <p
                          className="mt-2 text-[15px] leading-[1.6]"
                          style={{ color: "var(--lp-muted)" }}
                        >
                          {item.description}
                        </p>

                        <ul className="mt-3.5 space-y-2">
                          {item.highlights.map((point) => (
                            <li
                              key={point}
                              className="flex items-start gap-2.5 text-[14px] leading-[1.5]"
                              style={{ color: "var(--lp-ink)" }}
                            >
                              <Check
                                className="mt-0.5 h-4 w-4 shrink-0"
                                style={{ color: "var(--lp-accent)" }}
                                aria-hidden="true"
                              />
                              <span>{point}</span>
                            </li>
                          ))}
                        </ul>

                        <div className="lp-stage-backdrop mt-5 rounded-[18px] p-3 sm:p-4">
                          <div
                            className="relative aspect-[4/3] w-full overflow-hidden rounded-[12px]"
                            style={{
                              backgroundColor: "var(--lp-card)",
                              boxShadow: "var(--lp-shadow-card)",
                            }}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element -- served directly as captured */}
                            <img
                              src={item.imageSrc}
                              alt={item.imageAlt}
                              width={2048}
                              height={1536}
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-cover object-top"
                            />
                          </div>
                        </div>
                      </article>
                    </div>
                  );
                })}
                </div>
              </div>

              <div className="mt-8 lg:mt-6 lg:pl-1">
                <a
                  href="#customer-screens"
                  onClick={scrollToCustomerFlow}
                  className="lp-btn-secondary !rounded-full !px-6"
                >
                  See customer self-service
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
