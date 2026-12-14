"use client";

import * as React from "react";

/**
 * Coach marks for the demo.
 *
 * - Targets opt in with `coach("id")`, which adds `data-coach` and, while it
 *   is the current tap, `data-coach-active`. CSS draws the ring on the element
 *   itself, so it follows sheets and phone animations with no measuring.
 * - `useCoachGuard` blocks taps that aren't on the current target and nudges.
 * - Only the pointer bubble (and the "Do it for me" ghost finger) is measured.
 */

interface CoachContextValue {
  activeId: string | null;
}

const CoachContext = React.createContext<CoachContextValue>({ activeId: null });

export function CoachProvider({
  activeId,
  children,
}: {
  activeId: string | null;
  children: React.ReactNode;
}) {
  const value = React.useMemo(() => ({ activeId }), [activeId]);
  return <CoachContext.Provider value={value}>{children}</CoachContext.Provider>;
}

export type CoachProps = { "data-coach": string; "data-coach-active"?: "" };

export function useCoach(): (id: string) => CoachProps {
  const { activeId } = React.useContext(CoachContext);
  return React.useCallback(
    (id: string) => (activeId === id ? { "data-coach": id, "data-coach-active": "" } : { "data-coach": id }),
    [activeId],
  );
}

/* ---------------------------------------------------------------- */
/* Click guard                                                       */
/* ---------------------------------------------------------------- */

export function useCoachGuard(enabled: boolean, onNudge: () => void) {
  return React.useCallback(
    (event: React.MouseEvent) => {
      if (!enabled) return;
      const el = event.target as HTMLElement | null;
      if (!el || el.closest("[data-coach-active]")) return;
      // Only real controls count as a wrong tap; clicking empty space is fine.
      if (!el.closest("button, a, input, [role='button'], label")) return;
      event.preventDefault();
      event.stopPropagation();
      onNudge();
    },
    [enabled, onNudge],
  );
}

/* ---------------------------------------------------------------- */
/* Keyboard modality (focus the target only for keyboard users)      */
/* ---------------------------------------------------------------- */

let keyboardMode = false;
let modalityListeners = false;

function ensureModalityListeners() {
  if (modalityListeners || typeof window === "undefined") return;
  modalityListeners = true;
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Tab" || e.key === "Enter" || e.key === " ") keyboardMode = true;
    },
    true,
  );
  window.addEventListener("pointerdown", () => {
    keyboardMode = false;
  }, true);
}

/**
 * The same target can exist twice (side menu and bottom tabs); only one is
 * laid out at a given width, so return the first one that is actually visible.
 */
function findTarget(container: HTMLElement | null, id: string | null): HTMLElement | null {
  if (!container || !id) return null;
  const safe = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(id) : id;
  const all = container.querySelectorAll<HTMLElement>(`[data-coach="${safe}"]`);
  for (const el of all) {
    if (el.getClientRects().length > 0) return el;
  }
  return null;
}

export function coachTargetExists(container: HTMLElement | null, id: string | null): boolean {
  return findTarget(container, id) !== null;
}

