"use client";

import * as React from "react";
import {
  Check,
  Gamepad2,
  Laptop,
  Monitor,
  Smartphone,
  Speaker,
  Tablet,
  Tv,
  X,
} from "lucide-react";

import {
  STAGES,
  stageIndex,
  type DemoAction,
  type DemoState,
  type DeviceIcon,
  type StageId,
  type StoryPreset,
} from "@/lib/demo-story";

export interface ScreenProps {
  state: DemoState;
  preset: StoryPreset;
  dispatch: (action: DemoAction) => void;
}

export function DeviceGlyph({ icon, className = "h-5 w-5" }: { icon: DeviceIcon; className?: string }) {
  const props = { className, "aria-hidden": true as const, strokeWidth: 1.8 };
  switch (icon) {
    case "phone":
      return <Smartphone {...props} />;
    case "tablet":
      return <Tablet {...props} />;
    case "laptop":
      return <Laptop {...props} />;
    case "desktop":
      return <Monitor {...props} />;
    case "console":
    case "handheld":
      return <Gamepad2 {...props} />;
    case "tv":
      return <Tv {...props} />;
    case "speaker":
      return <Speaker {...props} />;
  }
}

const STAGE_TONE: Record<StageId, { bg: string; fg: string }> = {
  checked_in: { bg: "var(--lp-blue-bg)", fg: "var(--lp-blue-fg)" },
  approved: { bg: "var(--lp-violet-bg)", fg: "var(--lp-violet-fg)" },
  repairing: { bg: "var(--lp-amber-bg)", fg: "var(--lp-amber-fg)" },
  ready: { bg: "var(--lp-green-bg)", fg: "var(--lp-green-fg)" },
  collected: { bg: "var(--lp-surface)", fg: "var(--lp-muted)" },
};

