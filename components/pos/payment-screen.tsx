"use client";

import * as React from "react";
import { ArrowLeft, Banknote, CreditCard, Delete, Ellipsis, ReceiptText, Split, Wallet } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { formatCents, parseCents } from "@/lib/money";
import { cashChange } from "./tender-pieces";
import type { TenderMethod } from "./types";

/**
 * Notes a customer is likely to hand over for this amount: the next round $5,
 * $10, $20, $50 and $100 above it, without repeats. $115.51 → $120, $150, $200.
 */
export function cashSuggestions(dueCents: number, count = 3): number[] {
  const due = Math.max(0, Math.round(dueCents));
  const out: number[] = [];
  for (const step of [500, 1000, 2000, 5000, 10000]) {
    const next = Math.ceil((due + 1) / step) * step;
    if (next > due && !out.includes(next)) out.push(next);
    if (out.length === count) break;
  }
  return out;
}

/**
 * Common cash notes strictly smaller than the total, for a Cash + card split.
 * $115.51 → $20, $50, $100; $35.00 → $5, $10, $20. Never suggests an amount
 * equal to the "Half" button or >= the total (which would not be a split).
 */
export function splitCashSuggestions(totalCents: number, count = 3): number[] {
  const total = Math.max(0, Math.round(totalCents));
  const half = Math.floor(total / 2);
  const notes = [100, 500, 1000, 2000, 5000, 10000, 20000, 50000];
  return notes.filter((cents) => cents < total && cents !== half).slice(-count);
}

/**
 * Cash on the till: what was handed over (type it, tap a note, or use the
 * pad), and the change, live, in green. In `split` mode it takes the cash
 * part of a Cash + card sale and works out what to key into the card machine.
 * The text is owned by the tender form so the sale posts exactly what is on screen.
 *
 * The first key after the amount was filled in starts a fresh number: the
 * screen opens on the exact (or half) amount, and a cashier typing "40" means
 * $40, not $57.7540.
 */
