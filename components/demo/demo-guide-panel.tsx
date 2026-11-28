"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";

import type { DemoGuideStep, DemoRolePreview } from "@/lib/demo-sandbox-data";

interface DemoGuidePanelProps {
  steps: readonly DemoGuideStep[];
  currentIndex: number;
  shopTypeName: string;
  rolePreview: DemoRolePreview;
  onSelectStep: (index: number) => void;
  onNext: () => void;
  onBack: () => void;
  onShowMe: (step: DemoGuideStep) => void;
  onSkip: () => void;
  onToggleRolePreview: () => void;
}

export function DemoGuidePanel({
  steps,
  currentIndex,
  shopTypeName,
  rolePreview,
  onSelectStep,
  onNext,
  onBack,
  onShowMe,
  onSkip,
  onToggleRolePreview,
}: DemoGuidePanelProps) {
  // Start collapsed on mobile so the iPad sandbox is immediately visible;
  // tapping the compact bottom bar expands the full walkthrough sheet.
  const [mobileExpanded, setMobileExpanded] = React.useState(false);
  const step = steps[currentIndex] ?? steps[0];
  const isFirst = currentIndex === 0;
  const isLast = currentIndex === steps.length - 1;
  const progressPct = Math.round(((currentIndex + 1) / steps.length) * 100);

  if (!step) return null;

  const handleShowMeClick = () => {
    onShowMe(step);
    setMobileExpanded(false);
  };

  const content = (
    <div className="flex flex-1 flex-col justify-between gap-4">
      <div className="flex flex-col gap-3.5">
        {/* Progress bar & clickable step pills */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-[12px] font-semibold">
            <span style={{ color: "var(--lp-accent-ink)" }}>
              Step {step.step} of {steps.length}
            </span>
            <span style={{ color: "var(--lp-faint)" }}>{shopTypeName}</span>
          </div>
          <div
            role="progressbar"
            aria-label="Guided demo progress"
            aria-valuemin={1}
            aria-valuemax={steps.length}
            aria-valuenow={step.step}
            className="h-1.5 w-full overflow-hidden rounded-full"
            style={{ backgroundColor: "var(--lp-surface)" }}
          >
            <div
              className="h-full rounded-full transition-[width] duration-300"
              style={{
                width: `${progressPct}%`,
                backgroundColor: "var(--lp-accent)",
              }}
            />
          </div>
          <div className="flex items-center gap-1.5 pt-0.5">
            {steps.map((s, idx) => {
              const active = idx === currentIndex;
              const done = idx < currentIndex;
              return (
                <button
                  key={s.step}
                  type="button"
                  onClick={() => onSelectStep(idx)}
                  aria-label={`Go to step ${s.step}: ${s.title}`}
                  aria-current={active ? "step" : undefined}
                  className="flex h-7 flex-1 cursor-pointer items-center justify-center rounded-md border text-[11.5px] font-bold transition-colors"
                  style={{
                    backgroundColor: active
                      ? "var(--lp-accent)"
                      : done
                        ? "var(--lp-accent-soft)"
                        : "var(--lp-surface)",
                    borderColor: active
                      ? "var(--lp-accent)"
                      : done
                        ? "var(--lp-brand-badge-border)"
                        : "var(--lp-border)",
                    color: active
                      ? "var(--lp-accent-fg)"
                      : done
                        ? "var(--lp-accent-ink)"
                        : "var(--lp-faint)",
                  }}
                >
                  {done ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    s.step
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Step heading & description */}
        <div className="pt-1">
          <h2
            className="text-[18px] font-extrabold leading-snug tracking-[-0.02em]"
            style={{ color: "var(--lp-ink)" }}
          >
            {step.title}
          </h2>
          <p
            className="mt-2 text-[14px] leading-[1.6]"
            style={{ color: "var(--lp-muted)" }}
          >
            {step.summary}
          </p>
        </div>

        {/* Tip / reassurance callout */}
        <div
          className="rounded-[14px] border p-3 text-[13px] leading-[1.5]"
          style={{
            backgroundColor: isLast
              ? "var(--lp-green-bg)"
              : "var(--lp-accent-soft)",
            borderColor: isLast
              ? "var(--lp-green-fg)"
              : "var(--lp-brand-badge-border)",
            color: isLast ? "var(--lp-green-fg)" : "var(--lp-accent-ink)",
          }}
        >
          <div className="flex items-start gap-2">
            {isLast ? (
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span className="font-medium">{step.tip}</span>
          </div>
        </div>

        {/* Interactive "Show me" button + optional TECH view toggle on Step 4 */}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={handleShowMeClick}
            className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-[11px] border px-3.5 py-2 text-[13.5px] font-bold transition-colors"
            style={{
              backgroundColor: "var(--lp-card-subtle)",
              borderColor: "var(--lp-border-strong)",
              color: "var(--lp-ink)",
            }}
          >
            <Eye className="h-4 w-4" style={{ color: "var(--lp-accent)" }} aria-hidden="true" />
            {step.actionLabel}
          </button>

          {step.showTechPrivacyNote ? (
            <button
              type="button"
              onClick={onToggleRolePreview}
              className="inline-flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border px-3 py-1.5 text-[12.5px] font-semibold transition-colors"
              style={{
                backgroundColor:
                  rolePreview === "TECH"
                    ? "var(--lp-amber-bg)"
                    : "var(--lp-surface)",
                borderColor: "var(--lp-border)",
                color:
                  rolePreview === "TECH"
                    ? "var(--lp-amber-fg)"
                    : "var(--lp-muted)",
              }}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {rolePreview === "TECH"
                ? "Viewing as TECH (money hidden) · Switch back to Owner"
                : "Try TECH role view (hides money screens)"}
            </button>
          ) : null}
        </div>
      </div>

      {/* Footer navigation controls */}
      <div
        className="flex flex-col gap-2.5 border-t pt-3.5"
        style={{ borderColor: "var(--lp-border)" }}
      >
        <div className="flex items-center gap-2">
          {!isFirst ? (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-[11px] border px-3.5 text-[13.5px] font-semibold transition-colors"
              style={{
                backgroundColor: "var(--lp-card)",
                borderColor: "var(--lp-border-strong)",
                color: "var(--lp-ink)",
              }}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back
            </button>
          ) : null}

          <button
            type="button"
            onClick={isLast ? onSkip : onNext}
            className="lp-btn-primary !min-h-[42px] flex-1 !rounded-[11px] !px-4 !text-[13.5px]"
          >
            {isLast ? "Explore iPad freely" : "Next"}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {isLast ? (
          <Link
            href="/signup"
            className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-[11px] border px-3.5 text-[13.5px] font-bold transition-colors"
            style={{
              backgroundColor: "var(--lp-accent-soft)",
              borderColor: "var(--lp-brand-badge-border)",
              color: "var(--lp-accent-ink)",
            }}
          >
            Start free with your own shop
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        ) : (
          <button
            type="button"
            onClick={onSkip}
            className="w-full cursor-pointer rounded-lg py-1.5 text-center text-[12.5px] font-semibold transition-colors hover:underline"
            style={{ color: "var(--lp-faint)" }}
          >
            Skip guide &amp; explore freely
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop right-side panel (~28% width) */}
      <aside
        aria-label="Interactive demo walkthrough"
        data-demo-guide="desktop"
        className="hidden lg:flex lg:w-[330px] xl:w-[365px] lg:shrink-0 lg:flex-col rounded-[22px] border p-5"
        style={{
          backgroundColor: "var(--lp-card)",
          borderColor: "var(--lp-border)",
          boxShadow: "var(--lp-shadow-card)",
        }}
      >
        <div
          className="mb-3.5 flex items-center justify-between gap-2 border-b pb-3"
          style={{ borderColor: "var(--lp-border)" }}
        >
          <div className="flex items-center gap-2">
            <span
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg"
              style={{
                backgroundColor: "var(--lp-accent-soft)",
                color: "var(--lp-accent-ink)",
              }}
            >
              <Compass className="h-4 w-4" aria-hidden="true" />
            </span>
            <span
              className="text-[14px] font-bold"
              style={{ color: "var(--lp-ink)" }}
            >
              Guided walkthrough
            </span>
          </div>
          <button
            type="button"
            onClick={onSkip}
            aria-label="Close guided walkthrough"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors"
            style={{ color: "var(--lp-faint)" }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {content}
      </aside>

      {/* Mobile / Tablet collapsible bottom sheet */}
      <div
        aria-label="Interactive demo walkthrough"
        data-demo-guide="mobile"
        data-mobile-expanded={mobileExpanded ? "true" : "false"}
        className="fixed inset-x-3 bottom-3 z-40 rounded-[18px] border shadow-2xl lg:hidden"
        style={{
          backgroundColor: "var(--lp-card)",
          borderColor: "var(--lp-border-strong)",
          boxShadow: "var(--lp-shadow-float)",
        }}
      >
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
          <button
            type="button"
            onClick={() => setMobileExpanded((v) => !v)}
            aria-expanded={mobileExpanded}
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
          >
            <span
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[12px] font-bold"
              style={{
                backgroundColor: "var(--lp-accent)",
                color: "var(--lp-accent-fg)",
              }}
            >
              {step.step}
            </span>
            <span className="min-w-0 flex-1">
              <span
                className="block truncate text-[13.5px] font-bold leading-tight"
                style={{ color: "var(--lp-ink)" }}
              >
                {step.title}
              </span>
              {!mobileExpanded ? (
                <span
                  className="block truncate text-[11px] font-medium"
                  style={{ color: "var(--lp-faint)" }}
                >
                  Guide step {step.step} of {steps.length} · Tap to open
                </span>
              ) : null}
            </span>
          </button>
          <div className="flex shrink-0 items-center gap-1">
            {!mobileExpanded ? (
              <button
                type="button"
                onClick={isLast ? onSkip : onNext}
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-[12px] font-bold"
                style={{
                  backgroundColor: "var(--lp-accent)",
                  color: "var(--lp-accent-fg)",
                }}
              >
                {isLast ? "Done" : "Next"}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setMobileExpanded((v) => !v)}
              aria-label={mobileExpanded ? "Collapse walkthrough" : "Expand walkthrough"}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg"
              style={{ color: "var(--lp-muted)" }}
            >
              {mobileExpanded ? (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={onSkip}
              aria-label="Close walkthrough"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg"
              style={{ color: "var(--lp-faint)" }}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {mobileExpanded ? (
          <div
            className="max-h-[56vh] overflow-y-auto border-t px-4 pb-4 pt-3"
            style={{ borderColor: "var(--lp-border)" }}
          >
            {content}
          </div>
        ) : null}
      </div>
    </>
  );
}
