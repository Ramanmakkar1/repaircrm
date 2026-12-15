"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  MousePointerClick,
  Play,
  RotateCcw,
  Square,
} from "lucide-react";

import {
  STAGES,
  hintParts,
  type ExtraId,
  type ExtraStory,
  type StoryBeat,
  type StoryStep,
} from "@/lib/demo-story";

export type TourMode = "intro" | "story" | "extra" | "finish" | "explore";

export interface GuideProps {
  mode: TourMode;
  shopName: string | null;
  steps: readonly StoryStep[];
  stepIndex: number;
  activeStep: StoryStep | null;
  beat: StoryBeat | null;
  beatIndex: number;
  justDone: boolean;
  completed: readonly string[];
  extras: readonly ExtraStory[];
  completedExtras: readonly ExtraId[];
  autoplay: boolean;
  stuck: boolean;
  nudgeKey: number;
  salesLabel: string | null;
  stockLabel: string | null;
  onJump: (index: number) => void;
  onBack: () => void;
  onDoItForMe: () => void;
  onStopAuto: () => void;
  onStartExtra: (id: ExtraId) => void;
  onSkip: () => void;
  onRestart: () => void;
  onResumeTour: () => void;
  onCta: () => void;
}

/* ---------------------------------------------------------------- */
/* Pieces                                                            */
/* ---------------------------------------------------------------- */

