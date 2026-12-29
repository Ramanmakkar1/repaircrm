"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Check } from "lucide-react";

import { REPAIR_STEPS } from "./data";
import { ScreenPicture } from "./screen-picture";

/**
 * One repair from drop-off to pickup, told by its claim tag: the tag's own
 * tick list picks the step, and the screen for that step is beside it. Every
 * step's words are in the page from the start; the script only chooses which
 * one shows.
 */
export function RepairStory({ children }: { children: ReactNode }) {
  const [at, setAt] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  // A link to one step (/#pickup) opens it.
  useEffect(() => {
    const open = () => {
      const i = REPAIR_STEPS.findIndex((step) => `#${step.id}` === window.location.hash);
      if (i >= 0) setAt(i);
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

  const onKey = (event: KeyboardEvent) => {
    const last = REPAIR_STEPS.length - 1;
    const next = { ArrowDown: at === last ? 0 : at + 1, ArrowRight: at === last ? 0 : at + 1, ArrowUp: at === 0 ? last : at - 1, ArrowLeft: at === 0 ? last : at - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setAt(next);
    tabs.current[next]?.focus();
  };

  return (
    <div className="hm-story">
      <div className="hm-story-side">
        <div className="hm-head">{children}</div>
        <div className="hm-tag">
          <p className="hm-tag-no">#1001</p>
          <p className="hm-tag-device">iPhone 14 Pro</p>
          <p className="hm-tag-fault">Cracked screen</p>
          <div role="tablist" aria-label="Steps of a repair" aria-orientation="vertical" onKeyDown={onKey}>
            {REPAIR_STEPS.map((step, i) => (
              <button
                key={step.id}
                ref={(node) => { tabs.current[i] = node; }}
                type="button"
                role="tab"
                id={`tab-${step.id}`}
                aria-controls={step.id}
                aria-selected={i === at}
                tabIndex={i === at ? 0 : -1}
                data-done={i <= at}
                onClick={() => setAt(i)}
              >
                <span aria-hidden="true">{i <= at ? <Check size={14} strokeWidth={3} /> : null}</span>
                {step.stamp}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="hm-panels">
        {REPAIR_STEPS.map((step, i) => (
          <div key={step.id} id={step.id} role="tabpanel" aria-labelledby={`tab-${step.id}`} hidden={i !== at}>
            <h3>{step.title}</h3>
            <p>{step.body}</p>
            <ScreenPicture className="hm-step-shot" tablet={step.shot} phone={step.phone} sizes="(min-width: 1024px) 62vw, 100vw" />
          </div>
        ))}
      </div>
    </div>
  );
}
