"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, X } from "lucide-react";
import { useShopProfile } from "@/components/shop-profile/shop-profile-provider";

/**
 * Sleek, dismissible Setup Progress Bar at the top of `/counter`.
 *
 * STRICT ROLE PRIVACY: Owners ONLY (`role === "OWNER"`).
 * Bench technicians (TECH) and front-desk staff NEVER see this bar.
 */
export function SetupProgressBar({ role }: { role: string }) {
  const ctx = useShopProfile();

  if (role !== "OWNER") return null;
  if (!ctx || !ctx.hydrated) return null;
  if (ctx.isDemo) return null;
  if (ctx.profile.setupBarDismissed || ctx.serverShop.onboarding?.dismissed) return null;

  const { completedCount, totalCount, nextTask, allDone } = ctx.setupProgress;
  if (allDone || !nextTask) return null;

  const pct = Math.round((completedCount / totalCount) * 100);

  return (
    <div
      role="region"
      aria-label="Shop setup progress"
      data-setup-progress-bar="true"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-2.5 shadow-xs"
    >
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-foreground">
          <CheckCircle2 className="size-4 shrink-0 text-accent-soft-foreground" aria-hidden />
          <span>
            Finish setting up your shop:{" "}
            <span className="rf-num">
              {completedCount} of {totalCount} done
            </span>
          </span>
        </span>

        {/* Compact progress bar */}
        <span
          aria-hidden
          className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-surface-hover sm:inline-block"
        >
          <span
            className="block h-full rounded-full bg-accent transition-[width] duration-200"
            style={{ width: `${Math.max(10, pct)}%` }}
          />
        </span>

        <span className="hidden text-border-strong sm:inline" aria-hidden>
          ·
        </span>

        <Link
          href={nextTask.href}
          data-touch-control
          className="inline-flex items-center gap-1 text-[13.5px] font-semibold text-accent-soft-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span>Next: {nextTask.nextLabel}</span>
          <ArrowRight className="size-3.5 shrink-0" aria-hidden />
        </Link>
      </div>

      <button
        type="button"
        onClick={() => ctx.dismissSetupBar()}
        aria-label="Dismiss setup progress bar"
        className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
