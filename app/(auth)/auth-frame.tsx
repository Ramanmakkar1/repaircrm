"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import type { ReactNode } from "react";

/**
 * The sign-in card, centred. Create-a-shop alone gets a second column at
 * 1024px and wider (`aside`) saying what the shop gets; every other screen in
 * the family is one job and stays a single card.
 */
export function AuthFrame({ children, aside }: { children: ReactNode; aside: ReactNode }) {
  const wide = useSelectedLayoutSegment() === "signup";
  return (
    <div
      className={
        wide
          ? "mx-auto grid w-full max-w-md items-center gap-12 lg:max-w-5xl lg:grid-cols-[minmax(0,1fr)_28rem] short-laptop:items-start"
          : "mx-auto w-full max-w-md"
      }
    >
      {wide ? <div className="hidden lg:block">{aside}</div> : null}
      <div className="rounded-3xl border border-border bg-surface p-6 shadow-lg sm:p-8 short-laptop:px-8 short-laptop:py-5 short-laptop:[&_form]:space-y-3 short-laptop:[&_input]:h-11">
        {children}
      </div>
    </div>
  );
}
