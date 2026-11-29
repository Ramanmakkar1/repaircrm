"use client";

import { ChevronRight, ShoppingBag, Wrench, CalendarDays, FileText, Clock } from "lucide-react";

import { formatMoney, needsYou, todayFigures } from "@/lib/demo-story";
import { useCoach } from "../coach";
import type { ScreenProps } from "./shared";

const NEEDS_TONE: Record<string, string> = {
  ready: "var(--lp-green-fg)",
  approval: "var(--lp-violet-fg)",
  waiting: "var(--lp-amber-fg)",
  low: "var(--lp-red-fg)",
};

function SecondaryIcon({ label }: { label: string }) {
  const cls = "h-5 w-5";
  if (/sale/i.test(label)) return <ShoppingBag className={cls} aria-hidden="true" />;
  if (/appoint/i.test(label)) return <CalendarDays className={cls} aria-hidden="true" />;
  if (/wait/i.test(label)) return <Clock className={cls} aria-hidden="true" />;
  return <FileText className={cls} aria-hidden="true" />;
}

export function CounterScreen({
  state,
  preset,
  dispatch,
  onSecondary,
}: ScreenProps & { onSecondary: () => void }) {
  const coach = useCoach();
  const isTech = state.role === "tech";
  const today = todayFigures(state);
  const items = needsYou(state).filter((i) => !(isTech && i.id === "approval"));
  const secondaryIsMoney = preset.labels.sales !== null && /sale/i.test(preset.labels.secondary);
  const showSecondary = !(isTech && secondaryIsMoney);

  return (
    <div className="mx-auto w-full max-w-[760px]">
      <div className="mb-5">
        <p className="text-[13px] font-semibold" style={{ color: "var(--lp-faint)" }}>
          Today · {preset.shopName}
        </p>
        <h1
          className="mt-1 text-[24px] font-extrabold tracking-[-0.03em] @[640px]/app:text-[28px]"
          style={{ color: "var(--lp-ink)" }}
        >
          Hello, {isTech ? preset.techName : preset.ownerName}
        </h1>
      </div>

      {!isTech ? (
        <dl
          className="mb-4 grid grid-cols-3 overflow-hidden rounded-[16px] border"
          style={{ borderColor: "var(--lp-border)", backgroundColor: "var(--lp-card)" }}
          aria-label="Today"
        >
          {[
            { k: "Takings today", v: formatMoney(today.takingsCents) },
            { k: "Owed to you", v: formatMoney(today.owedCents) },
            { k: "Ready for pickup", short: "Ready", v: String(today.ready) },
          ].map((cell, i) => (
            <div
              key={cell.k}
              className={`min-w-0 px-3 py-3 @[640px]/app:px-4 ${i > 0 ? "border-l" : ""}`}
              style={{ borderColor: "var(--lp-border)" }}
            >
              <dt className="truncate text-[11.5px] font-semibold @[640px]/app:text-[12.5px]" style={{ color: "var(--lp-faint)" }}>
                {"short" in cell && cell.short ? (
                  <>
                    <span className="@[480px]/app:hidden">{cell.short}</span>
                    <span className="hidden @[480px]/app:inline">{cell.k}</span>
                  </>
                ) : (
                  cell.k
                )}
              </dt>
              <dd className="lp-nums mt-0.5 overflow-hidden text-[18px] font-extrabold tracking-[-0.02em] @[640px]/app:text-[21px]" style={{ color: "var(--lp-ink)" }}>
                <span key={cell.v} className="demo-roll">
                  {cell.v}
                </span>
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      <div className={`grid gap-3 ${showSecondary ? "@[560px]/app:grid-cols-[1.45fr_1fr]" : ""}`}>
        <button
          type="button"
          {...coach("counter-primary")}
          onClick={() => dispatch({ type: "openIntake" })}
          className="demo-btn-primary flex min-h-[108px] cursor-pointer flex-col items-start justify-between gap-4 !rounded-[18px] p-5 text-left @[640px]/app:min-h-[132px]"
        >
          <span
            className="inline-flex h-10 w-10 items-center justify-center rounded-[12px]"
            style={{ backgroundColor: "var(--lp-accent-fg-soft)" }}
          >
            <Wrench className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-[19px] font-extrabold tracking-[-0.02em]">{preset.labels.primary}</span>
            <span className="mt-0.5 block text-[13.5px] font-medium" style={{ color: "var(--lp-accent-fg-muted)" }}>
              {preset.labels.primarySub}
            </span>
          </span>
        </button>

        {showSecondary ? (
          <button
            type="button"
            {...coach("counter-secondary")}
            onClick={onSecondary}
            className="demo-tile flex min-h-[84px] cursor-pointer flex-col items-start justify-between gap-3 !rounded-[18px] p-5 text-left @[640px]/app:min-h-[132px]"
          >
            <span
              className="inline-flex h-10 w-10 items-center justify-center rounded-[12px]"
              style={{ backgroundColor: "var(--lp-surface)", color: "var(--lp-ink)" }}
            >
              <SecondaryIcon label={preset.labels.secondary} />
            </span>
            <span>
              <span className="block text-[17px] font-bold tracking-[-0.02em]" style={{ color: "var(--lp-ink)" }}>
                {preset.labels.secondary}
              </span>
              <span className="mt-0.5 block text-[13px]" style={{ color: "var(--lp-faint)" }}>
                {preset.labels.secondarySub}
              </span>
            </span>
          </button>
        ) : null}
      </div>

      <h2 className="mb-2 mt-7 text-[13px] font-bold uppercase tracking-[0.06em]" style={{ color: "var(--lp-faint)" }}>
        Needs you
      </h2>
      {items.length > 0 ? (
        <ul
          className="overflow-hidden rounded-[16px] border"
          style={{ borderColor: "var(--lp-border)", backgroundColor: "var(--lp-card)" }}
        >
          {items.map((item, i) => (
            <li key={item.id} className={i > 0 ? "border-t" : ""} style={{ borderColor: "var(--lp-border)" }}>
              <button
                type="button"
                {...coach(`needs-${item.id}`)}
                onClick={() =>
                  item.target.filter
                    ? dispatch({ type: "setRepairsFilter", filter: item.target.filter })
                    : dispatch({ type: "navigate", view: item.target.view })
                }
                className="flex min-h-[52px] w-full cursor-pointer items-center gap-3 px-4 text-left transition-colors hover:bg-[var(--lp-card-hover)]"
              >
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: NEEDS_TONE[item.id] }} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-[14.5px] font-semibold" style={{ color: "var(--lp-ink)" }}>
                  {item.label}
                </span>
                <span
                  className="lp-nums inline-flex h-6 min-w-6 items-center justify-center rounded-full px-2 text-[12.5px] font-bold"
                  style={{ backgroundColor: "var(--lp-surface)", color: "var(--lp-ink)" }}
                >
                  {item.count}
                </span>
                <ChevronRight className="h-4 w-4 shrink-0" style={{ color: "var(--lp-faint)" }} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-[16px] border px-4 py-4 text-[14px]" style={{ borderColor: "var(--lp-border)", color: "var(--lp-muted)" }}>
          All clear. Nothing is waiting.
        </p>
      )}
    </div>
  );
}