export function StagePill({ stage, className = "" }: { stage: StageId; className?: string }) {
  const tone = STAGE_TONE[stage];
  const label = STAGES.find((s) => s.id === stage)?.label ?? stage;
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-bold ${className}`}
      style={{ backgroundColor: tone.bg, color: tone.fg }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: "currentColor" }} aria-hidden="true" />
      {label}
    </span>
  );
}

/** The 5-stop track on the repair screen — the same words as the guide map. */
export function StatusTrack({ stage }: { stage: StageId }) {
  // Reached stages are ticked; the next one is highlighted — same as the guide map.
  const current = stageIndex(stage);
  return (
    <ol className="flex items-start" aria-label="Repair progress">
      {STAGES.map((s, i) => {
        const done = i <= current;
        const active = i === current + 1;
        return (
          <li key={s.id} className="relative flex min-w-0 flex-1 flex-col items-center text-center">
            {i > 0 ? (
              <span
                aria-hidden="true"
                className="absolute right-1/2 top-[13px] h-[2px] w-full"
                style={{
                  backgroundColor: i <= current ? "var(--lp-done)" : i === current + 1 ? "var(--lp-accent)" : "var(--lp-border)",
                  transition: "background-color 400ms ease-out",
                }}
              />
            ) : null}
            <span
              className={`relative z-[1] flex h-7 w-7 items-center justify-center rounded-full border-2 text-[11px] font-bold ${done ? "demo-check-pop" : ""}`}
              style={{
                backgroundColor: done ? "var(--lp-done)" : "var(--lp-card)",
                borderColor: done ? "var(--lp-done)" : active ? "var(--lp-accent)" : "var(--lp-border-strong)",
                color: done ? "#ffffff" : active ? "var(--lp-accent-ink)" : "var(--lp-faint)",
                boxShadow: active ? "0 0 0 4px var(--lp-accent-soft)" : "none",
              }}
              aria-current={active ? "step" : undefined}
              aria-label={`${s.label}${done ? ", done" : active ? ", next" : ""}`}
            >
              {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" /> : i + 1}
            </span>
            <span
              className="mt-1.5 w-full break-words px-0.5 text-[10.5px] font-semibold leading-tight @[480px]/app:text-[11.5px]"
              style={{ color: active ? "var(--lp-ink)" : done ? "var(--lp-muted)" : "var(--lp-faint)" }}
            >
              {s.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function Card({
  title,
  action,
  children,
  className = "",
}: {
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-[16px] border p-4 ${className}`}
      style={{ backgroundColor: "var(--lp-card)", borderColor: "var(--lp-border)" }}
    >
      {title ? (
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-[13px] font-bold uppercase tracking-[0.06em]" style={{ color: "var(--lp-faint)" }}>
            {title}
          </h3>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** A bottom sheet scoped to the iPad screen. */
export function Sheet({
  title,
  subtitle,
  onClose,
  children,
  footer,
  closeLabel = "Close",
  maxWidth = 640,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  closeLabel?: string;
  maxWidth?: number;
}) {
  return (
    <div className="absolute inset-0 z-30 flex items-end justify-center @[640px]/app:items-center">
      <div className="demo-sheet-scrim absolute inset-0" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="false"
        aria-label={title}
        className="demo-sheet relative flex max-h-[94%] w-full flex-col rounded-t-[22px] border shadow-2xl @[640px]/app:mx-6 @[640px]/app:rounded-[22px]"
        style={{
          maxWidth,
          backgroundColor: "var(--lp-bg)",
          borderColor: "var(--lp-border)",
          boxShadow: "var(--lp-shadow-float)",
        }}
      >
        <div className="flex items-start justify-between gap-3 px-5 pb-2 pt-4">
          <div className="min-w-0">
            <h2 className="text-[18px] font-extrabold tracking-[-0.02em]" style={{ color: "var(--lp-ink)" }}>
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-0.5 truncate text-[13px]" style={{ color: "var(--lp-faint)" }}>
                {subtitle}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full"
            style={{ backgroundColor: "var(--lp-surface)", color: "var(--lp-muted)" }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div data-scroll-area className="demo-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-3 pt-1">
          {children}
        </div>
        {footer ? (
          <div className="border-t px-5 py-3.5" style={{ borderColor: "var(--lp-border)" }}>
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function ScreenHeader({
  title,
  subtitle,
  back,
  right,
  sticky = false,
}: {
  title: string;
  subtitle?: string;
  back?: { label: string; onClick: () => void; coach?: React.HTMLAttributes<HTMLButtonElement> };
  right?: React.ReactNode;
  /**
   * Pin the header to the top of the screen while the body scrolls, so the
   * guide moving to the next button never pushes the ticket's title off.
   */
  sticky?: boolean;
}) {
  return (
    <div
      data-sticky-head={sticky ? "true" : undefined}
      className={
        sticky
          ? "sticky -top-5 z-10 -mx-4 -mt-5 mb-4 flex items-start justify-between gap-3 border-b px-4 pb-3 pt-5 @[640px]/app:-mx-7 @[640px]/app:px-7"
          : "mb-5 flex items-start justify-between gap-3"
      }
      style={sticky ? { backgroundColor: "var(--lp-bg)", borderColor: "var(--lp-border)" } : undefined}
    >
      <div className="min-w-0">
        {back ? (
          <button
            type="button"
            onClick={back.onClick}
            className="mb-1.5 inline-flex cursor-pointer items-center gap-1 rounded-md text-[13px] font-semibold"
            style={{ color: "var(--lp-accent-ink)" }}
            {...back.coach}
          >
            <span aria-hidden="true">‹</span> {back.label}
          </button>
        ) : null}
        <h1
          className="truncate text-[22px] font-extrabold tracking-[-0.025em] @[640px]/app:text-[26px]"
          style={{ color: "var(--lp-ink)" }}
        >
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-0.5 truncate text-[13.5px]" style={{ color: "var(--lp-faint)" }}>
            {subtitle}
          </p>
        ) : null}
      </div>
      {right}
    </div>
  );
}
