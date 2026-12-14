"use client";

import { useRef, useState } from "react";
import { Mic, ShieldCheck, Sparkles } from "lucide-react";

import { SceneImage } from "@/components/stage/scene";
import { AI_PROMPT_DEMOS } from "./data";

function statusToneVars(tone: "red" | "green" | "amber") {
  switch (tone) {
    case "red":
      return { bg: "var(--lp-red-bg)", fg: "var(--lp-red-fg)" };
    case "green":
      return { bg: "var(--lp-green-bg)", fg: "var(--lp-green-fg)" };
    case "amber":
      return { bg: "var(--lp-amber-bg)", fg: "var(--lp-amber-fg)" };
  }
}

export function AiAssistantSection() {
  const [selectedId, setSelectedId] = useState<string>(AI_PROMPT_DEMOS[0].id);
  const [listening, setListening] = useState(false);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const activeDemo =
    AI_PROMPT_DEMOS.find((d) => d.id === selectedId) ?? AI_PROMPT_DEMOS[0];

  const handlePromptKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number,
  ) => {
    let nextIdx = idx;
    if (e.key === "ArrowDown" || e.key === "ArrowRight") {
      nextIdx = (idx + 1) % AI_PROMPT_DEMOS.length;
    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
      nextIdx = (idx - 1 + AI_PROMPT_DEMOS.length) % AI_PROMPT_DEMOS.length;
    } else if (e.key === "Home") {
      nextIdx = 0;
    } else if (e.key === "End") {
      nextIdx = AI_PROMPT_DEMOS.length - 1;
    } else {
      return;
    }
    e.preventDefault();
    const nextId = AI_PROMPT_DEMOS[nextIdx].id;
    setSelectedId(nextId);
    setListening(false);
    tabRefs.current[nextId]?.focus();
  };

  return (
    <section
      id="assistant"
      aria-labelledby="assistant-heading"
      className="scroll-mt-24 border-y py-20 sm:py-24 lg:py-28"
      style={{
        backgroundColor: "var(--lp-surface)",
        borderColor: "var(--lp-border)",
      }}
    >
      <div className="lp-container">
        <div
          className="overflow-hidden rounded-[24px] border p-6 sm:p-10 lg:p-14"
          style={{
            backgroundColor: "var(--lp-card)",
            borderColor: "var(--lp-border)",
            color: "var(--lp-ink)",
            boxShadow: "var(--lp-shadow-card)",
          }}
        >
          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left column: headline + mic + clickable prompts */}
            <div className="lg:col-span-5">
              <SceneImage name="assistant" className="mb-7 aspect-[16/9] max-w-[420px] [&_img]:h-full [&_img]:object-cover" sizes="(min-width: 1024px) 420px, 90vw" />
              <div className="flex items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => setListening((v) => !v)}
                  aria-pressed={listening}
                  aria-label={
                    listening
                      ? "Stop demo voice listening state"
                      : "Try demo voice listening state"
                  }
                  className={`inline-flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors duration-150 ${
                    listening ? "lp-mic-pulse" : ""
                  }`}
                  style={{
                    backgroundColor: listening
                      ? "var(--lp-accent)"
                      : "var(--lp-accent-soft)",
                    color: listening
                      ? "var(--lp-accent-fg)"
                      : "var(--lp-accent-ink)",
                  }}
                >
                  <Mic className="h-5 w-5" aria-hidden="true" />
                </button>
                <div>
                  <div
                    className="text-[14px] font-bold"
                    style={{ color: "var(--lp-accent-ink)" }}
                  >
                    {listening
                      ? "Listening for a counter command..."
                      : "AI & Voice Shop Assistant"}
                  </div>
                  <div
                    className="text-label"
                    style={{ color: "var(--lp-faint)" }}
                  >
                    Tap a prompt below or click the mic
                  </div>
                </div>
              </div>

              <h2
                id="assistant-heading"
                className="mt-6 font-extrabold tracking-[-0.03em]"
                style={{
                  fontSize: "clamp(1.85rem, 3.2vw, 2.55rem)",
                  lineHeight: 1.12,
                  color: "var(--lp-ink)",
                }}
              >
                Ask your counter anything, hands-free at the bench.
              </h2>

              <p
                className="mt-4 text-[16px] leading-[1.6]"
                style={{ color: "var(--lp-muted)" }}
              >
                Look up overdue jobs, check ready pickups, summarize bench notes,
                or draft customer updates by typing or speaking—while respecting
                staff permissions.
              </p>

              {/* Clickable sample prompts */}
              <div
                role="tablist"
                aria-label="Sample AI assistant prompts"
                aria-orientation="vertical"
                className="mt-7 flex flex-col gap-2.5"
              >
                {AI_PROMPT_DEMOS.map((demo, idx) => {
                  const isActive = demo.id === activeDemo.id;
                  return (
                    <button
                      key={demo.id}
                      ref={(el) => {
                        tabRefs.current[demo.id] = el;
                      }}
                      id={`lp-ai-tab-${demo.id}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-controls={`lp-ai-panel-${demo.id}`}
                      tabIndex={isActive ? 0 : -1}
                      data-active={isActive ? "true" : "false"}
                      onClick={() => {
                        setSelectedId(demo.id);
                        setListening(false);
                      }}
                      onKeyDown={(e) => handlePromptKeyDown(e, idx)}
                      className="lp-ai-prompt flex min-h-[48px] cursor-pointer items-center gap-3 rounded-[14px] border px-4 py-3 text-left text-[14.5px] font-semibold"
                      style={{
                        backgroundColor: isActive
                          ? "var(--lp-accent-soft)"
                          : "var(--lp-card-subtle)",
                        borderColor: isActive
                          ? "var(--lp-accent)"
                          : "var(--lp-border)",
                        color: isActive ? "var(--lp-ink)" : "var(--lp-muted)",
                      }}
                    >
                      <Sparkles
                        className="h-4 w-4 shrink-0"
                        style={{
                          color: isActive
                            ? "var(--lp-accent)"
                            : "var(--lp-faint)",
                        }}
                        aria-hidden="true"
                      />
                      <span>&ldquo;{demo.prompt}&rdquo;</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right column: Theme-Aware Response Card */}
            <div className="lg:col-span-7">
              <div
                id={`lp-ai-panel-${activeDemo.id}`}
                role="tabpanel"
                aria-labelledby={`lp-ai-tab-${activeDemo.id}`}
                key={activeDemo.id}
                className="lp-panel-in rounded-[20px] border p-5 sm:p-7"
                style={{
                  backgroundColor: "var(--lp-surface)",
                  borderColor: "var(--lp-border)",
                }}
              >
                {/* User query header */}
                <div
                  className="flex items-center justify-between gap-3 border-b pb-4"
                  style={{ borderColor: "var(--lp-border)" }}
                >
                  <div
                    className="text-[14.5px] font-bold"
                    style={{ color: "var(--lp-ink)" }}
                  >
                    &ldquo;{activeDemo.prompt}&rdquo;
                  </div>
                  <span
                    className="shrink-0 rounded-full px-2.5 py-0.5 text-caption font-semibold"
                    style={{
                      backgroundColor: "var(--lp-accent-soft)",
                      color: "var(--lp-accent-ink)",
                    }}
                  >
                    Shop Helper
                  </span>
                </div>

                {/* Assistant structured output */}
                <p
                  className="mt-4 text-body font-medium"
                  style={{ color: "var(--lp-muted)" }}
                >
                  {activeDemo.summary}
                </p>

                <div className="mt-4 space-y-2.5">
                  {activeDemo.items.map((item) => {
                    const pillStyle = statusToneVars(item.tone);
                    return (
                      <div
                        key={item.ref}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border px-4 py-3.5"
                        style={{
                          backgroundColor: "var(--lp-card)",
                          borderColor: "var(--lp-border)",
                        }}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className="lp-nums text-caption font-bold"
                              style={{ color: "var(--lp-accent-ink)" }}
                            >
                              {item.ref}
                            </span>
                            <span
                              className="text-[14.5px] font-bold"
                              style={{ color: "var(--lp-ink)" }}
                            >
                              {item.title}
                            </span>
                          </div>
                          <div
                            className="mt-0.5 text-label"
                            style={{ color: "var(--lp-muted)" }}
                          >
                            {item.detail}
                          </div>
                        </div>
                        <span
                          className="shrink-0 rounded-full px-2.5 py-1 text-caption font-semibold"
                          style={{
                            backgroundColor: pillStyle.bg,
                            color: pillStyle.fg,
                          }}
                        >
                          {item.pill}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div
                  className="mt-5 flex items-center gap-2.5 rounded-[12px] border px-4 py-3 text-label"
                  style={{
                    backgroundColor: "var(--lp-card-subtle)",
                    borderColor: "var(--lp-border)",
                    color: "var(--lp-muted)",
                  }}
                >
                  <ShieldCheck
                    className="h-4 w-4 shrink-0"
                    style={{ color: "var(--lp-accent)" }}
                    aria-hidden="true"
                  />
                  <span>{activeDemo.footerNote}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