export function CashPad({
  dueCents,
  received,
  onReceived,
  mode = "cash",
}: {
  dueCents: number;
  received: string;
  onReceived: (next: string) => void;
  /** "split": one cash-part input for Cash + card; computes the card amount live. */
  mode?: "cash" | "split";
}) {
  const isSplit = mode === "split";
  const fresh = React.useRef(true);
  const { changeCents, short } = cashChange(received, dueCents);
  const cashPartCents = parseCents(received);
  const cardPartCents = Math.round(dueCents) - cashPartCents;
  const halfCents = Math.floor(Math.max(0, Math.round(dueCents)) / 2);
  const set = (value: string, startFresh: boolean) => {
    fresh.current = startFresh;
    onReceived(value);
  };
  const press = (key: string) => {
    const current = fresh.current ? "" : received;
    if (key === "back") {
      set(current.slice(0, -1), false);
      return;
    }
    if (key === ".") {
      if (current.includes(".")) return;
      set(`${current || "0"}.`, false);
      return;
    }
    const [, decimals = null] = current.split(".");
    if (decimals !== null && decimals.length >= 2) return;
    if (current.replace(".", "").length >= 7) return;
    set(current === "0" ? key : `${current}${key}`, false);
  };
  const quick = isSplit ? splitCashSuggestions(dueCents) : cashSuggestions(dueCents);
  const splitInvalidZero = cashPartCents <= 0;
  const splitInvalidFull = !splitInvalidZero && cardPartCents <= 0;

  return (
    <div className="flex flex-1 flex-col gap-3">
      <label className="flex h-14 shrink-0 items-center justify-between gap-3 rounded-xl border-2 border-accent bg-surface px-4 pointer-coarse:h-16">
        <span className="text-[13px] font-semibold text-muted-foreground">
          {isSplit ? "Cash part" : "Cash received"}
        </span>
        <input
          value={received}
          onChange={(event) => set(event.target.value, false)}
          onFocus={(event) => event.target.select()}
          inputMode="decimal"
          aria-label={isSplit ? "Cash part" : "Cash received"}
          autoComplete="off"
          className="w-40 min-w-0 bg-transparent text-right !text-[26px] font-bold tabular-nums tracking-tight text-foreground outline-none"
        />
      </label>

      <div className="grid shrink-0 grid-cols-4 gap-2">
        {isSplit ? (
          halfCents > 0 && halfCents < dueCents ? (
            <QuickNote label="Half" pressed={cashPartCents === halfCents} onClick={() => set((halfCents / 100).toFixed(2), true)} />
          ) : null
        ) : (
          <QuickNote label="Exact" pressed={parseCents(received) === dueCents} onClick={() => set((dueCents / 100).toFixed(2), true)} />
        )}
        {quick.map((cents) => (
          <QuickNote
            key={cents}
            label={formatCents(cents).replace(/\.00$/, "")}
            pressed={parseCents(received) === cents}
            onClick={() => set((cents / 100).toFixed(2), true)}
          />
        ))}
      </div>

      <div className="grid shrink-0 grid-cols-3 gap-2 [grid-auto-rows:48px] pointer-coarse:[grid-auto-rows:56px]">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0"].map((key) => (
          <PadKey key={key} label={key} onClick={() => press(key)} />
        ))}
        <PadKey label={<Delete className="size-6" aria-hidden />} aria="Delete the last digit" onClick={() => press("back")} />
      </div>

      {isSplit ? (
        <div
          role="status"
          className={cn(
            "flex min-h-14 shrink-0 items-center justify-between gap-3 rounded-xl px-4 py-2.5",
            splitInvalidZero || splitInvalidFull
              ? "bg-destructive-soft text-destructive"
              : "border border-accent/25 bg-accent-soft text-accent-soft-foreground",
          )}
        >
          {splitInvalidZero ? (
            <>
              <span className="text-[15px] font-bold leading-tight">Enter the cash part</span>
              <span className="text-[24px] font-bold tabular-nums tracking-tight">{formatCents(dueCents)}</span>
            </>
          ) : splitInvalidFull ? (
            <span className="text-[14.5px] font-bold leading-snug">
              Cash must be less than {formatCents(dueCents)}. Use Cash instead if they are paying it all in cash.
            </span>
          ) : (
            <>
              <span className="flex min-w-0 flex-col">
                <span className="text-[15px] font-bold leading-tight">Key into card machine</span>
                <span className="text-caption font-semibold opacity-90">Take {formatCents(cashPartCents)} cash, then run card</span>
              </span>
              <span className="shrink-0 text-[26px] font-bold tabular-nums tracking-tight" data-testid="split-card-due">
                {formatCents(cardPartCents)}
              </span>
            </>
          )}
        </div>
      ) : (
        <div
          role="status"
          className={cn(
            "flex h-14 shrink-0 items-center justify-between gap-4 rounded-xl px-4",
            short ? "bg-destructive-soft text-destructive" : "bg-status-resolved-bg text-status-resolved-fg",
          )}
        >
          <span className="text-[15px] font-bold">{short ? "Still owing" : "Change due"}</span>
          <span className="text-[26px] font-bold tabular-nums tracking-tight">{formatCents(Math.abs(changeCents))}</span>
        </div>
      )}
    </div>
  );
}

function QuickNote({ label, pressed, onClick }: { label: string; pressed: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className={cn(
        "h-10 rounded-lg border text-[14px] font-semibold tabular-nums transition-colors pointer-coarse:h-12",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
        pressed ? "border-accent bg-accent-soft text-accent-soft-foreground" : "border-border bg-surface text-foreground hover:border-border-strong hover:bg-surface-hover",
      )}
    >
      {label}
    </button>
  );
}

function PadKey({ label, aria, onClick }: { label: React.ReactNode; aria?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={aria}
      className="flex items-center justify-center rounded-lg border border-border bg-surface text-[20px] font-semibold tabular-nums text-foreground transition-colors hover:bg-surface-hover active:translate-y-px active:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      {label}
    </button>
  );
}

type MethodTile = { method: TenderMethod; label: string; hint: string; icon: React.ComponentType<{ className?: string }>; disabled?: boolean };

