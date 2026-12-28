"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";

import { REPAIR_STEPS } from "./data";
import { ScreenPicture } from "./screen-picture";

/**
 * One repair from drop-off to pickup. On a wide screen its claim tag stays
 * beside the story and is stamped as each step scrolls past; everything is
 * readable without the script, which only moves the stamp.
 */
export function RepairStory() {
  const [reached, setReached] = useState(0);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const items = [...(list.current?.children ?? [])];
    const seen = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setReached(items.indexOf(entry.target));
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    items.forEach((item) => seen.observe(item));
    return () => seen.disconnect();
  }, []);

  return (
    <div className="hm-story">
      <aside className="hm-tag" aria-hidden="true">
        <p className="hm-tag-no">#1001</p>
        <p className="hm-tag-device">iPhone 14 Pro</p>
        <p className="hm-tag-fault">Cracked screen, left edge not responding</p>
        <ul>
          {REPAIR_STEPS.map((step, i) => (
            <li key={step.id} data-done={i <= reached}>
              <span>{i <= reached ? <Check size={14} strokeWidth={3} /> : null}</span>
              {step.stamp}
            </li>
          ))}
        </ul>
      </aside>
      <ol ref={list}>
        {REPAIR_STEPS.map((step) => (
          <li key={step.id} id={step.id}>
            <h3>{step.title}</h3>
            <p>{step.body}</p>
            <ScreenPicture className="hm-step-shot" tablet={step.shot} phone={step.phone} sizes="(min-width: 1280px) 860px, (min-width: 1024px) 65vw, 100vw" />
          </li>
        ))}
      </ol>
    </div>
  );
}
