"use client";

import * as React from "react";
import { BatteryFull, Wifi } from "lucide-react";

/** Landscape iPad (portrait on phones). Sized by .demo-ipad-sizer in demo.css. */
export function IpadFrame({
  children,
  overlay,
  screenRef,
  onClickCapture,
  inert,
}: {
  children: React.ReactNode;
  overlay?: React.ReactNode;
  screenRef: React.Ref<HTMLDivElement>;
  onClickCapture?: (e: React.MouseEvent) => void;
  inert?: boolean;
}) {
  return (
    <div className="demo-ipad-sizer mx-auto" data-ipad-frame="true">
      <div
        className="relative rounded-[26px] p-[7px] sm:rounded-[34px] sm:p-[11px]"
        style={{
          backgroundColor: "var(--lp-bezel)",
          boxShadow: "0 0 0 1.5px var(--lp-bezel-border), var(--lp-shadow-tablet)",
        }}
      >
        <span
          aria-hidden="true"
          className="absolute left-1/2 top-[3px] hidden h-[5px] w-[5px] -translate-x-1/2 rounded-full sm:top-[4px] sm:block"
          style={{ backgroundColor: "#334155" }}
        />
        <div
          ref={screenRef}
          onClickCapture={onClickCapture}
          inert={inert}
          className="demo-ipad-screen relative flex flex-col overflow-hidden rounded-[19px] sm:rounded-[23px]"
          style={{ backgroundColor: "var(--lp-bg)" }}
        >
          <div
            className="flex h-[26px] shrink-0 select-none items-center justify-between px-4 text-[11px] font-semibold"
            style={{ backgroundColor: "var(--lp-surface)", color: "var(--lp-muted)" }}
          >
            <span className="lp-nums font-bold" style={{ color: "var(--lp-ink)" }}>
              9:41
            </span>
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-2 py-[1px] text-[10.5px] font-semibold"
              style={{ backgroundColor: "var(--lp-accent-soft)", color: "var(--lp-accent-ink)" }}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: "var(--lp-accent)" }} aria-hidden="true" />
              Demo · nothing is saved
            </span>
            <span className="flex items-center gap-1.5" aria-hidden="true">
              <Wifi className="h-3.5 w-3.5" />
              <BatteryFull className="h-4 w-4" />
            </span>
          </div>
          <div className="relative min-h-0 flex-1">{children}</div>
          {overlay}
        </div>
      </div>
    </div>
  );
}