/**
 * "Take payment": the left of the screen while the bill on the right is being
 * paid. The amount, every way to pay at once (nothing hidden behind "More"),
 * and the chosen tender's own panel (cash pad, card machine, reference).
 */
export function PaymentWork({
  dueCents,
  summary,
  method,
  onMethod,
  creditCents,
  customerName,
  hasCardMachine,
  onBack,
  pending,
  children,
}: {
  dueCents: number;
  /** "Sam Carter · Repair #1043 and 1 item" */
  summary: string;
  method: TenderMethod;
  onMethod: (method: TenderMethod) => void;
  creditCents: number;
  customerName: string | null;
  hasCardMachine: boolean;
  onBack: () => void;
  pending: boolean;
  /** The chosen tender's panel. */
  children: React.ReactNode;
}) {
  const methods: MethodTile[] = [
    { method: "CASH", label: "Cash", hint: "Notes and coins", icon: Banknote },
    { method: "CARD", label: "Card", hint: hasCardMachine ? "Card machine or typed in" : "Your card machine", icon: CreditCard },
    { method: "SPLIT", label: "Cash + card", hint: "Part each way", icon: Split },
    { method: "CHECK", label: "Check", hint: "Add a reference", icon: ReceiptText },
    {
      method: "CREDIT",
      label: "Store credit",
      hint: creditCents > 0 ? `${formatCents(creditCents)} available` : customerName ? `${customerName} has none` : "Add a customer with credit",
      icon: Wallet,
      disabled: creditCents <= 0,
    },
    { method: "OTHER", label: "Other", hint: "Add a reference", icon: Ellipsis },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex h-10 shrink-0 items-center justify-between gap-3">
        <h1 className="text-[20px] font-bold tracking-tight">Take payment</h1>
        <Button variant="ghost" onClick={onBack} disabled={pending} className="h-10 rounded-lg px-3 text-[14px] font-semibold">
          <ArrowLeft aria-hidden />
          Back to sale
        </Button>
      </div>

      <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] xl:overflow-visible">
        <div className="flex flex-col gap-4 xl:min-h-0">
          {/* On a counter tablet (md to xl) the bill beside it already shows the total, so this card steps aside and the keypad fits on screen. */}
          <section className="flex shrink-0 flex-col gap-0.5 rounded-xl border border-border bg-surface px-5 py-4 md:max-xl:hidden">
            <span className="text-[13px] font-semibold text-muted-foreground">To pay</span>
            <span className="text-[28px] font-bold leading-tight tabular-nums tracking-tight text-foreground" data-testid="pay-due">
              {formatCents(dueCents)}
            </span>
            <span className="text-[14px] font-medium text-muted-foreground">{summary}</span>
          </section>

          <section aria-label="How are they paying?" className="flex shrink-0 flex-col gap-3 rounded-xl border border-border bg-surface p-4">
            <span className="px-1 text-[13px] font-semibold text-muted-foreground">How are they paying?</span>
            <div role="radiogroup" className="grid grid-cols-2 gap-2 lg:grid-cols-3 xl:grid-cols-2">
              {methods.map((tile) => {
                const Icon = tile.icon;
                const on = method === tile.method;
                return (
                  <button
                    key={tile.method}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={tile.disabled || pending}
                    onClick={() => onMethod(tile.method)}
                    className={cn(
                      "flex min-h-12 items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors xl:min-h-16",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      on
                        ? "border-accent bg-accent-soft text-accent-soft-foreground ring-1 ring-accent"
                        : "border-border bg-surface text-foreground hover:border-border-strong hover:bg-surface-hover",
                      "disabled:cursor-not-allowed disabled:border-dashed disabled:bg-surface-hover/60 disabled:text-faint-foreground",
                    )}
                  >
                    <Icon className="size-5 shrink-0" aria-hidden />
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="text-[14.5px] font-semibold leading-tight">{tile.label}</span>
                      <span className={cn("text-[12px] font-medium leading-tight max-xl:hidden", on ? "" : "text-faint-foreground")}>{tile.hint}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        <section aria-label="Payment details" className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 xl:min-h-0 xl:self-start xl:overflow-y-auto">
          {children}
        </section>
      </div>
    </div>
  );
}
