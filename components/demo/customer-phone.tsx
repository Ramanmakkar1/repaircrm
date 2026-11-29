"use client";

import * as React from "react";
import { Check, ChevronLeft, FileText, Lock, MessageSquare, Star, X } from "lucide-react";

import {
  formatMoney,
  getRepair,
  type DemoAction,
  type DemoState,
  type PhoneMessage,
  type StoryPreset,
} from "@/lib/demo-story";
import { useCoach } from "./coach";

export function PhoneFrame({
  children,
  screenRef,
  onClickCapture,
  label,
}: {
  children: React.ReactNode;
  screenRef?: React.Ref<HTMLDivElement>;
  onClickCapture?: (e: React.MouseEvent) => void;
  label: string;
}) {
  return (
    <div
      className="demo-phone-frame relative rounded-[46px] border-[9px] p-0"
      style={{
        backgroundColor: "var(--lp-bezel)",
        borderColor: "var(--lp-bezel)",
        boxShadow: "0 0 0 1.5px var(--lp-bezel-border), var(--lp-shadow-tablet)",
      }}
      aria-label={label}
      role="region"
    >
      <div
        ref={screenRef}
        onClickCapture={onClickCapture}
        className="relative flex h-full flex-col overflow-hidden rounded-[37px]"
        style={{ backgroundColor: "var(--lp-bg)" }}
      >
        {/* Status bar + island */}
        <div className="relative flex h-10 shrink-0 items-center justify-between px-6 pt-1 text-[12px] font-bold" style={{ color: "var(--lp-ink)" }}>
          <span className="lp-nums">9:41</span>
          <span
            aria-hidden="true"
            className="absolute left-1/2 top-2 h-[22px] w-[78px] -translate-x-1/2 rounded-full"
            style={{ backgroundColor: "#000" }}
          />
          <span className="flex items-center gap-1" aria-hidden="true">
            <span className="inline-block h-2.5 w-4 rounded-[3px] border-[1.5px]" style={{ borderColor: "currentColor" }} />
          </span>
        </div>
        {children}
        <div aria-hidden="true" className="flex h-5 shrink-0 items-center justify-center">
          <span className="h-1 w-24 rounded-full opacity-30" style={{ backgroundColor: "var(--lp-ink)" }} />
        </div>
      </div>
    </div>
  );
}

function LinkCard({
  icon,
  title,
  url,
  cta,
  coachProps,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  url: string;
  cta?: string;
  coachProps?: ReturnType<ReturnType<typeof useCoach>>;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      {...coachProps}
      onClick={onClick}
      className="mt-1.5 block w-full cursor-pointer overflow-hidden rounded-[14px] border text-left"
      style={{ borderColor: "var(--lp-border)", backgroundColor: "var(--lp-card)" }}
    >
      <span className="flex items-center gap-2.5 px-3 py-2.5">
        <span
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]"
          style={{ backgroundColor: "var(--lp-accent-soft)", color: "var(--lp-accent-ink)" }}
        >
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[12.5px] font-bold" style={{ color: "var(--lp-ink)" }}>
            {title}
          </span>
          <span className="block truncate text-[11px]" style={{ color: "var(--lp-faint)" }}>
            {url}
          </span>
        </span>
      </span>
      {cta ? (
        <span
          className="block border-t py-2 text-center text-[13px] font-bold"
          style={{ borderColor: "var(--lp-border)", color: "var(--lp-accent-ink)" }}
        >
          {cta}
        </span>
      ) : null}
    </button>
  );
}

