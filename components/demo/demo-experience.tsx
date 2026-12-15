"use client";

import "@/components/landing-home/landing.css";
import "./demo.css";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown, Cpu, Ellipsis, Laptop, Moon, RotateCcw, Smartphone, Sun, Tv, X } from "lucide-react";

import { manrope } from "@/components/landing/fonts";
import { HomeBrandLogo } from "@/components/landing-home/brand-logo";
import {
  DEMO_EVENT_NAME,
  createDemoState,
  currentBeatIndex,
  demoReducer,
  fastForward,
  getCoreSteps,
  getExtraStories,
  getRepair,
  getStoryPreset,
  hintText,
  stepDone,
  type DemoAction,
  type DemoEvent,
  type DemoState,
  type ExtraId,
} from "@/lib/demo-story";
import { enterDemoShopType, isShopTypeId, SHOP_TYPE_IDS, type ShopTypeId } from "@/lib/shop-profile-ui";
import { CoachBubble, CoachProvider, coachTargetExists, useCoachEffects, useCoachGuard } from "./coach";
import { CustomerPhoneScreen, PhoneBanner, PhoneFrame } from "./customer-phone";
import { IpadFrame } from "./device-frames";
import { MockApp } from "./mock-app/app-shell";
import { shopTileName } from "./mock-app/other-screens";
import { GuideBar, GuideRail, type TourMode } from "./story-guide";
import { useLandingTheme, writeLandingTheme } from "./use-landing-theme";

/* ---------------------------------------------------------------- */
/* State plumbing                                                    */
/* ---------------------------------------------------------------- */

type OuterAction = DemoAction | { type: "__replace"; state: DemoState };

function outerReducer(state: DemoState, action: OuterAction): DemoState {
  return action.type === "__replace" ? action.state : demoReducer(state, action);
}

interface Tour {
  mode: TourMode;
  stepIndex: number;
  extraId: ExtraId | null;
  completed: string[];
  completedExtras: ExtraId[];
}

const INTRO_TOUR: Tour = { mode: "intro", stepIndex: 0, extraId: null, completed: [], completedExtras: [] };
const STORY_START: Tour = { ...INTRO_TOUR, mode: "story" };
const PROGRESS_KEY = "rh-demo-progress-v1";

function subscribeDesktop(cb: () => void) {
  const mq = window.matchMedia("(min-width: 1024px)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function useIsDesktop() {
  return React.useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia("(min-width: 1024px)").matches,
    () => true,
  );
}

function ShopGlyph({ id, className = "h-4 w-4" }: { id: ShopTypeId; className?: string }) {
  switch (id) {
    case "phone_tablet":
      return <Smartphone className={className} aria-hidden="true" />;
    case "computer_laptop":
      return <Laptop className={className} aria-hidden="true" />;
    case "console_microsoldering":
      return <Cpu className={className} aria-hidden="true" />;
    case "tv_electronics":
      return <Tv className={className} aria-hidden="true" />;
  }
}

/** Small popover rendered inside .lp-root so it keeps the landing tokens. */
function Popover({
  open,
  onClose,
  align = "left",
  children,
}: {
  open: boolean;
  onClose: () => void;
  align?: "left" | "right";
  children: React.ReactNode;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.parentElement?.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div
      ref={ref}
      role="menu"
      className={`demo-fade-up absolute top-[calc(100%+6px)] z-50 w-[264px] rounded-[14px] border p-1.5 ${align === "right" ? "right-0" : "left-0"}`}
      style={{ backgroundColor: "var(--lp-card)", borderColor: "var(--lp-border)", boxShadow: "var(--lp-shadow-float)" }}
    >
      {children}
    </div>
  );
}

function BubbleText({ label }: { label: string }) {
  return (
    <>
      Tap <strong className="font-extrabold">{label}</strong>
    </>
  );
}

/* ---------------------------------------------------------------- */
/* The experience                                                    */
/* ---------------------------------------------------------------- */