function WorkflowMap({
  mode,
  stepIndex,
  completed,
  steps,
  justDone,
  onJump,
}: Pick<GuideProps, "mode" | "stepIndex" | "completed" | "steps" | "justDone" | "onJump">) {
  const enabled = steps.length > 0;
  return (
    <ol className="flex items-start" aria-label="The repair workflow">
      {STAGES.map((stage, i) => {
        const stepId = steps[i]?.id;
        const done = (stepId ? completed.includes(stepId) : false) || (mode === "story" && i === stepIndex && justDone);
        const current = mode === "story" && i === stepIndex && !justDone;
        return (
          <li key={stage.id} className="relative flex min-w-0 flex-1 flex-col items-center">
            {i > 0 ? (
              <span
                aria-hidden="true"
                className="absolute right-1/2 top-[13px] h-[2px] w-full"
                style={{
                  backgroundColor: done || current ? "var(--lp-done)" : "var(--lp-border)",
                  transition: "background-color 400ms ease-out",
                }}
              />
            ) : null}
            <button
              type="button"
              disabled={!enabled}
              onClick={() => onJump(i)}
              aria-current={current ? "step" : undefined}
              aria-label={`${stage.label}${done ? " (done)" : current ? " (current step)" : ""}. Jump to this step`}
              className="relative z-[1] flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-2 text-[11px] font-bold transition-colors disabled:cursor-default"
              style={{
                backgroundColor: done ? "var(--lp-done)" : current ? "var(--lp-accent)" : "var(--lp-card)",
                borderColor: done ? "var(--lp-done)" : current ? "var(--lp-accent)" : "var(--lp-border-strong)",
                color: done || current ? "#ffffff" : "var(--lp-faint)",
                boxShadow: current ? "0 0 0 4px var(--lp-accent-soft)" : "none",
              }}
            >
              {done ? <Check className="demo-check-pop h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" /> : i + 1}
            </button>
            <span
              className="mt-1.5 w-full px-0.5 text-center text-[10px] font-semibold leading-tight xl:text-[11px]"
              style={{ color: current ? "var(--lp-ink)" : done ? "var(--lp-muted)" : "var(--lp-faint)" }}
            >
              {stage.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function Instruction({ beat, inherit = false }: { beat: StoryBeat; inherit?: boolean }) {
  const { before, label, after } = hintParts(beat);
  return (
    <>
      {before}
      <strong className="font-extrabold" style={{ color: inherit ? "inherit" : "var(--lp-ink)" }}>
        {label}
      </strong>
      {after}
    </>
  );
}

function HappenedList({
  title,
  items,
}: {
  title: string;
  items: { id: string; happened: string; realApp: string }[];
}) {
  const [open, setOpen] = React.useState<string | null>(null);
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="mb-2 text-[12px] font-bold uppercase tracking-[0.07em]" style={{ color: "var(--lp-faint)" }}>
        {title}
      </h3>
      <ul className="flex flex-col gap-1.5">
        {items.map((item) => {
          const expanded = open === item.id;
          return (
            <li
              key={item.id}
              className="demo-fade-up rounded-[12px] border px-3 py-2.5"
              style={{ borderColor: "var(--lp-border)", backgroundColor: "var(--lp-card-subtle)" }}
            >
              <div className="flex items-start gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={3} style={{ color: "var(--lp-done)" }} aria-hidden="true" />
                <p className="text-[13px] font-medium leading-snug" style={{ color: "var(--lp-ink)" }}>
                  {item.happened}
                </p>
              </div>
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setOpen(expanded ? null : item.id)}
                className="ml-6 mt-1 inline-flex cursor-pointer items-center gap-1 text-[12px] font-bold"
                style={{ color: "var(--lp-accent-ink)" }}
              >
                How the real app does it
                {expanded ? <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" /> : <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />}
              </button>
              {expanded ? (
                <p className="demo-fade-up ml-6 mt-1.5 text-[12.5px] leading-relaxed" style={{ color: "var(--lp-muted)" }}>
                  {item.realApp}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* Main blocks                                                       */
/* ---------------------------------------------------------------- */

function StepBlock(props: GuideProps) {
  const { mode, activeStep, beat, beatIndex, justDone, autoplay, stuck, nudgeKey, stepIndex, steps, onDoItForMe, onStopAuto, onBack } = props;
  if (!activeStep) return null;
  const isExtra = mode === "extra";
  const stage = activeStep.stage ? STAGES.find((s) => s.id === activeStep.stage) : null;
  const total = activeStep.beats.length;

  return (
    <div key={`${activeStep.id}`} className="demo-guide-step-in">
      <p className="text-[11.5px] font-bold uppercase tracking-[0.08em]" style={{ color: "var(--lp-accent-ink)" }}>
        {isExtra ? "Extra" : `Step ${stepIndex + 1} of ${steps.length}`}
        {stage ? ` · ${stage.label}` : ""}
      </p>
      <h2 className="mt-1 text-[20px] font-extrabold leading-tight tracking-[-0.025em]" style={{ color: "var(--lp-ink)" }}>
        {activeStep.title}
      </h2>
      <p className="mt-1.5 text-[14px] leading-snug" style={{ color: "var(--lp-muted)" }}>
        {activeStep.scene}
      </p>

      {justDone ? (
        <div
          className="demo-pop mt-4 rounded-[14px] border p-3.5"
          style={{ backgroundColor: "var(--lp-green-bg)", borderColor: "transparent" }}
          role="status"
        >
          <p className="flex items-center gap-2 text-[14px] font-extrabold" style={{ color: "var(--lp-green-fg)" }}>
            <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" /> Done
          </p>
          <p className="mt-1 text-[13px] leading-snug" style={{ color: "var(--lp-green-fg)" }}>
            {activeStep.happened}
          </p>
        </div>
      ) : beat ? (
        <div
          key={`do-${nudgeKey}`}
          className={`mt-4 rounded-[14px] border p-3.5 ${nudgeKey > 0 ? "demo-shake" : ""}`}
          style={{ backgroundColor: "var(--lp-accent-soft)", borderColor: "var(--lp-brand-badge-border)" }}
        >
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-[0.07em]" style={{ color: "var(--lp-accent-ink)" }}>
              <MousePointerClick className="h-3.5 w-3.5" aria-hidden="true" /> Do this
            </span>
            {total > 1 ? (
              <span className="flex items-center gap-1" aria-label={`Tap ${beatIndex + 1} of ${total}`}>
                {activeStep.beats.map((b, i) => (
                  <span
                    key={`${b.coach}-${i}`}
                    className="h-1.5 rounded-full transition-all duration-300"
                    style={{
                      width: i === beatIndex ? 14 : 6,
                      backgroundColor: i < beatIndex ? "var(--lp-done)" : i === beatIndex ? "var(--lp-accent)" : "var(--lp-border-strong)",
                    }}
                  />
                ))}
              </span>
            ) : null}
          </div>
          <p key={beat.coach + beatIndex} className="demo-fade-up text-[15px] leading-snug" style={{ color: "var(--lp-ink)" }}>
            <Instruction beat={beat} />
          </p>
          <div className="mt-3 flex items-center gap-2">
            {autoplay ? (
              <button
                type="button"
                onClick={onStopAuto}
                className="demo-btn-quiet inline-flex h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap px-3.5 text-[13px]"
              >
                <Square className="h-3.5 w-3.5" aria-hidden="true" /> Stop
              </button>
            ) : (
              <button
                type="button"
                onClick={onDoItForMe}
                data-demo-autoplay
                className={`${stuck ? "demo-btn-primary demo-attention" : "demo-btn-quiet"} inline-flex h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap px-3.5 text-[13px]`}
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" /> Do it for me
              </button>
            )}
            {!isExtra && (stepIndex > 0 || beatIndex > 0) ? (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex h-10 cursor-pointer items-center gap-1 whitespace-nowrap rounded-[10px] px-2 text-[13px] font-semibold"
                style={{ color: "var(--lp-muted)" }}
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> {beatIndex > 0 ? "Restart step" : "Back"}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function IntroBlock() {
  return (
    <div className="demo-guide-step-in">
      <p className="text-[11.5px] font-bold uppercase tracking-[0.08em]" style={{ color: "var(--lp-accent-ink)" }}>
        About 1 minute
      </p>
      <h2 className="mt-1 text-[20px] font-extrabold leading-tight tracking-[-0.025em]" style={{ color: "var(--lp-ink)" }}>
        One repair, start to finish
      </h2>
      <p className="mt-1.5 text-[14px] leading-relaxed" style={{ color: "var(--lp-muted)" }}>
        You’ll check in a customer’s device, get their OK on the price, fix it, and get paid. These are the
        same five steps your shop runs on every day.
      </p>
      <div
        className="mt-4 flex items-start gap-2.5 rounded-[14px] border p-3.5 text-[14px] leading-snug"
        style={{ backgroundColor: "var(--lp-accent-soft)", borderColor: "var(--lp-brand-badge-border)", color: "var(--lp-ink)" }}
      >
        <MousePointerClick className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--lp-accent-ink)" }} aria-hidden="true" />
        <span>
          <strong className="font-extrabold">Start in the iPad:</strong> pick what you fix. After that, just tap
          whatever is highlighted, or press <strong className="font-extrabold">Do it for me</strong>.
        </span>
      </div>
    </div>
  );
}

function FinishBlock(props: GuideProps) {
  const { extras, completedExtras, onStartExtra, onCta } = props;
  return (
    <div className="demo-guide-step-in">
      <span
        className="demo-pop inline-flex h-11 w-11 items-center justify-center rounded-full"
        style={{ backgroundColor: "var(--lp-green-bg)", color: "var(--lp-green-fg)" }}
      >
        <Check className="h-6 w-6" strokeWidth={3} aria-hidden="true" />
      </span>
      <h2 className="mt-2.5 text-[20px] font-extrabold leading-tight tracking-[-0.025em]" style={{ color: "var(--lp-ink)" }}>
        That’s the whole repair loop
      </h2>
      <p className="mt-1.5 text-[14px] leading-relaxed" style={{ color: "var(--lp-muted)" }}>
        Checked in, approved, repaired, ready, collected. The iPad is yours now: everything works, nothing is saved.
      </p>

      {extras.length > 0 ? (
        <div className="mt-4">
          <h3 className="mb-2 text-[12px] font-bold uppercase tracking-[0.07em]" style={{ color: "var(--lp-faint)" }}>
            Want more? Try an extra
          </h3>
          <ul className="flex flex-col gap-1.5">
            {extras.map((extra) => {
              const done = completedExtras.includes(extra.id);
              return (
                <li key={extra.id}>
                  <button
                    type="button"
                    onClick={() => onStartExtra(extra.id)}
                    className="demo-tile flex w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-left"
                  >
                    <span
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: done ? "var(--lp-green-bg)" : "var(--lp-accent-soft)",
                        color: done ? "var(--lp-green-fg)" : "var(--lp-accent-ink)",
                      }}
                    >
                      {done ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13.5px] font-bold" style={{ color: "var(--lp-ink)" }}>
                        {extra.title}
                      </span>
                      <span className="block truncate text-[12px]" style={{ color: "var(--lp-faint)" }}>
                        {extra.blurb}
                      </span>
                    </span>
                    <span className="shrink-0 text-[11.5px] font-semibold" style={{ color: "var(--lp-faint)" }}>
                      {done ? "Again" : extra.minutes}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      <div className="mt-4 flex flex-col gap-2">
        <Link href="/signup" onClick={onCta} className="lp-btn-primary !min-h-[46px] w-full !rounded-[12px] !text-[14.5px]">
          Start free with your own shop
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

function ExploreBlock(props: GuideProps) {
  const { onResumeTour, onCta, completed, steps, salesLabel, stockLabel } = props;
  const tourDone = steps.length > 0 && completed.length >= steps.length;
  return (
    <div className="demo-guide-step-in">
      <p className="text-[11.5px] font-bold uppercase tracking-[0.08em]" style={{ color: "var(--lp-accent-ink)" }}>
        Free explore
      </p>
      <h2 className="mt-1 text-[20px] font-extrabold leading-tight tracking-[-0.025em]" style={{ color: "var(--lp-ink)" }}>
        Look around on your own
      </h2>
      <ul className="mt-2 flex flex-col gap-1.5 text-[13.5px] leading-snug" style={{ color: "var(--lp-muted)" }}>
        <li>• Open any repair and press its next step.</li>
        <li>• Check in another device from the Counter.</li>
        {stockLabel ? <li>• Order and receive parts in {stockLabel}.</li> : null}
        {salesLabel ? <li>• Ring up accessories in {salesLabel}.</li> : null}
        <li>• Tap the name at the top to see the technician’s view.</li>
      </ul>
      <div className="mt-4 flex flex-col gap-2">
        <button type="button" onClick={onResumeTour} className="demo-btn-quiet inline-flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 text-[14px]">
          <Compass className="h-4 w-4" aria-hidden="true" /> {tourDone ? "Back to the finish line" : "Back to the guided tour"}
        </button>
        <Link href="/signup" onClick={onCta} className="lp-btn-primary !min-h-[46px] w-full !rounded-[12px] !text-[14.5px]">
          Start free with your own shop
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

function GuideBody(props: GuideProps) {
  const { mode, steps, completed, extras, completedExtras, onSkip, onRestart, shopName } = props;
  const happened = steps
    .filter((s) => completed.includes(s.id))
    .map((s) => ({ id: s.id, happened: s.happened, realApp: s.realApp }));
  const extrasHappened = extras
    .filter((e) => completedExtras.includes(e.id))
    .map((e) => ({ id: e.id, happened: e.happened, realApp: e.realApp }));

  return (
    <div className="flex flex-col gap-5">
      <WorkflowMap {...props} />
      {mode === "intro" ? <IntroBlock /> : null}
      {mode === "story" || mode === "extra" ? <StepBlock {...props} /> : null}
      {mode === "finish" ? <FinishBlock {...props} /> : null}
      {mode === "explore" ? <ExploreBlock {...props} /> : null}
      <HappenedList title={mode === "finish" ? "What you just did" : "What happened"} items={happened} />
      <HappenedList title="Extras" items={extrasHappened} />
      {shopName ? (
        <div className="flex items-center justify-between gap-2 border-t pt-3 text-[12.5px] font-semibold" style={{ borderColor: "var(--lp-border)" }}>
          {mode === "story" || mode === "extra" || mode === "intro" ? (
            <button type="button" onClick={onSkip} className="cursor-pointer hover:underline" style={{ color: "var(--lp-faint)" }}>
              Skip to free explore
            </button>
          ) : (
            <span />
          )}
          <button type="button" onClick={onRestart} className="inline-flex cursor-pointer items-center gap-1 hover:underline" style={{ color: "var(--lp-faint)" }}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Restart
          </button>
        </div>
      ) : null}
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* Wrappers                                                          */
/* ---------------------------------------------------------------- */

export function GuideRail(props: GuideProps) {
  return (
    <aside
      aria-label="Guided tour"
      data-demo-guide="desktop"
      className="demo-guide-rail hidden w-[288px] shrink-0 flex-col self-start overflow-hidden rounded-[22px] border lg:sticky lg:top-[68px] lg:flex xl:w-[340px]"
      style={{
        backgroundColor: "var(--lp-card)",
        borderColor: "var(--lp-border)",
        boxShadow: "var(--lp-shadow-card)",
        maxHeight: "calc(100dvh - 108px)",
      }}
    >
      <div className="flex items-center gap-2 border-b px-5 py-3.5" style={{ borderColor: "var(--lp-border)" }}>
        <span
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg"
          style={{ backgroundColor: "var(--lp-accent-soft)", color: "var(--lp-accent-ink)" }}
        >
          <Compass className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="text-[14px] font-bold" style={{ color: "var(--lp-ink)" }}>
          Guided tour
        </span>
      </div>
      <div className="demo-scroll min-h-0 overflow-y-auto px-5 py-4">
        <GuideBody {...props} />
      </div>
    </aside>
  );
}

export function GuideBar(props: GuideProps) {
  const { mode, beat, justDone, activeStep, stepIndex, steps, autoplay, stuck, nudgeKey, onDoItForMe, onStopAuto } = props;
  const [expanded, setExpanded] = React.useState(false);

  let chip: React.ReactNode = <Compass className="h-3.5 w-3.5" aria-hidden="true" />;
  let line: React.ReactNode = "Pick what you fix in the iPad to start";
  if ((mode === "story" || mode === "extra") && activeStep) {
    chip = justDone ? <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" /> : mode === "extra" ? "+" : `${stepIndex + 1}/${steps.length}`;
    line = justDone ? activeStep.happened : beat ? <Instruction beat={beat} /> : activeStep.title;
  } else if (mode === "finish") {
    chip = <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />;
    line = "Tour complete. See extras and what's next";
  } else if (mode === "explore") {
    line = "Exploring on your own. Everything works";
  }
  const showPlay = (mode === "story" || mode === "extra") && beat && !justDone;

  return (
    <div
      data-demo-guide="mobile"
      data-mobile-expanded={expanded ? "true" : "false"}
      className="fixed inset-x-2 bottom-2 z-50 rounded-[18px] border lg:hidden"
      style={{ backgroundColor: "var(--lp-card)", borderColor: "var(--lp-border-strong)", boxShadow: "var(--lp-shadow-float)" }}
    >
      <div key={`bar-${nudgeKey}`} className={`flex items-center gap-2.5 px-3 py-2.5 ${nudgeKey > 0 ? "demo-shake" : ""}`}>
        <span
          className="inline-flex h-8 min-w-8 shrink-0 items-center justify-center rounded-[9px] px-1.5 text-[12px] font-extrabold"
          style={{
            backgroundColor: justDone || mode === "finish" ? "var(--lp-done)" : "var(--lp-accent)",
            color: "#ffffff",
          }}
        >
          {chip}
        </span>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="min-w-0 flex-1 cursor-pointer text-left text-[13.5px] leading-snug"
          style={{ color: "var(--lp-muted)" }}
        >
          <span className="line-clamp-2">{line}</span>
        </button>
        {showPlay ? (
          autoplay ? (
            <button
              type="button"
              onClick={onStopAuto}
              aria-label="Stop"
              className="demo-btn-quiet inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center"
            >
              <Square className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onDoItForMe}
              aria-label="Do it for me"
              className={`${stuck ? "demo-btn-primary demo-attention" : "demo-btn-quiet"} inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1 px-3 text-[12.5px]`}
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden min-[400px]:inline">Do it</span>
            </button>
          )
        ) : null}
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-label={expanded ? "Collapse the guide" : "Expand the guide"}
          className="inline-flex h-10 w-8 shrink-0 cursor-pointer items-center justify-center"
          style={{ color: "var(--lp-muted)" }}
        >
          {expanded ? <ChevronDown className="h-4 w-4" aria-hidden="true" /> : <ChevronUp className="h-4 w-4" aria-hidden="true" />}
        </button>
      </div>
      {expanded ? (
        <div className="demo-scroll max-h-[58dvh] overflow-y-auto border-t px-4 pb-4 pt-3" style={{ borderColor: "var(--lp-border)" }}>
          <GuideBody {...props} />
        </div>
      ) : null}
    </div>
  );
}