/** Keeps the current target scrolled into view inside its device and focuses it for keyboard users. */
export function useCoachEffects(
  containerRef: React.RefObject<HTMLElement | null>,
  activeId: string | null,
  layoutKey: string | number,
  /** Off during "Do it for me", so keyboard focus stays on the Stop button. */
  allowFocus = true,
) {
  React.useEffect(() => {
    ensureModalityListeners();
  }, []);

  React.useEffect(() => {
    if (!activeId) return;
    const timer = window.setTimeout(() => {
      const el = findTarget(containerRef.current, activeId);
      if (!el) return;
      const area = el.closest<HTMLElement>("[data-scroll-area]");
      if (area) {
        const a = area.getBoundingClientRect();
        const r = el.getBoundingClientRect();
        const margin = 28;
        // A pinned screen header (the ticket's title) covers the top of the area.
        const head = el.closest("[data-sticky-head]") ? null : area.querySelector<HTMLElement>("[data-sticky-head]");
        const top = a.top + (head ? head.getBoundingClientRect().height : 0);
        if (r.top < top + margin) {
          area.scrollTo({ top: area.scrollTop - (top + margin - r.top), behavior: "smooth" });
        } else if (r.bottom > a.bottom - margin) {
          area.scrollTo({ top: area.scrollTop + (r.bottom - (a.bottom - margin)), behavior: "smooth" });
        }
      }
      if (keyboardMode && allowFocus) el.focus({ preventScroll: true });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [containerRef, activeId, layoutKey, allowFocus]);
}

/* ---------------------------------------------------------------- */
/* Bubble + ghost finger                                             */
/* ---------------------------------------------------------------- */

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
  cw: number;
  ch: number;
}

function sameBox(a: Box | null, b: Box | null) {
  if (!a || !b) return a === b;
  return (
    Math.abs(a.top - b.top) < 0.5 &&
    Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5 &&
    Math.abs(a.cw - b.cw) < 0.5 &&
    Math.abs(a.ch - b.ch) < 0.5
  );
}

/**
 * Measures the active target relative to the device screen. The screen is the
 * parent of the bubble's own wrapper, so this works even when the screen and
 * the bubble mount in the same commit (a parent's ref isn't attached yet when
 * a child's layout effect runs).
 */
function useTargetBox(
  wrapperRef: React.RefObject<HTMLElement | null>,
  activeId: string | null,
  layoutKey: string | number,
): Box | null {
  const [box, setBox] = React.useState<Box | null>(null);

  React.useLayoutEffect(() => {
    const container = wrapperRef.current?.parentElement ?? null;
    if (!container || !activeId) {
      setBox(null);
      return;
    }
    let raf = 0;
    let until = performance.now() + 700;

    const measure = () => {
      const el = findTarget(container, activeId);
      if (!el) {
        setBox((prev) => (prev === null ? prev : null));
        return;
      }
      const c = container.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      // getBoundingClientRect includes ancestor transforms; convert back to the
      // container's own coordinate space so a scaled frame still lines up.
      const scale = container.offsetWidth > 0 ? c.width / container.offsetWidth : 1;
      const next: Box = {
        top: (r.top - c.top) / scale,
        left: (r.left - c.left) / scale,
        width: r.width / scale,
        height: r.height / scale,
        cw: container.offsetWidth,
        ch: container.offsetHeight,
      };
      setBox((prev) => (sameBox(prev, next) ? prev : next));
    };

    const loop = () => {
      measure();
      if (performance.now() < until) raf = requestAnimationFrame(loop);
    };
    const kick = () => {
      until = performance.now() + 450;
      cancelAnimationFrame(raf);
      loop();
    };

    loop();
    const ro = new ResizeObserver(kick);
    ro.observe(container);
    container.addEventListener("scroll", kick, true);
    container.addEventListener("transitionend", kick);
    container.addEventListener("animationend", kick);
    window.addEventListener("resize", kick);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      container.removeEventListener("scroll", kick, true);
      container.removeEventListener("transitionend", kick);
      container.removeEventListener("animationend", kick);
      window.removeEventListener("resize", kick);
    };
  }, [wrapperRef, activeId, layoutKey]);

  return box;
}

export function CoachBubble({
  activeId,
  layoutKey,
  children,
  nudgeKey,
  ghostKey,
  showBubble = true,
}: {
  activeId: string | null;
  layoutKey: string | number;
  children: React.ReactNode;
  nudgeKey: number;
  /** When set, a ghost finger taps the target (used by "Do it for me"). */
  ghostKey: number | null;
  showBubble?: boolean;
}) {
  const wrapperRef = React.useRef<HTMLDivElement>(null);
  const box = useTargetBox(wrapperRef, activeId, layoutKey);

  return (
    <div ref={wrapperRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-[60]">
      {box ? (
        <BubbleBody box={box} activeId={activeId} nudgeKey={nudgeKey} ghostKey={ghostKey} showBubble={showBubble}>
          {children}
        </BubbleBody>
      ) : null}
    </div>
  );
}

function BubbleBody({
  box,
  activeId,
  nudgeKey,
  ghostKey,
  showBubble,
  children,
}: {
  box: Box;
  activeId: string | null;
  nudgeKey: number;
  ghostKey: number | null;
  showBubble: boolean;
  children: React.ReactNode;
}) {
  const bubbleRef = React.useRef<HTMLDivElement>(null);
  const [measuredWidth, setMeasuredWidth] = React.useState(0);
  React.useLayoutEffect(() => {
    const el = bubbleRef.current;
    if (!el) return;
    const update = () => setMeasuredWidth((prev) => (Math.abs(prev - el.offsetWidth) > 0.5 ? el.offsetWidth : prev));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
    // The bubble element is re-keyed on activeId/nudgeKey, so re-observe then.
  }, [activeId, nudgeKey, showBubble]);

  const centerX = box.left + box.width / 2;
  const centerY = box.top + box.height / 2;
  const maxWidth = Math.min(260, box.cw - 16);
  const half = (measuredWidth || maxWidth) / 2;
  const left = Math.max(half + 8, Math.min(box.cw - half - 8, centerX));
  const below = box.top + box.height + 64 < box.ch;
  const top = below ? box.top + box.height + 12 : box.top - 12;
  const arrowLeft = Math.max(12, Math.min(half * 2 - 12, centerX - (left - half)));

  return (
    <>
      {showBubble ? (
        // Outer element positions (transform), inner element animates — a CSS
        // animation's transform would otherwise replace the centring translate.
        <div
          className="absolute"
          style={{ left, top, transform: `translate(-50%, ${below ? "0" : "-100%"})` }}
        >
          <div
            ref={bubbleRef}
            key={`${activeId}-${nudgeKey}`}
            data-nudge={nudgeKey > 0 ? "true" : "false"}
            className="demo-bubble relative w-max rounded-[10px] px-3 py-2 text-[12.5px] font-semibold leading-snug"
            style={{ maxWidth }}
          >
            <span
              className="demo-bubble-arrow absolute h-2.5 w-2.5 rotate-45"
              style={{
                left: arrowLeft - 5,
                [below ? "top" : "bottom"]: -4,
              }}
            />
            <span className="relative">{children}</span>
          </div>
        </div>
      ) : null}
      {ghostKey !== null ? (
        <span
          key={`ghost-${ghostKey}`}
          className="demo-ghost absolute h-9 w-9 rounded-full"
          style={{ left: centerX, top: centerY }}
        />
      ) : null}
    </>
  );
}
