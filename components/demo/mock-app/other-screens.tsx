"use client";

import { ChevronRight, Cpu, Laptop, Minus, PackageCheck, Plus, Smartphone, Truck, Tv } from "lucide-react";

import {
  STORY_PRESETS,
  cartTotalCents,
  formatMoney,
  getRepair,
  isLow,
  stageOf,
  type DemoAction,
  type RepairsFilter,
} from "@/lib/demo-story";
import { SHOP_TYPE_IDS, type ShopTypeId } from "@/lib/shop-profile-ui";
import { useCoach } from "../coach";
import { DeviceGlyph, ScreenHeader, StagePill, type ScreenProps } from "./shared";

/* ---------------------------------------------------------------- */
/* Welcome: "What do you fix?"                                       */
/* ---------------------------------------------------------------- */

const SHOP_TILE_NAMES: Record<ShopTypeId, string> = {
  phone_tablet: "Phones & tablets",
  computer_laptop: "Computers & laptops",
  console_microsoldering: "Consoles & boards",
  tv_electronics: "TVs & electronics",
};

function ShopIcon({ id }: { id: ShopTypeId }) {
  const cls = "h-7 w-7";
  switch (id) {
    case "phone_tablet":
      return <Smartphone className={cls} aria-hidden="true" strokeWidth={1.8} />;
    case "computer_laptop":
      return <Laptop className={cls} aria-hidden="true" strokeWidth={1.8} />;
    case "console_microsoldering":
      return <Cpu className={cls} aria-hidden="true" strokeWidth={1.8} />;
    case "tv_electronics":
      return <Tv className={cls} aria-hidden="true" strokeWidth={1.8} />;
  }
}

export function shopTileName(id: ShopTypeId) {
  return SHOP_TILE_NAMES[id];
}

