"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { RotateCw } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { isNativeApp, nativeHaptic } from "@/lib/native/capacitor";

/**
 * What makes the phone feel like an app and not a page in a browser: a screen
 * slides in when you go deeper and back out when you return, the bottom tabs
 * switch in place, a tab or switch ticks under the finger, and pulling a screen
 * down refreshes it. The slides themselves are in globals.css (`rf-screen-*`);
 * this only says which way the person is going.
 */
export type Direction = "forward" | "back" | "tab";

export function directionOf(target: Pick<Element, "closest"> | null): Direction {
  if (target?.closest("[data-phone-tabs]")) return "tab";
  if (target?.closest("[data-nav-back]")) return "back";
  return "forward";
}

const PULL_AT = 72;
/** The indicator follows at half the finger's speed, and stops: the pull has weight. */
export const pullDistance = (moved: number): number => Math.max(0, Math.min(moved * 0.5, PULL_AT + 24));

const isInstalled = () => isNativeApp() || window.matchMedia("(display-mode: standalone)").matches;

export function AppMotion() {
  const router = useRouter();
  const [pull, setPull] = React.useState(0);
  const [refreshing, startRefresh] = React.useTransition();

  React.useEffect(() => {
    const root = document.documentElement;
    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      root.dataset.nav = directionOf(target);
      if (target?.closest('[data-phone-tabs] :is(a, button), [role="switch"]')) nativeHaptic("tap");
    };
    // The phone's own Back button or edge swipe.
    const onBack = () => { root.dataset.nav = "back"; };
    window.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onBack, true);
    return () => {
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onBack, true);
    };
  }, []);

  React.useEffect(() => {
    const main = document.querySelector<HTMLElement>("[data-app-shell] main");
    if (!main || !isInstalled() || !window.matchMedia("(pointer: coarse)").matches) return;
    let from: { x: number; y: number } | null = null;
    let distance = 0;

    const start = (event: TouchEvent) => {
      const target = event.target as Element;
      // Only from the very top, with one finger, and not from inside a list that scrolls by itself or a field.
      let inner: Element | null = target;
      while (inner && inner !== main && inner.scrollTop <= 0) inner = inner.parentElement;
      const busy = event.touches.length !== 1 || main.scrollTop > 0 || inner !== main || target.closest("input, textarea, select, canvas");
      from = busy ? null : { x: event.touches[0].clientX, y: event.touches[0].clientY };
      distance = 0;
    };
    const move = (event: TouchEvent) => {
      if (!from) return;
      const down = event.touches[0].clientY - from.y;
      // Sideways or up is a scroll: leave it alone for the rest of the touch.
      if (distance === 0 && (down < 0 || Math.abs(event.touches[0].clientX - from.x) > Math.max(down, 8))) { from = null; return; }
      const next = pullDistance(down);
      if (next >= PULL_AT && distance < PULL_AT) nativeHaptic("tap");
      distance = next;
      setPull(next);
    };
    const end = () => {
      if (from && distance >= PULL_AT) startRefresh(() => router.refresh());
      from = null;
      distance = 0;
      setPull(0);
    };
    main.addEventListener("touchstart", start, { passive: true });
    main.addEventListener("touchmove", move, { passive: true });
    main.addEventListener("touchend", end);
    main.addEventListener("touchcancel", end);
    return () => {
      main.removeEventListener("touchstart", start);
      main.removeEventListener("touchmove", move);
      main.removeEventListener("touchend", end);
      main.removeEventListener("touchcancel", end);
    };
  }, [router]);

  const shown = refreshing ? 56 : pull;
  return (
    <div role="status" className="pointer-events-none relative z-20 h-0 print:hidden">
      <span className="sr-only">{refreshing ? "Refreshing" : ""}</span>
      <span
        aria-hidden
        className={cn("absolute left-1/2 top-0 flex size-10 -translate-x-1/2 items-center justify-center rounded-full border border-border bg-surface text-brand-ink shadow-md", pull === 0 && "transition-[transform,opacity] duration-200")}
        style={{ transform: `translate(-50%, ${shown - 48}px)`, opacity: shown > 8 ? 1 : 0 }}
      >
        <RotateCw className={cn("size-5", refreshing && "animate-spin")} style={refreshing ? undefined : { transform: `rotate(${shown * 4}deg)` }} />
      </span>
    </div>
  );
}
