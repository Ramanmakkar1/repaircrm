"use client";

import * as React from "react";
import { Percent } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { parseCents } from "@/lib/money";
import { saleDiscount, trimPercent, type SaleDiscount } from "./discount";

/**
 * "Discount": money off the current sale, as a percentage or an amount.
 * Checked here against the bill on screen and the owner's ceiling, then priced
 * again by the server at checkout (components/pos/discount.ts).
 */
export function DiscountDialog({
  lines,
  discount,
  maxBps,
  onApply,
  disabled = false,
}: {
  lines: readonly { quantity: number; unitPriceCents: number; taxable: boolean }[];
  discount: SaleDiscount | null;
  maxBps: number | null;
  onApply: (discount: SaleDiscount | null) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const [kind, setKind] = React.useState<SaleDiscount["kind"]>("percent");
  const [value, setValue] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const valueId = React.useId();

  const onOpenChange = (next: boolean) => {
    if (next) {
      setKind(discount?.kind ?? "percent");
      setValue(discount ? (discount.kind === "percent" ? trimPercent(discount.bps) : (discount.cents / 100).toFixed(2)) : "");
      setError(null);
    }
    setOpen(next);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const next: SaleDiscount =
      kind === "percent"
        ? { kind, bps: Math.round((Number.parseFloat(value.replace(/[%\s]/g, "")) || 0) * 100) }
        : { kind, cents: parseCents(value) };
    const priced = saleDiscount(lines, next, maxBps);
    if (!priced.ok) {
      setError(priced.error);
      return;
    }
    onApply(priced.cents > 0 ? next : null);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          className="-ml-1 flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-[14px] font-semibold text-accent-soft-foreground transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-50"
        >
          <Percent className="size-4" aria-hidden />
          {discount ? "Change discount" : "Add discount"}
        </button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Discount</DialogTitle>
          <DialogDescription>
            Money off this sale. Tax is worked out after the discount.
            {maxBps !== null ? ` The most this shop allows is ${trimPercent(maxBps)}%.` : ""}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="flex flex-col gap-4">
          {error ? (
            <p role="alert" className="rounded-md border border-destructive/40 bg-destructive-soft px-4 py-3 text-sm font-medium text-destructive">
              {error}
            </p>
          ) : null}

          <div role="radiogroup" aria-label="Take off" className="grid grid-cols-2 gap-2">
            {(
              [
                ["percent", "A percentage"],
                ["amount", "An amount"],
              ] as const
            ).map(([option, label]) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={kind === option}
                onClick={() => {
                  setKind(option);
                  setError(null);
                }}
                className={cn(
                  "flex min-h-12 items-center justify-center rounded-xl border px-3 text-[14.5px] font-semibold transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  kind === option
                    ? "border-accent bg-accent-soft text-accent-soft-foreground ring-1 ring-accent"
                    : "border-border bg-surface text-foreground hover:border-border-strong hover:bg-surface-hover",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor={valueId}>{kind === "percent" ? "Percent off" : "Amount off"}</Label>
            <Input
              id={valueId}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              inputMode="decimal"
              placeholder={kind === "percent" ? "10" : "5.00"}
              className="h-12 text-right text-lg font-bold tabular-nums"
              autoFocus
            />
          </div>

          <DialogFooter>
            {discount ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  onApply(null);
                  setOpen(false);
                }}
              >
                Remove discount
              </Button>
            ) : (
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
            )}
            <Button type="submit">Apply</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