export function WelcomeScreen({ dispatch }: { dispatch: (a: DemoAction) => void }) {
  return (
    <div className="flex min-h-full flex-col items-center justify-center px-2 py-6 text-center">
      <p className="text-[13px] font-bold uppercase tracking-[0.08em]" style={{ color: "var(--lp-accent-ink)" }}>
        Welcome to Repairs helper
      </p>
      <h1
        className="mt-2 text-[26px] font-extrabold tracking-[-0.03em] @[640px]/app:text-[34px]"
        style={{ color: "var(--lp-ink)" }}
      >
        What do you fix?
      </h1>
      <p className="mt-2 max-w-[420px] text-[14.5px] leading-relaxed" style={{ color: "var(--lp-muted)" }}>
        Pick one and the demo fills in with your kind of devices, repairs and parts.
      </p>
      <div className="mt-5 grid w-full max-w-[620px] grid-cols-1 gap-2.5 @[480px]/app:mt-6 @[480px]/app:grid-cols-2 @[480px]/app:gap-3">
        {SHOP_TYPE_IDS.map((id) => (
          <button
            key={id}
            type="button"
            data-demo-pick-shop={id}
            onClick={() => dispatch({ type: "pickShop", shopType: id })}
            className="demo-tile group flex cursor-pointer items-center gap-3.5 p-3.5 text-left @[640px]/app:gap-4 @[640px]/app:p-5"
          >
            <span
              className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] transition-colors @[640px]/app:h-14 @[640px]/app:w-14"
              style={{ backgroundColor: "var(--lp-accent-soft)", color: "var(--lp-accent-ink)" }}
            >
              <ShopIcon id={id} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-bold tracking-[-0.01em]" style={{ color: "var(--lp-ink)" }}>
                {SHOP_TILE_NAMES[id]}
              </span>
              <span className="mt-0.5 block text-[13px]" style={{ color: "var(--lp-faint)" }}>
                {STORY_PRESETS[id].tileLine}
              </span>
            </span>
            <ChevronRight
              className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-0.5"
              style={{ color: "var(--lp-faint)" }}
              aria-hidden="true"
            />
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* Repairs list                                                      */
/* ---------------------------------------------------------------- */

const FILTERS: { id: RepairsFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "open", label: "Open" },
  { id: "waiting", label: "Waiting for parts" },
  { id: "ready", label: "Ready" },
];

export function RepairsScreen({ state, preset, dispatch }: ScreenProps) {
  const coach = useCoach();
  const isTech = state.role === "tech";
  const rows = state.repairs.filter((r) => {
    switch (state.repairsFilter) {
      case "open":
        return r.status !== "Resolved" && r.status !== "Ready for Pickup";
      case "waiting":
        return r.status === "Waiting for Parts";
      case "ready":
        return r.status === "Ready for Pickup";
      default:
        return true;
    }
  });

  return (
    <div className="mx-auto w-full max-w-[860px]">
      <ScreenHeader title={preset.labels.repairs} subtitle={`${state.repairs.filter((r) => r.status !== "Resolved").length} open`} />
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter repairs">
        {FILTERS.map((f) => {
          const active = state.repairsFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={active}
              onClick={() => dispatch({ type: "setRepairsFilter", filter: f.id })}
              className="h-9 cursor-pointer rounded-full border px-3.5 text-[13px] font-semibold transition-colors"
              style={{
                backgroundColor: active ? "var(--lp-ink)" : "var(--lp-card)",
                borderColor: active ? "var(--lp-ink)" : "var(--lp-border)",
                color: active ? "var(--lp-bg)" : "var(--lp-muted)",
              }}
            >
              {f.label}
            </button>
          );
        })}
      </div>
      {rows.length === 0 ? (
        <p className="rounded-[16px] border px-4 py-6 text-center text-[14px]" style={{ borderColor: "var(--lp-border)", color: "var(--lp-muted)" }}>
          Nothing here right now.
        </p>
      ) : (
        <ul className="overflow-hidden rounded-[16px] border" style={{ borderColor: "var(--lp-border)", backgroundColor: "var(--lp-card)" }}>
          {rows.map((r, i) => (
            <li key={r.id} className={i > 0 ? "border-t" : ""} style={{ borderColor: "var(--lp-border)" }}>
              <button
                type="button"
                {...coach(`repair-row-${r.number}`)}
                onClick={() => dispatch({ type: "openRepair", repairId: r.id })}
                className="flex min-h-[64px] w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[var(--lp-card-hover)]"
              >
                <span
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px]"
                  style={{ backgroundColor: "var(--lp-surface)", color: "var(--lp-ink)" }}
                >
                  <DeviceGlyph icon={r.deviceIcon} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14.5px] font-bold" style={{ color: "var(--lp-ink)" }}>
                    #{r.number} · {r.device}
                  </span>
                  <span className="block truncate text-[12.5px]" style={{ color: "var(--lp-faint)" }}>
                    {r.customer} · {r.problem}
                    {r.status === "Waiting for Parts" ? " · waiting for part" : ""}
                  </span>
                </span>
                {!isTech ? (
                  <span className="lp-nums hidden text-[13.5px] font-bold @[560px]/app:inline" style={{ color: "var(--lp-muted)" }}>
                    {formatMoney(r.priceCents)}
                  </span>
                ) : null}
                <StagePill stage={stageOf(r)} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* Stock                                                             */
/* ---------------------------------------------------------------- */

export function StockScreen({ state, preset, dispatch }: ScreenProps) {
  const coach = useCoach();
  const resume = getRepair(state, state.resumeOffer);

  return (
    <div className="mx-auto w-full max-w-[820px]">
      <ScreenHeader title={preset.labels.stock} subtitle="Counts update as parts are used and received" />

      {resume ? (
        <div
          className="demo-fade-up mb-4 flex flex-col gap-3 rounded-[16px] border p-4 @[560px]/app:flex-row @[560px]/app:items-center"
          style={{ backgroundColor: "var(--lp-green-bg)", borderColor: "transparent" }}
        >
          <PackageCheck className="h-6 w-6 shrink-0" style={{ color: "var(--lp-green-fg)" }} aria-hidden="true" />
          <p className="min-w-0 flex-1 text-[14px] font-semibold leading-snug" style={{ color: "var(--lp-green-fg)" }}>
            #{resume.number} for {resume.customerFirst} was waiting on this part. Restart it now?
          </p>
          <button
            type="button"
            {...coach("stock-resume")}
            onClick={() => dispatch({ type: "resumeRepair", repairId: resume.id })}
            className="demo-btn-primary h-11 shrink-0 cursor-pointer px-4 text-[14px]"
          >
            Resume #{resume.number}
          </button>
        </div>
      ) : null}

      <ul className="overflow-hidden rounded-[16px] border" style={{ borderColor: "var(--lp-border)", backgroundColor: "var(--lp-card)" }}>
        {state.parts.map((p, i) => {
          const low = isLow(p);
          return (
            <li
              key={p.id}
              className={`flex min-h-[68px] items-center gap-3 px-4 py-3 ${i > 0 ? "border-t" : ""}`}
              style={{ borderColor: "var(--lp-border)" }}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14.5px] font-bold" style={{ color: "var(--lp-ink)" }}>
                  {p.name}
                </span>
                <span className="block text-[12.5px]" style={{ color: low ? "var(--lp-red-fg)" : "var(--lp-faint)" }}>
                  {p.onOrder > 0 ? (
                    <span style={{ color: "var(--lp-accent-ink)" }} className="inline-flex items-center gap-1">
                      <Truck className="h-3.5 w-3.5" aria-hidden="true" /> {p.onOrder} on the way
                    </span>
                  ) : low ? (
                    "Low. Reorder at " + p.lowAt
                  ) : (
                    `Reorder at ${p.lowAt}`
                  )}
                </span>
              </span>
              <span className="w-12 shrink-0 text-right">
                <span className="lp-nums block overflow-hidden text-[22px] font-extrabold leading-tight" style={{ color: low ? "var(--lp-red-fg)" : "var(--lp-ink)" }}>
                  <span key={p.qty} className="demo-roll">
                    {p.qty}
                  </span>
                </span>
              </span>
              <span className="w-[132px] shrink-0 text-right">
                {p.onOrder > 0 ? (
                  <button
                    type="button"
                    {...coach(`stock-receive-${p.id}`)}
                    onClick={() => dispatch({ type: "receivePart", partId: p.id })}
                    className="demo-btn-primary h-10 cursor-pointer px-3.5 text-[13.5px]"
                  >
                    Mark received
                  </button>
                ) : low ? (
                  <button
                    type="button"
                    {...coach(`stock-order-${p.id}`)}
                    onClick={() => dispatch({ type: "orderPart", partId: p.id, qty: 5 })}
                    className="demo-btn-quiet h-10 cursor-pointer px-3.5 text-[13.5px]"
                  >
                    Order 5
                  </button>
                ) : null}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* Sales (phone shops only)                                          */
/* ---------------------------------------------------------------- */

export function SalesScreen({ state, preset, dispatch }: ScreenProps) {
  const coach = useCoach();
  const total = cartTotalCents(state);
  const lastSale = state.sales[0];

  return (
    <div className="mx-auto w-full max-w-[900px]">
      <ScreenHeader
        title={preset.labels.sales ?? "Sales"}
        subtitle={lastSale ? `Last sale ${formatMoney(lastSale.totalCents)} · added to today's takings` : "Tap items to add them"}
      />
      <div className="grid gap-4 @[720px]/app:grid-cols-[1.4fr_1fr]">
        <div className="grid grid-cols-2 gap-2.5">
          {preset.saleItems.map((item) => {
            const inCart = state.cart.find((l) => l.itemId === item.id)?.qty ?? 0;
            return (
              <button
                key={item.id}
                type="button"
                {...coach(`sale-item-${item.id}`)}
                data-selected={inCart > 0}
                onClick={() => dispatch({ type: "addToCart", itemId: item.id })}
                className="demo-tile relative flex min-h-[96px] cursor-pointer flex-col justify-between p-4 text-left"
              >
                <span className="text-[14.5px] font-bold leading-snug" style={{ color: "var(--lp-ink)" }}>
                  {item.name}
                </span>
                <span className="flex items-center justify-between">
                  <span className="lp-nums text-[14px] font-semibold" style={{ color: "var(--lp-muted)" }}>
                    {formatMoney(item.priceCents)}
                  </span>
                  <span
                    className="inline-flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-[12.5px] font-bold"
                    style={{
                      backgroundColor: inCart > 0 ? "var(--lp-accent)" : "var(--lp-surface)",
                      color: inCart > 0 ? "var(--lp-accent-fg)" : "var(--lp-muted)",
                    }}
                  >
                    {inCart > 0 ? inCart : <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        <div className="rounded-[16px] border p-4" style={{ borderColor: "var(--lp-border)", backgroundColor: "var(--lp-card)" }}>
          <h3 className="mb-3 text-[13px] font-bold uppercase tracking-[0.06em]" style={{ color: "var(--lp-faint)" }}>
            Cart
          </h3>
          {state.cart.length === 0 ? (
            <p className="py-3 text-[13.5px]" style={{ color: "var(--lp-muted)" }}>
              Empty. Tap an item to add it.
            </p>
          ) : (
            <ul className="mb-3 flex flex-col gap-2">
              {state.cart.map((line) => {
                const item = preset.saleItems.find((i) => i.id === line.itemId);
                if (!item) return null;
                return (
                  <li key={line.itemId} className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label={`Remove one ${item.name}`}
                      onClick={() => dispatch({ type: "removeFromCart", itemId: item.id })}
                      className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full"
                      style={{ backgroundColor: "var(--lp-surface)", color: "var(--lp-muted)" }}
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold" style={{ color: "var(--lp-ink)" }}>
                      {line.qty} × {item.name}
                    </span>
                    <span className="lp-nums text-[13.5px] font-semibold" style={{ color: "var(--lp-muted)" }}>
                      {formatMoney(item.priceCents * line.qty)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          <button
            type="button"
            {...coach("sale-charge")}
            disabled={state.cart.length === 0}
            onClick={() => dispatch({ type: "openSaleCheckout" })}
            className="demo-btn-primary h-12 w-full cursor-pointer text-[15px]"
          >
            {state.cart.length === 0 ? "Charge" : `Charge ${formatMoney(total)}`}
          </button>
        </div>
      </div>
    </div>
  );
}
