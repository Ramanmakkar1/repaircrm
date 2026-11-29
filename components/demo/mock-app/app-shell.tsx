"use client";

import * as React from "react";
import { Boxes, ClipboardList, LayoutGrid, ShoppingBag } from "lucide-react";

import {
  getStoryPreset,
  type DemoAction,
  type DemoState,
  type NavView,
} from "@/lib/demo-story";
import { useCoach } from "../coach";
import { CounterScreen } from "./counter-screen";
import {
  RepairsScreen,
  SalesScreen,
  StockScreen,
  WelcomeScreen,
} from "./other-screens";
import { RepairScreen } from "./repair-screen";
import { NewRepairSheet, PaymentSheet, SaleCheckoutSheet } from "./sheets";

interface NavItem {
  view: NavView;
  label: string;
  icon: React.ReactNode;
}

export function MockApp({
  state,
  dispatch,
}: {
  state: DemoState;
  dispatch: (action: DemoAction) => void;
}) {
  const coach = useCoach();
  const [notice, setNotice] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3200);
    return () => window.clearTimeout(t);
  }, [notice]);

  if (!state.shopType || state.view === "welcome") {
    return (
      <div className="demo-app relative h-full">
        <div
          data-scroll-area
          className="demo-scroll h-full overflow-y-auto px-5 @[640px]/app:px-10"
        >
          <WelcomeScreen dispatch={dispatch} />
        </div>
      </div>
    );
  }

  const preset = getStoryPreset(state.shopType);
  const isTech = state.role === "tech";
  const nav: NavItem[] = [
    {
      view: "counter",
      label: "Counter",
      icon: <LayoutGrid className="h-5 w-5" aria-hidden="true" />,
    },
    {
      view: "repairs",
      label: preset.labels.repairs,
      icon: <ClipboardList className="h-5 w-5" aria-hidden="true" />,
    },
    {
      view: "stock",
      label: preset.labels.stock,
      icon: <Boxes className="h-5 w-5" aria-hidden="true" />,
    },
  ];
  if (preset.labels.sales && !isTech) {
    nav.push({
      view: "sales",
      label: preset.labels.sales,
      icon: <ShoppingBag className="h-5 w-5" aria-hidden="true" />,
    });
  }
  const activeNav: NavView =
    state.view === "repair"
      ? state.selectedRepairId === state.storyRepairId
        ? "counter"
        : "repairs"
      : (state.view as NavView);
  const props = { state, preset, dispatch };

  const onSecondary = () => {
    if (/sale/i.test(preset.labels.secondary) && preset.labels.sales) {
      dispatch({ type: "navigate", view: "sales" });
    } else if (/wait/i.test(preset.labels.secondary)) {
      dispatch({ type: "setRepairsFilter", filter: "waiting" });
    } else {
      setNotice(
        `${preset.labels.secondary} is in the full app. This demo follows one repair from start to finish.`,
      );
    }
  };

  const initials = (isTech ? preset.techName : preset.ownerName).slice(0, 1);

  return (
    <div className="demo-app relative h-full">
      <div className="relative flex h-full flex-col @[640px]/app:flex-row">
        {/* Rail (wide) */}
        <nav
          aria-label="Demo app"
          className="hidden w-[84px] shrink-0 flex-col items-stretch gap-1 border-r px-2 py-3 @[640px]/app:flex"
          style={{
            backgroundColor: "var(--lp-surface)",
            borderColor: "var(--lp-border)",
          }}
        >
          <span
            className="mx-auto mb-3 inline-flex h-10 w-10 items-center justify-center rounded-[12px] text-[16px] font-extrabold"
            style={{
              backgroundColor: "var(--lp-accent)",
              color: "var(--lp-accent-fg)",
            }}
            aria-hidden="true"
          >
            {preset.shopName.slice(0, 1)}
          </span>
          {nav.map((item) => {
            const active = activeNav === item.view;
            return (
              <button
                key={item.view}
                type="button"
                {...coach(`nav-${item.view}`)}
                aria-current={active ? "page" : undefined}
                onClick={() => dispatch({ type: "navigate", view: item.view })}
                className="flex min-h-[58px] cursor-pointer flex-col items-center justify-center gap-1 rounded-[12px] px-0.5 text-[10.5px] font-semibold leading-tight transition-colors"
                style={{
                  backgroundColor: active ? "var(--lp-card)" : "transparent",
                  color: active ? "var(--lp-accent-ink)" : "var(--lp-muted)",
                  boxShadow: active ? "var(--lp-shadow-tab)" : "none",
                }}
              >
                {item.icon}
                <span className="max-w-full break-words text-center">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          {/* In-app top bar */}
          <div
            className="flex h-[52px] shrink-0 items-center justify-between gap-3 border-b px-4 @[640px]/app:px-6"
            style={{
              borderColor: "var(--lp-border)",
              backgroundColor: "var(--lp-bg)",
            }}
          >
            <span
              className="min-w-0 truncate text-[13.5px] font-bold"
              style={{ color: "var(--lp-ink)" }}
            >
              {preset.shopName}
            </span>
            <button
              type="button"
              {...coach("role-switch")}
              onClick={() =>
                dispatch({ type: "setRole", role: isTech ? "owner" : "tech" })
              }
              className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-[12.5px] font-semibold transition-colors"
              style={{
                borderColor: isTech ? "var(--lp-amber-fg)" : "var(--lp-border)",
                backgroundColor: isTech
                  ? "var(--lp-amber-bg)"
                  : "var(--lp-card)",
                color: isTech ? "var(--lp-amber-fg)" : "var(--lp-ink)",
              }}
              aria-label={
                isTech
                  ? `Signed in as ${preset.techName}, technician. Switch back to ${preset.ownerName}`
                  : `Signed in as ${preset.ownerName}, owner. Switch to ${preset.techName}`
              }
            >
              <span
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[12px] font-bold"
                style={{
                  backgroundColor: isTech
                    ? "var(--lp-amber-fg)"
                    : "var(--lp-accent-soft)",
                  color: isTech ? "var(--lp-amber-bg)" : "var(--lp-accent-ink)",
                }}
              >
                {initials}
              </span>
              {isTech
                ? `${preset.techName} · Technician`
                : `${preset.ownerName} · Owner`}
            </button>
          </div>

          <div
            data-scroll-area
            className="demo-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-5 @[640px]/app:px-7"
          >
            {state.view === "counter" ? (
              <CounterScreen {...props} onSecondary={onSecondary} />
            ) : null}
            {state.view === "repair" ? <RepairScreen {...props} /> : null}
            {state.view === "repairs" ? <RepairsScreen {...props} /> : null}
            {state.view === "stock" ? <StockScreen {...props} /> : null}
            {state.view === "sales" ? <SalesScreen {...props} /> : null}
          </div>

          {/* Bottom tabs (narrow) */}
          <nav
            aria-label="Demo app tabs"
            className="flex h-[60px] shrink-0 items-stretch border-t @[640px]/app:hidden"
            style={{
              backgroundColor: "var(--lp-surface)",
              borderColor: "var(--lp-border)",
            }}
          >
            {nav.map((item) => {
              const active = activeNav === item.view;
              return (
                <button
                  key={item.view}
                  type="button"
                  {...coach(`nav-${item.view}`)}
                  aria-current={active ? "page" : undefined}
                  onClick={() =>
                    dispatch({ type: "navigate", view: item.view })
                  }
                  className="flex flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 text-[11px] font-semibold"
                  style={{
                    color: active ? "var(--lp-accent-ink)" : "var(--lp-muted)",
                  }}
                >
                  {item.icon}
                  <span className="max-w-full truncate px-1">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {notice ? (
            <div className="pointer-events-none absolute inset-x-0 bottom-20 z-40 flex justify-center px-4 @[640px]/app:bottom-6">
              <p
                role="status"
                className="demo-fade-up max-w-[420px] rounded-[12px] px-4 py-2.5 text-center text-[13px] font-semibold"
                style={{
                  backgroundColor: "var(--lp-bubble-bg)",
                  color: "var(--lp-bubble-fg)",
                }}
              >
                {notice}
              </p>
            </div>
          ) : null}
        </div>

        {state.intake.open ? <NewRepairSheet {...props} /> : null}
        {state.paymentOpen ? <PaymentSheet {...props} /> : null}
        {state.saleCheckout ? <SaleCheckoutSheet {...props} /> : null}
      </div>
    </div>
  );
}