export function DemoExperience({ initialShopType }: { initialShopType: ShopTypeId | null }) {
  const theme = useLandingTheme();
  const isDark = theme === "dark";
  const isDesktop = useIsDesktop();

  const [state, dispatchRaw] = React.useReducer(outerReducer, initialShopType, createDemoState);
  const [tour, setTour] = React.useState<Tour>(initialShopType ? STORY_START : INTRO_TOUR);
  const [autoplay, setAutoplay] = React.useState(false);
  const [ghostKey, setGhostKey] = React.useState(0);
  const [nudgeKey, setNudgeKey] = React.useState(0);
  const [stuckFor, setStuckFor] = React.useState<string | null>(null);
  const [shopMenuOpen, setShopMenuOpen] = React.useState(false);
  const [moreOpen, setMoreOpen] = React.useState(false);

  const ipadRef = React.useRef<HTMLDivElement>(null);
  const phoneRef = React.useRef<HTMLDivElement>(null);
  const stateRef = React.useRef(state);
  const autoRef = React.useRef(false);

  React.useLayoutEffect(() => {
    stateRef.current = state;
  });

  /* ---------- derived ---------- */
  const shopType = state.shopType;
  const preset = shopType ? getStoryPreset(shopType) : null;
  const coreSteps = React.useMemo(() => (shopType ? getCoreSteps(shopType) : []), [shopType]);
  const extras = React.useMemo(() => (shopType ? getExtraStories(shopType) : []), [shopType]);
  const activeStep =
    tour.mode === "story"
      ? (coreSteps[tour.stepIndex] ?? null)
      : tour.mode === "extra"
        ? (extras.find((e) => e.id === tour.extraId) ?? null)
        : null;
  const justDone = activeStep ? stepDone(activeStep, state) : false;
  const beatIndex = activeStep ? currentBeatIndex(activeStep, state) : 0;
  const beat = activeStep && !justDone ? (activeStep.beats[beatIndex] ?? null) : null;
  const beatKey = beat && activeStep ? `${activeStep.id}:${beatIndex}` : null;
  const guided = tour.mode === "story" || tour.mode === "extra";
  const ipadCoach = beat?.device === "ipad" ? beat.coach : null;
  const phoneCoach = beat?.device === "phone" ? beat.coach : null;
  const phoneVisible = Boolean(preset) && (state.phone.open || beat?.device === "phone");
  const phoneClosable = !beat || beat.device !== "phone";
  const stuck = stuckFor !== null && stuckFor === beatKey;
  const quoteRepair = getRepair(state, state.phone.quoteRepairId) ?? getRepair(state, state.storyRepairId);
  const customerFirst = quoteRepair?.customerFirst ?? preset?.customer.first ?? "Customer";

  /* ---------- events ---------- */
  const emit = React.useCallback((event: DemoEvent) => {
    try {
      window.dispatchEvent(new CustomEvent(DEMO_EVENT_NAME, { detail: event }));
    } catch {
      // Analytics is best-effort.
    }
  }, []);

  const replaceState = React.useCallback((next: DemoState) => dispatchRaw({ type: "__replace", state: next }), []);

  const userDispatch = React.useCallback(
    (action: DemoAction) => {
      setAutoplay(false);
      autoRef.current = false;
      dispatchRaw(action);
      if (action.type === "pickShop") {
        setTour(STORY_START);
        emit({ name: "shop_picked", shopType: action.shopType });
      }
    },
    [emit],
  );

  const onNudge = React.useCallback(() => setNudgeKey((k) => k + 1), []);
  const guardIpad = useCoachGuard(guided, onNudge);
  const guardPhone = useCoachGuard(guided, onNudge);
  useCoachEffects(ipadRef, ipadCoach, `${beatKey}-${state.seq}`, !autoplay);
  useCoachEffects(phoneRef, phoneCoach, `${beatKey}-${state.seq}`, !autoplay);

  /* ---------- page chrome: theme on <html>, body background ---------- */
  React.useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const prevScheme = html.style.colorScheme;
    const prevBg = body.style.backgroundColor;
    html.style.colorScheme = theme;
    body.style.backgroundColor = theme === "dark" ? "#111b2e" : "#eef4fc";
    return () => {
      html.style.colorScheme = prevScheme;
      body.style.backgroundColor = prevBg;
    };
  }, [theme]);

  /* ---------- shop side effects: demo profile + ?type= ---------- */
  React.useEffect(() => {
    try {
      if (shopType) enterDemoShopType(shopType);
      const url = new URL(window.location.href);
      if (shopType && url.searchParams.get("type") !== shopType) {
        url.searchParams.set("type", shopType);
        window.history.replaceState(window.history.state, "", url);
      } else if (!shopType && url.searchParams.has("type")) {
        url.searchParams.delete("type");
        window.history.replaceState(window.history.state, "", url);
      }
    } catch {
      // Storage or history may be unavailable (e.g. sandboxed previews).
    }
  }, [shopType]);

  /* ---------- restore progress once after mount, then keep it saved ---------- */
  // Read once into a ref: StrictMode runs effects twice in development, and the
  // save effect below must not overwrite what we are about to restore.
  const savedRef = React.useRef<(Tour & { shopType: string; tourDone?: boolean }) | null | undefined>(undefined);
  const [restored, setRestored] = React.useState(false);

  React.useEffect(() => {
    if (savedRef.current === undefined) {
      try {
        const raw = window.sessionStorage.getItem(PROGRESS_KEY);
        savedRef.current = raw ? (JSON.parse(raw) as Tour & { shopType: string; tourDone?: boolean }) : null;
      } catch {
        savedRef.current = null;
      }
    }
    const saved = savedRef.current;
    const timer = window.setTimeout(() => {
      if (saved && isShopTypeId(saved.shopType) && (!initialShopType || initialShopType === saved.shopType)) {
        const savedShop = saved.shopType;
        const steps = getCoreSteps(savedShop);
        const mode: TourMode =
          saved.mode === "story" || saved.mode === "finish" || saved.mode === "explore" ? saved.mode : "story";
        const stepIndex = Math.max(0, Math.min(steps.length - 1, Number(saved.stepIndex) || 0));
        const tourDone = mode === "finish" || (mode === "explore" && saved.tourDone === true);
        replaceState(fastForward(savedShop, tourDone ? steps.length : stepIndex));
        setTour({
          mode,
          stepIndex,
          extraId: null,
          completed: (tourDone ? steps : steps.slice(0, stepIndex)).map((st) => st.id),
          completedExtras: Array.isArray(saved.completedExtras) ? saved.completedExtras : [],
        });
      }
      setRestored(true);
    }, 0);
    return () => window.clearTimeout(timer);
    // Runs once on mount by design.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    if (!restored) return;
    try {
      if (!shopType) {
        window.sessionStorage.removeItem(PROGRESS_KEY);
        return;
      }
      window.sessionStorage.setItem(
        PROGRESS_KEY,
        JSON.stringify({
          shopType,
          mode: tour.mode === "extra" ? "finish" : tour.mode,
          stepIndex: tour.stepIndex,
          tourDone: coreSteps.length > 0 && tour.completed.length >= coreSteps.length,
          completedExtras: tour.completedExtras,
        }),
      );
    } catch {
      // Private mode etc. Progress just won't survive a refresh.
    }
  }, [restored, shopType, tour, coreSteps.length]);

  /* ---------- step finished: pause, settle, advance ---------- */
  React.useEffect(() => {
    if (!justDone || !activeStep) return;
    const step = activeStep;
    const mode = tour.mode;
    const timer = window.setTimeout(
      () => {
        for (const a of step.settle?.(stateRef.current) ?? []) dispatchRaw(a);
        const via = autoRef.current ? "auto" : "tap";
        autoRef.current = false;
        setAutoplay(false);
        if (mode === "story") {
          emit({ name: "step_done", stepId: step.id, via });
          const last = tour.stepIndex >= coreSteps.length - 1;
          if (last && shopType) emit({ name: "story_finished", shopType });
          setTour((t) => {
            const completed = t.completed.includes(step.id) ? t.completed : [...t.completed, step.id];
            return last ? { ...t, completed, mode: "finish" } : { ...t, completed, stepIndex: t.stepIndex + 1 };
          });
        } else if (mode === "extra" && tour.extraId) {
          const id = tour.extraId;
          emit({ name: "extra_done", extraId: id });
          setTour((t) => ({
            ...t,
            mode: "finish",
            extraId: null,
            completedExtras: t.completedExtras.includes(id) ? t.completedExtras : [...t.completedExtras, id],
          }));
        }
      },
      step.stage === null ? 1600 : 1300,
    );
    return () => window.clearTimeout(timer);
  }, [justDone, activeStep, tour.mode, tour.stepIndex, tour.extraId, coreSteps.length, shopType, emit]);

  /* ---------- "Do it for me" ---------- */
  React.useEffect(() => {
    if (!autoplay || !beat || justDone) return;
    const b = beat;
    const tapAt = window.setTimeout(() => setGhostKey((k) => k + 1), 160);
    const act = window.setTimeout(() => {
      const current = stateRef.current;
      const action = b.action(current);
      const next = action ? demoReducer(current, action) : current;
      if (!action || next === current) {
        setAutoplay(false);
        return;
      }
      autoRef.current = true;
      dispatchRaw(action);
    }, 760);
    return () => {
      window.clearTimeout(tapAt);
      window.clearTimeout(act);
    };
  }, [autoplay, beat, justDone, state]);

  React.useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) setAutoplay(false);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  /* ---------- stuck guard ---------- */
  React.useEffect(() => {
    if (!beat || !beatKey) return;
    const b = beat;
    const key = beatKey;
    const timer = window.setTimeout(() => {
      const container = b.device === "ipad" ? ipadRef.current : phoneRef.current;
      setStuckFor(coachTargetExists(container, b.coach) ? null : key);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [beat, beatKey, state]);

  /* ---------- phone banner auto-hide ---------- */
  const bannerId = state.phone.banner?.id ?? null;
  React.useEffect(() => {
    if (!bannerId) return;
    const timer = window.setTimeout(() => dispatchRaw({ type: "dismissBanner" }), 5500);
    return () => window.clearTimeout(timer);
  }, [bannerId]);

  /* ---------- tour controls ---------- */
  const jumpTo = React.useCallback(
    (index: number) => {
      if (!shopType) return;
      const steps = getCoreSteps(shopType);
      const i = Math.max(0, Math.min(steps.length - 1, index));
      setAutoplay(false);
      replaceState(fastForward(shopType, i));
      setTour((t) => ({ ...t, mode: "story", stepIndex: i, extraId: null, completed: steps.slice(0, i).map((s) => s.id) }));
    },
    [shopType, replaceState],
  );

  const onBack = () => jumpTo(beatIndex > 0 ? tour.stepIndex : tour.stepIndex - 1);

  const restart = () => {
    setMoreOpen(false);
    if (!shopType) return;
    jumpTo(0);
    setTour((t) => ({ ...t, completedExtras: [] }));
  };

  const startOver = () => {
    setShopMenuOpen(false);
    setAutoplay(false);
    replaceState(createDemoState(null));
    setTour(INTRO_TOUR);
  };

  const switchShop = (next: ShopTypeId) => {
    setShopMenuOpen(false);
    setAutoplay(false);
    if (next === shopType) return;
    emit({ name: "shop_picked", shopType: next });
    if (tour.mode === "intro" || !shopType) {
      replaceState(createDemoState(next));
      setTour(STORY_START);
      return;
    }
    if (tour.mode === "story") {
      replaceState(fastForward(next, tour.stepIndex));
      return;
    }
    replaceState(fastForward(next, getCoreSteps(next).length));
    setTour((t) => ({ ...t, mode: t.mode === "explore" ? "explore" : "finish", extraId: null, completedExtras: [] }));
  };

  const skip = () => {
    setAutoplay(false);
    emit({ name: "skipped_to_explore", atStep: tour.stepIndex });
    setTour((t) => ({ ...t, mode: "explore", extraId: null }));
  };

  const resumeTour = () => {
    if (!shopType) return;
    if (tour.completed.length >= coreSteps.length) {
      setTour((t) => ({ ...t, mode: "finish" }));
    } else {
      jumpTo(tour.stepIndex);
    }
  };

  const startExtra = (id: ExtraId) => {
    const extra = extras.find((e) => e.id === id);
    if (!extra) return;
    setAutoplay(false);
    for (const a of extra.setup?.(stateRef.current) ?? []) dispatchRaw(a);
    emit({ name: "extra_started", extraId: id });
    setTour((t) => ({ ...t, mode: "extra", extraId: id }));
  };

  const doItForMe = () => {
    if (!beat) return;
    setAutoplay(true);
  };

  const liveText = beat
    ? hintText(beat)
    : justDone && activeStep
      ? `Done. ${activeStep.happened}`
      : tour.mode === "finish"
        ? "Tour complete. Try an extra or explore on your own."
        : tour.mode === "intro"
          ? "Pick what you fix in the iPad to start."
          : "";

  const guideProps = {
    mode: tour.mode,
    shopName: preset?.shopName ?? null,
    steps: coreSteps,
    stepIndex: tour.stepIndex,
    activeStep,
    beat,
    beatIndex,
    justDone,
    completed: tour.completed,
    extras,
    completedExtras: tour.completedExtras,
    autoplay,
    stuck,
    nudgeKey,
    salesLabel: preset?.labels.sales ?? null,
    stockLabel: preset?.labels.stock ?? null,
    onJump: jumpTo,
    onBack,
    onDoItForMe: doItForMe,
    onStopAuto: () => setAutoplay(false),
    onStartExtra: startExtra,
    onSkip: skip,
    onRestart: restart,
    onResumeTour: resumeTour,
    onCta: () => emit({ name: "cta_clicked", cta: "start_free" }),
  };

  const themeButton = (
    <button
      type="button"
      onClick={() => writeLandingTheme(isDark ? "light" : "dark")}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      aria-pressed={isDark}
      className="lp-theme-icon-btn inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-[10px] border"
    >
      {isDark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
    </button>
  );

  return (
    <div
      className={`${manrope.className} ${manrope.variable} lp-root demo-root flex min-h-dvh w-full flex-col`}
      data-lp-theme={theme}
      data-demo-mode={tour.mode}
      style={{ backgroundColor: "var(--lp-stage-bg)" }}
    >
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {liveText}
      </p>

      {/* ---------------- Top bar ---------------- */}
      <header
        className="sticky top-0 z-40 shrink-0 border-b backdrop-blur-md"
        style={{ backgroundColor: "var(--lp-nav-bg)", borderColor: "var(--lp-border)" }}
      >
        <div className="mx-auto flex h-[56px] w-full max-w-[1480px] items-center gap-2 px-3 sm:gap-3 sm:px-5">
          <Link href="/" aria-label="Repairs helper home" className="shrink-0 rounded-lg py-1">
            <HomeBrandLogo priority />
          </Link>
          <span aria-hidden="true" className="hidden h-5 w-px lg:block" style={{ backgroundColor: "var(--lp-border-strong)" }} />
          <span
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[12.5px] font-bold lg:inline-flex"
            style={{ backgroundColor: "var(--lp-brand-badge-bg)", borderColor: "var(--lp-brand-badge-border)", color: "var(--lp-accent-ink)" }}
          >
            <span className="demo-dot-pulse h-1.5 w-1.5 rounded-full" style={{ backgroundColor: "var(--lp-accent)" }} aria-hidden="true" />
            Live demo
          </span>

          {shopType ? (
            <div className="relative min-w-0">
              <button
                type="button"
                onClick={() => setShopMenuOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={shopMenuOpen}
                data-demo-switch-type="true"
                className="inline-flex h-11 max-w-full cursor-pointer items-center gap-1.5 rounded-[10px] border px-2.5 text-[13px] font-semibold"
                style={{ backgroundColor: "var(--lp-card)", borderColor: "var(--lp-border-strong)", color: "var(--lp-ink)" }}
              >
                <ShopGlyph id={shopType} className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{shopTileName(shopType)}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
              </button>
              <Popover open={shopMenuOpen} onClose={() => setShopMenuOpen(false)}>
                <p className="px-2.5 pb-1 pt-1.5 text-[11.5px] font-bold uppercase tracking-[0.07em]" style={{ color: "var(--lp-faint)" }}>
                  What do you fix?
                </p>
                {SHOP_TYPE_IDS.map((id) => {
                  const active = id === shopType;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      onClick={() => switchShop(id)}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[13.5px] font-semibold transition-colors hover:bg-[var(--lp-surface)]"
                      style={{ color: "var(--lp-ink)" }}
                    >
                      <span style={{ color: "var(--lp-accent-ink)" }}>
                        <ShopGlyph id={id} />
                      </span>
                      <span className="flex-1">{shopTileName(id)}</span>
                      {active ? <Check className="h-4 w-4" style={{ color: "var(--lp-accent-ink)" }} aria-hidden="true" /> : null}
                    </button>
                  );
                })}
                <div className="my-1 h-px" style={{ backgroundColor: "var(--lp-border)" }} />
                <button
                  type="button"
                  role="menuitem"
                  onClick={startOver}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[13px] font-semibold hover:bg-[var(--lp-surface)]"
                  style={{ color: "var(--lp-muted)" }}
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" /> Start over from the welcome screen
                </button>
              </Popover>
            </div>
          ) : null}

          <div className="flex-1" />

          {shopType ? (
            <button
              type="button"
              onClick={restart}
              data-demo-reset="true"
              className="hidden h-11 cursor-pointer items-center gap-1.5 rounded-[10px] px-2.5 text-[13px] font-semibold sm:inline-flex"
              style={{ color: "var(--lp-muted)" }}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Restart
            </button>
          ) : null}
          <span className="hidden sm:inline-flex">{themeButton}</span>

          <div className="relative sm:hidden">
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={moreOpen}
              aria-label="More options"
              className="lp-theme-icon-btn inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-[10px] border"
            >
              <Ellipsis className="h-4 w-4" aria-hidden="true" />
            </button>
            <Popover open={moreOpen} onClose={() => setMoreOpen(false)} align="right">
              {shopType ? (
                <button
                  type="button"
                  role="menuitem"
                  onClick={restart}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 py-2.5 text-left text-[13.5px] font-semibold hover:bg-[var(--lp-surface)]"
                  style={{ color: "var(--lp-ink)" }}
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" /> Restart the tour
                </button>
              ) : null}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  writeLandingTheme(isDark ? "light" : "dark");
                  setMoreOpen(false);
                }}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 py-2.5 text-left text-[13.5px] font-semibold hover:bg-[var(--lp-surface)]"
                style={{ color: "var(--lp-ink)" }}
              >
                {isDark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
                {isDark ? "Light theme" : "Dark theme"}
              </button>
            </Popover>
          </div>

          <Link
            href="/signup"
            onClick={() => emit({ name: "cta_clicked", cta: "start_free" })}
            className="lp-btn-primary !min-h-[44px] shrink-0 !rounded-[10px] !px-3 !text-[13px] sm:!px-3.5"
          >
            Start free
            <ArrowRight className="hidden h-3.5 w-3.5 sm:block" aria-hidden="true" />
          </Link>
        </div>
      </header>

      {/* ---------------- Stage ---------------- */}
      <main className="flex-1 px-2 pb-[88px] pt-3 sm:px-5 lg:pb-6 lg:pt-5">
        <div className="mx-auto flex w-full max-w-[1480px] items-start gap-4 xl:gap-5">
          <div className="demo-stage-col relative min-w-0 flex-1">
            <div>
              <CoachProvider activeId={ipadCoach}>
                <IpadFrame
                  screenRef={ipadRef}
                  onClickCapture={guardIpad}
                  inert={phoneVisible && !isDesktop}
                  overlay={
                    <CoachBubble
                      activeId={ipadCoach}
                      layoutKey={`${beatKey}-${state.seq}-${state.view}`}
                      nudgeKey={nudgeKey}
                      ghostKey={autoplay && ipadCoach ? ghostKey : null}
                    >
                      {beat ? <BubbleText label={beat.label} /> : null}
                    </CoachBubble>
                  }
                >
                  <MockApp state={state} dispatch={userDispatch} />
                </IpadFrame>
              </CoachProvider>
            </div>

            {state.phone.banner && preset && !phoneVisible ? (
              <div className="pointer-events-none absolute inset-x-0 top-2 z-40 flex justify-center lg:inset-x-auto lg:right-3 lg:top-10">
                <div className="pointer-events-auto">
                  <PhoneBanner
                    message={state.phone.banner}
                    customerFirst={customerFirst}
                    shopName={preset.shopName}
                    onView={() => userDispatch({ type: "phoneShow" })}
                    onClose={() => dispatchRaw({ type: "dismissBanner" })}
                  />
                </div>
              </div>
            ) : null}

            {phoneVisible && preset ? (
              <div className="absolute inset-0 z-30 flex items-center justify-center lg:pointer-events-none lg:inset-y-0 lg:left-auto lg:right-0">
                <div className="absolute inset-0 rounded-[28px] lg:hidden" style={{ backgroundColor: "var(--lp-scrim)" }} aria-hidden="true" />
                {/* On desktop the full-height wrapper must not swallow taps meant for the iPad beside the phone. */}
                <div className="demo-phone-in pointer-events-auto relative flex flex-col items-center">
                  <CoachProvider activeId={phoneCoach}>
                    <PhoneFrame screenRef={phoneRef} onClickCapture={guardPhone} label={`${customerFirst}'s phone`}>
                      <CustomerPhoneScreen state={state} preset={preset} dispatch={userDispatch} />
                      <CoachBubble
                        activeId={phoneCoach}
                        layoutKey={`${beatKey}-${state.seq}-${state.phone.screen}`}
                        nudgeKey={nudgeKey}
                        ghostKey={autoplay && phoneCoach ? ghostKey : null}
                      >
                        {beat ? <BubbleText label={beat.label} /> : null}
                      </CoachBubble>
                    </PhoneFrame>
                  </CoachProvider>
                  <div className="mt-2.5 flex items-center gap-2">
                    <span
                      className="rounded-full px-3 py-1 text-[12px] font-bold"
                      style={{ backgroundColor: "var(--lp-card)", color: "var(--lp-ink)", boxShadow: "var(--lp-shadow-tab)" }}
                    >
                      {beat?.device === "phone" ? `You're ${customerFirst} now` : `${customerFirst}'s phone`}
                    </span>
                    {phoneClosable ? (
                      <button
                        type="button"
                        onClick={() => dispatchRaw({ type: "phoneClose" })}
                        aria-label={`Close ${customerFirst}'s phone`}
                        className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full"
                        style={{ backgroundColor: "var(--lp-card)", color: "var(--lp-muted)", boxShadow: "var(--lp-shadow-tab)" }}
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          <GuideRail {...guideProps} />
        </div>
      </main>

      <GuideBar {...guideProps} />
    </div>
  );
}