function MessagesView({
  state,
  preset,
  dispatch,
}: {
  state: DemoState;
  preset: StoryPreset;
  dispatch: (a: DemoAction) => void;
}) {
  const coach = useCoach();
  const listRef = React.useRef<HTMLDivElement>(null);
  const count = state.phone.messages.length;

  React.useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [count]);

  return (
    <>
      <div className="flex shrink-0 flex-col items-center border-b pb-2.5 pt-1" style={{ borderColor: "var(--lp-border)" }}>
        <span
          className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[17px] font-extrabold"
          style={{ backgroundColor: "var(--lp-accent)", color: "var(--lp-accent-fg)" }}
          aria-hidden="true"
        >
          {preset.shopName.slice(0, 1)}
        </span>
        <span className="mt-1 max-w-[85%] truncate text-[12px] font-semibold" style={{ color: "var(--lp-ink)" }}>
          {preset.shopName}
        </span>
      </div>
      <div ref={listRef} data-scroll-area className="demo-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-3 pt-3">
        <p className="mb-3 text-center text-[10.5px] font-semibold" style={{ color: "var(--lp-faint)" }}>
          Text Message · Today
        </p>
        <div className="flex flex-col gap-2.5">
          {state.phone.messages.map((m, i) => (
            <div key={m.id} className={`max-w-[88%] ${i === count - 1 ? "demo-msg-new" : ""}`}>
              <div className="demo-msg-in rounded-[18px] rounded-bl-[6px] px-3 py-2 text-[13px] leading-snug">
                {m.text}
                {m.link ? (
                  <span className="block truncate font-semibold" style={{ color: "var(--lp-accent-ink)" }}>
                    {m.link}
                  </span>
                ) : null}
              </div>
              {m.kind === "estimate" ? (
                <LinkCard
                  icon={<FileText className="h-4.5 w-4.5" aria-hidden="true" />}
                  title={`Quote from ${preset.shopName}`}
                  url={m.link ?? ""}
                  cta="View quote"
                  coachProps={coach("phone-open-quote")}
                  onClick={() => dispatch({ type: "phoneOpenQuote" })}
                />
              ) : m.kind === "review" ? (
                <LinkCard
                  icon={<Star className="h-4.5 w-4.5" aria-hidden="true" />}
                  title="How did we do?"
                  url={m.link ?? ""}
                />
              ) : null}
              <p className="mt-0.5 pl-1 text-[10px]" style={{ color: "var(--lp-faint)" }}>
                {m.time}
              </p>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function QuoteView({
  state,
  preset,
  dispatch,
}: {
  state: DemoState;
  preset: StoryPreset;
  dispatch: (a: DemoAction) => void;
}) {
  const coach = useCoach();
  const repair = getRepair(state, state.phone.quoteRepairId);
  if (!repair) return null;
  const price = formatMoney(repair.priceCents);
  const confirming = state.phone.screen === "confirm";
  const approved = state.phone.screen === "approved";

  if (approved) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 text-center">
        <span
          className="demo-pop inline-flex h-16 w-16 items-center justify-center rounded-full"
          style={{ backgroundColor: "var(--lp-green-bg)", color: "var(--lp-green-fg)" }}
        >
          <Check className="h-8 w-8" strokeWidth={3} aria-hidden="true" />
        </span>
        <p className="mt-4 text-[19px] font-extrabold tracking-[-0.02em]" style={{ color: "var(--lp-ink)" }}>
          Thanks, {repair.customerFirst}!
        </p>
        <p className="mt-1.5 text-[13px] leading-relaxed" style={{ color: "var(--lp-muted)" }}>
          {preset.shopName} is on it. You’ll get a text when your {repair.device} is ready.
        </p>
        <button
          type="button"
          onClick={() => dispatch({ type: "phoneBack" })}
          className="mt-5 cursor-pointer text-[13px] font-bold"
          style={{ color: "var(--lp-accent-ink)" }}
        >
          Back to messages
        </button>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center gap-2 px-3 pb-2">
        <button
          type="button"
          onClick={() => dispatch({ type: "phoneBack" })}
          aria-label="Back to messages"
          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full"
          style={{ color: "var(--lp-accent-ink)" }}
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <span
          className="flex min-w-0 flex-1 items-center justify-center gap-1 rounded-full px-3 py-1 text-[11.5px] font-semibold"
          style={{ backgroundColor: "var(--lp-surface)", color: "var(--lp-muted)" }}
        >
          <Lock className="h-3 w-3" aria-hidden="true" /> rh.link
        </span>
        <span className="w-8" />
      </div>
      <div data-scroll-area className="demo-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-3">
        <p className="text-[11px] font-bold uppercase tracking-[0.08em]" style={{ color: "var(--lp-accent-ink)" }}>
          {preset.shopName}
        </p>
        <h3 className="mt-1 text-[20px] font-extrabold tracking-[-0.02em]" style={{ color: "var(--lp-ink)" }}>
          Quote #{repair.number}
        </h3>
        <p className="text-[12.5px]" style={{ color: "var(--lp-faint)" }}>
          {repair.device} · Valid for 7 days
        </p>
        <div className="mt-4 rounded-[14px] border p-3" style={{ borderColor: "var(--lp-border)" }}>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.06em]" style={{ color: "var(--lp-faint)" }}>
            What we would do
          </p>
          <div className="flex items-start justify-between gap-2 text-[13px]">
            <span style={{ color: "var(--lp-ink)" }} className="font-semibold">
              {repair.problem} repair
              <span className="block text-[11.5px] font-medium" style={{ color: "var(--lp-faint)" }}>
                Parts and labour
              </span>
            </span>
            <span className="lp-nums font-bold" style={{ color: "var(--lp-ink)" }}>
              {price}
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between border-t pt-2.5" style={{ borderColor: "var(--lp-border)" }}>
            <span className="text-[13px] font-bold" style={{ color: "var(--lp-ink)" }}>
              Total
            </span>
            <span className="lp-nums text-[17px] font-extrabold" style={{ color: "var(--lp-ink)" }}>
              {price}
            </span>
          </div>
        </div>
        <p className="mt-3 text-[12px] leading-relaxed" style={{ color: "var(--lp-muted)" }}>
          <span className="font-bold" style={{ color: "var(--lp-ink)" }}>
            Notes from the shop:
          </span>{" "}
          Ready the same day. 90-day warranty on the part.
        </p>
      </div>
      <div className="flex shrink-0 gap-2 border-t px-3 py-2.5" style={{ borderColor: "var(--lp-border)" }}>
        <button
          type="button"
          aria-disabled="true"
          className="h-11 flex-1 cursor-default rounded-[12px] text-[13px] font-semibold"
          style={{ backgroundColor: "var(--lp-surface)", color: "var(--lp-muted)" }}
        >
          No thanks
        </button>
        <button
          type="button"
          {...coach("phone-approve")}
          onClick={() => dispatch({ type: "phoneApprove" })}
          className="demo-btn-primary h-11 flex-[1.5] cursor-pointer text-[13.5px]"
        >
          Approve {price}
        </button>
      </div>

      {confirming ? (
        <div className="absolute inset-0 z-10 flex items-end">
          <div className="demo-sheet-scrim absolute inset-0" aria-hidden="true" />
          <div
            role="dialog"
            aria-label="Go ahead with this repair?"
            className="demo-sheet relative w-full rounded-t-[22px] px-4 pb-3 pt-4"
            style={{ backgroundColor: "var(--lp-bg)" }}
          >
            <p className="text-[16px] font-extrabold tracking-[-0.02em]" style={{ color: "var(--lp-ink)" }}>
              Go ahead with this repair?
            </p>
            <p className="mt-1 text-[12.5px] leading-snug" style={{ color: "var(--lp-muted)" }}>
              {price} for your {repair.device}. You can add a signature.
            </p>
            <div
              className="mt-3 flex h-[64px] items-center justify-center rounded-[12px] border border-dashed"
              style={{ borderColor: "var(--lp-border-strong)" }}
              aria-hidden="true"
            >
              <svg viewBox="0 0 160 40" className="h-9 w-36" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" style={{ color: "var(--lp-ink)" }}>
                <path d="M6 28c8-14 14-18 18-12s-6 16 2 10 10-20 16-14-4 18 4 12 10-14 16-10 2 10 8 8 10-10 16-8 6 6 12 4 12-6 20-4" />
              </svg>
            </div>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => dispatch({ type: "phoneBack" })}
                className="h-11 flex-1 cursor-pointer rounded-[12px] text-[13px] font-semibold"
                style={{ backgroundColor: "var(--lp-surface)", color: "var(--lp-ink)" }}
              >
                Back
              </button>
              <button
                type="button"
                {...coach("phone-confirm")}
                onClick={() => dispatch({ type: "phoneConfirm" })}
                className="demo-btn-primary h-11 flex-[1.5] cursor-pointer text-[13.5px]"
              >
                Yes, go ahead
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function CustomerPhoneScreen({
  state,
  preset,
  dispatch,
}: {
  state: DemoState;
  preset: StoryPreset;
  dispatch: (a: DemoAction) => void;
}) {
  return state.phone.screen === "messages" ? (
    <MessagesView state={state} preset={preset} dispatch={dispatch} />
  ) : (
    <QuoteView state={state} preset={preset} dispatch={dispatch} />
  );
}

export function PhoneBanner({
  message,
  customerFirst,
  shopName,
  onView,
  onClose,
}: {
  message: PhoneMessage;
  customerFirst: string;
  shopName: string;
  onView: () => void;
  onClose: () => void;
}) {
  return (
    <div
      key={message.id}
      role="status"
      className="demo-banner w-[min(340px,calc(100vw-32px))] rounded-[20px] border p-3 backdrop-blur-md"
      style={{
        backgroundColor: "color-mix(in srgb, var(--lp-card) 92%, transparent)",
        borderColor: "var(--lp-border)",
        boxShadow: "var(--lp-shadow-float)",
      }}
    >
      <div className="flex items-start gap-2.5">
        <span
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]"
          style={{ backgroundColor: "#22c55e", color: "#ffffff" }}
          aria-hidden="true"
        >
          <MessageSquare className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center justify-between gap-2 text-[11px] font-semibold" style={{ color: "var(--lp-faint)" }}>
            <span className="truncate">On {customerFirst}&apos;s phone</span>
            <span>now</span>
          </p>
          <p className="truncate text-[13px] font-bold" style={{ color: "var(--lp-ink)" }}>
            {shopName}
          </p>
          <p className="line-clamp-2 text-[12.5px] leading-snug" style={{ color: "var(--lp-muted)" }}>
            {message.text}
          </p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={onView}
              data-banner-action
              className="h-8 cursor-pointer rounded-[9px] px-3 text-[12px] font-bold"
              style={{ backgroundColor: "var(--lp-accent-soft)", color: "var(--lp-accent-ink)" }}
            >
              View
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          data-banner-action
          aria-label="Dismiss notification"
          className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full"
          style={{ color: "var(--lp-faint)" }}
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
