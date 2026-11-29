"use client";

import * as React from "react";
import { Banknote, Check, CreditCard, Wallet } from "lucide-react";

import {
  cartTotalCents,
  formatMoney,
  getSelectedRepair,
  type PaymentMethod,
} from "@/lib/demo-story";
import { useCoach } from "../coach";
import { DeviceGlyph, Sheet, type ScreenProps } from "./shared";

function Section({
  n,
  title,
  done,
  muted,
  children,
}: {
  n: number;
  title: string;
  done: boolean;
  muted?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-5 transition-opacity duration-300" style={{ opacity: muted ? 0.5 : 1 }}>
      <div className="mb-2.5 flex items-center gap-2">
        <span
          className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-bold ${done ? "demo-check-pop" : ""}`}
          style={{
            backgroundColor: done ? "var(--lp-done)" : "var(--lp-surface)",
            color: done ? "#ffffff" : "var(--lp-muted)",
          }}
        >
          {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" /> : n}
        </span>
        <h3 className="text-[14px] font-bold" style={{ color: "var(--lp-ink)" }}>
          {title}
        </h3>
      </div>
      {children}
    </section>
  );
}

export function NewRepairSheet({ state, preset, dispatch }: ScreenProps) {
  const coach = useCoach();
  const isTech = state.role === "tech";
  const { deviceId, problemId } = state.intake;
  const problem = preset.problems.find((p) => p.id === problemId);
  const device = preset.devices.find((d) => d.id === deviceId);
  const complete = Boolean(device && problem);
  const initials = preset.customer.name
    .split(" ")
    .map((w) => w[0])
    .join("");

  return (
    <Sheet
      title={preset.labels.primary}
      subtitle="Customer, device, problem. That's it."
      onClose={() => dispatch({ type: "closeIntake" })}
      closeLabel="Cancel check-in"
      footer={
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-semibold" style={{ color: "var(--lp-faint)" }}>
              {complete ? `${device!.label} · ${problem!.label}` : "Pick a device and a problem"}
            </p>
            <p className="lp-nums text-[13px] font-semibold" style={{ color: "var(--lp-muted)" }}>
              {complete && !isTech ? (
                <>
                  <span className="text-[20px] font-extrabold tracking-[-0.02em]" style={{ color: "var(--lp-ink)" }}>
                    {formatMoney(problem!.priceCents)}
                  </span>{" "}
                  · Ready today, 5 PM
                </>
              ) : complete ? (
                "Ready today, 5 PM"
              ) : (
                " "
              )}
            </p>
          </div>
          <button
            type="button"
            {...coach("intake-check-in")}
            disabled={!complete}
            onClick={() => dispatch({ type: "checkIn" })}
            className="demo-btn-primary h-12 shrink-0 cursor-pointer px-5 text-[15px]"
          >
            Check in repair
          </button>
        </div>
      }
    >
      <Section n={1} title="Customer" done>
        <div
          className="flex items-center gap-3 rounded-[14px] border p-3"
          style={{ borderColor: "var(--lp-border)", backgroundColor: "var(--lp-card-subtle)" }}
        >
          <span
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[13px] font-bold"
            style={{ backgroundColor: "var(--lp-accent-soft)", color: "var(--lp-accent-ink)" }}
          >
            {initials}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14.5px] font-bold" style={{ color: "var(--lp-ink)" }}>
              {preset.customer.name}
            </span>
            <span className="block truncate text-[12.5px]" style={{ color: "var(--lp-faint)" }}>
              {preset.customer.phone} · {preset.customer.note}
            </span>
          </span>
          <Check className="h-5 w-5 shrink-0" style={{ color: "var(--lp-done)" }} aria-label="Selected" />
        </div>
      </Section>

      <Section n={2} title="Device" done={Boolean(device)}>
        <div className="grid grid-cols-2 gap-2 @[560px]/app:grid-cols-4">
          {preset.devices.map((d) => (
            <button
              key={d.id}
              type="button"
              {...coach(`intake-device-${d.id}`)}
              aria-pressed={deviceId === d.id}
              onClick={() => dispatch({ type: "pickDevice", deviceId: d.id })}
              className="demo-tile flex min-h-[78px] cursor-pointer flex-col items-center justify-center gap-1.5 px-2 py-3 text-center"
            >
              <span style={{ color: deviceId === d.id ? "var(--lp-accent-ink)" : "var(--lp-muted)" }}>
                <DeviceGlyph icon={d.icon} className="h-6 w-6" />
              </span>
              <span className="text-[13px] font-semibold leading-tight" style={{ color: "var(--lp-ink)" }}>
                {d.label}
              </span>
            </button>
          ))}
        </div>
      </Section>

      <Section n={3} title="Problem" done={Boolean(problem)} muted={!device}>
        <div className="grid grid-cols-1 gap-2 @[480px]/app:grid-cols-2">
          {preset.problems.map((p) => (
            <button
              key={p.id}
              type="button"
              {...coach(`intake-problem-${p.id}`)}
              aria-pressed={problemId === p.id}
              onClick={() => dispatch({ type: "pickProblem", problemId: p.id })}
              className="demo-tile flex min-h-[52px] cursor-pointer items-center justify-between gap-3 px-4 text-left"
            >
              <span className="text-[14px] font-semibold" style={{ color: "var(--lp-ink)" }}>
                {p.label}
              </span>
              {!isTech ? (
                <span className="lp-nums text-[13.5px] font-bold" style={{ color: "var(--lp-muted)" }}>
                  {formatMoney(p.priceCents)}
                </span>
              ) : null}
            </button>
          ))}
        </div>
      </Section>
    </Sheet>
  );
}

const METHODS: { id: PaymentMethod; label: string; icon: React.ReactNode }[] = [
  { id: "card", label: "Card", icon: <CreditCard className="h-6 w-6" aria-hidden="true" /> },
  { id: "cash", label: "Cash", icon: <Banknote className="h-6 w-6" aria-hidden="true" /> },
  { id: "other", label: "Other", icon: <Wallet className="h-6 w-6" aria-hidden="true" /> },
];

const METHOD_WORD: Record<PaymentMethod, string> = { card: "card", cash: "cash", other: "other" };

export function PaymentSheet({ state, dispatch }: ScreenProps) {
  const coach = useCoach();
  const repair = getSelectedRepair(state);
  if (!repair) return null;

  return (
    <Sheet
      title="Take payment"
      subtitle={`#${repair.number} · ${repair.customer}`}
      onClose={() => dispatch({ type: "closePayment" })}
      maxWidth={520}
    >
      {!repair.paid ? (
        <>
          <div className="rounded-[18px] px-5 py-6 text-center" style={{ backgroundColor: "var(--lp-surface)" }}>
            <p className="text-[13px] font-semibold" style={{ color: "var(--lp-faint)" }}>
              Total due
            </p>
            <p className="lp-nums mt-1 text-[40px] font-extrabold leading-none tracking-[-0.03em]" style={{ color: "var(--lp-ink)" }}>
              {formatMoney(repair.priceCents)}
            </p>
            <p className="mt-2 text-[13px]" style={{ color: "var(--lp-muted)" }}>
              {repair.device} · {repair.problem}
            </p>
          </div>
          <p className="mb-2 mt-5 text-[13px] font-bold" style={{ color: "var(--lp-ink)" }}>
            How are they paying?
          </p>
          <div className="mb-2 grid grid-cols-3 gap-2">
            {METHODS.map((m) => (
              <button
                key={m.id}
                type="button"
                {...coach(`pay-${m.id}`)}
                onClick={() => dispatch({ type: "pay", repairId: repair.id, method: m.id })}
                className="demo-tile flex min-h-[86px] cursor-pointer flex-col items-center justify-center gap-2"
              >
                <span style={{ color: "var(--lp-ink)" }}>{m.icon}</span>
                <span className="text-[14px] font-bold" style={{ color: "var(--lp-ink)" }}>
                  {m.label}
                </span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="py-2 text-center">
          <span
            className="demo-pop mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full"
            style={{ backgroundColor: "var(--lp-green-bg)", color: "var(--lp-green-fg)" }}
          >
            <Check className="h-7 w-7" strokeWidth={3} aria-hidden="true" />
          </span>
          <p className="mt-3 text-[22px] font-extrabold tracking-[-0.02em]" style={{ color: "var(--lp-ink)" }}>
            Paid {formatMoney(repair.priceCents)}
          </p>
          <p className="mt-1 text-[13.5px]" style={{ color: "var(--lp-muted)" }}>
            By {METHOD_WORD[repair.method ?? "card"]} · Receipt texted to {repair.customerFirst}
          </p>
          <button
            type="button"
            {...coach("pay-hand-over")}
            onClick={() => dispatch({ type: "handOver", repairId: repair.id })}
            className="demo-btn-primary mb-2 mt-6 h-12 w-full cursor-pointer text-[15px]"
          >
            Hand over to customer
          </button>
        </div>
      )}
    </Sheet>
  );
}

export function SaleCheckoutSheet({ state, dispatch }: ScreenProps) {
  const coach = useCoach();
  const total = cartTotalCents(state);
  return (
    <Sheet title="Charge" subtitle="Quick sale" onClose={() => dispatch({ type: "closeSaleCheckout" })} maxWidth={480}>
      <div className="rounded-[18px] px-5 py-6 text-center" style={{ backgroundColor: "var(--lp-surface)" }}>
        <p className="text-[13px] font-semibold" style={{ color: "var(--lp-faint)" }}>
          Total
        </p>
        <p className="lp-nums mt-1 text-[38px] font-extrabold leading-none tracking-[-0.03em]" style={{ color: "var(--lp-ink)" }}>
          {formatMoney(total)}
        </p>
      </div>
      <div className="mb-2 mt-4 grid grid-cols-2 gap-2">
        {METHODS.slice(0, 2).map((m) => (
          <button
            key={m.id}
            type="button"
            {...coach(`sale-pay-${m.id}`)}
            onClick={() => dispatch({ type: "chargeSale", method: m.id })}
            className="demo-tile flex min-h-[80px] cursor-pointer flex-col items-center justify-center gap-2"
          >
            <span style={{ color: "var(--lp-ink)" }}>{m.icon}</span>
            <span className="text-[14px] font-bold" style={{ color: "var(--lp-ink)" }}>
              {m.label}
            </span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}
