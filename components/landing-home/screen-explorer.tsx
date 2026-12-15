"use client";

import * as React from "react";
import Image from "next/image";
import { Check } from "lucide-react";

import { STICKY_FEATURES, type StickyFeatureId } from "./data";
import { Band, SectionHead } from "./section";
import { SCREENS, type Picture } from "./visuals";

const PICTURE: Record<StickyFeatureId, Picture> = {
  counter: SCREENS.counterTablet,
  repairs: SCREENS.repairsTablet,
  sales: SCREENS.salesTablet,
  stock: SCREENS.stockTablet,
  portal: SCREENS.checkinTablet,
  overview: SCREENS.overviewTablet,
};

/**
 * One repair, start to finish: six tabs, one big real screen on a 3D tablet,
 * and two lines about it. Every step's words stay in the page (inactive panels
 * are hidden, not removed) so the whole tour is readable and indexable.
 */
export function ScreenExplorer() {
  const [active, setActive] = React.useState<StickyFeatureId>(STICKY_FEATURES[0].id);
  const tabs = React.useRef<Record<string, HTMLButtonElement | null>>({});

  const onKeyDown = (event: React.KeyboardEvent, index: number) => {
    const last = STICKY_FEATURES.length - 1;
    const next =
      event.key === "ArrowRight" || event.key === "ArrowDown" ? (index === last ? 0 : index + 1)
      : event.key === "ArrowLeft" || event.key === "ArrowUp" ? (index === 0 ? last : index - 1)
      : event.key === "Home" ? 0
      : event.key === "End" ? last
      : null;
    if (next === null) return;
    event.preventDefault();
    const id = STICKY_FEATURES[next].id;
    setActive(id);
    tabs.current[id]?.focus();
  };

  return (
    <Band tone="light" id="features" labelledBy="features-heading">
      <SectionHead
        id="features-heading"
        title="What your counter actually does"
        lede="Follow one repair from the front desk to the cash drawer, on the real Repairs helper screens."
      />

      <div id="explorer" className="mt-10 scroll-mt-24 sm:mt-12">
        <div role="tablist" aria-label="Steps of a repair" className="lp-explorer-tabs">
          {STICKY_FEATURES.map((item, i) => {
            const selected = item.id === active;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  tabs.current[item.id] = el;
                }}
                id={`lp-step-tab-${item.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`lp-step-panel-${item.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActive(item.id)}
                onKeyDown={(e) => onKeyDown(e, i)}
                className="lp-explorer-tab"
              >
                <span className="lp-explorer-num" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
                {item.pillLabel}
              </button>
            );
          })}
        </div>

        {STICKY_FEATURES.map((item) => {
          const picture = PICTURE[item.id];
          const selected = item.id === active;
          return (
            <div
              key={item.id}
              id={`lp-step-panel-${item.id}`}
              role="tabpanel"
              aria-labelledby={`lp-step-tab-${item.id}`}
              hidden={!selected}
              className="lp-explorer-panel mt-8 grid items-center gap-8 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:gap-12"
            >
              <Image
                src={picture.src}
                width={picture.w}
                height={picture.h}
                alt={item.imageAlt}
                sizes="(min-width: 1024px) 680px, 94vw"
                className="h-auto w-full"
              />
              <div>
                <h3 className="text-2xl font-bold tracking-[-0.02em]" style={{ color: "var(--lp-ink)" }}>
                  {item.title}
                </h3>
                <p className="mt-3 text-body leading-relaxed" style={{ color: "var(--lp-muted)" }}>
                  {item.description}
                </p>
                <ul className="mt-5 space-y-2.5">
                  {item.highlights.map((line) => (
                    <li key={line} className="flex items-start gap-2.5 text-body" style={{ color: "var(--lp-ink)" }}>
                      <Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--lp-accent)" }} aria-hidden="true" />
                      {line}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
      </div>
    </Band>
  );
}
