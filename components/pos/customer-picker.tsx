"use client";

import * as React from "react";
import { Check, Lock, UserRound, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ACTIONS, ICONS } from "@/components/ui/icons";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatCents } from "@/lib/money";
import { cn } from "@/components/ui/cn";
import { customerChipInfo } from "./terminal-logic";
import type { PosCustomer } from "./types";

export function CustomerPicker({
  customers,
  customerId,
  onCustomerChange,
  disabled,
  ticketNumber,
  compact = false,
}: {
  customers: PosCustomer[];
  customerId: string | null;
  onCustomerChange: (id: string | null) => void;
  disabled?: boolean;
  ticketNumber?: number | null;
  /** One 48px chip ("Walk-in" / the name, tap to change) for the one-screen register. */
  compact?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");

  const onOpenChange = (next: boolean) => {
    if (next) setQuery("");
    setOpen(next);
  };

  const selected = React.useMemo(
    () => (customerId ? customers.find((c) => c.id === customerId) ?? null : null),
    [customers, customerId],
  );

  const needle = query.trim().toLowerCase();
  const digitsOnlyNeedle = needle.replace(/\D/g, "");

  const visible = React.useMemo(() => {
    if (!needle) return customers;
    return customers.filter((c) => {
      if (c.label.toLowerCase().includes(needle)) return true;
      if (c.email && c.email.toLowerCase().includes(needle)) return true;
      if (c.phone) {
        if (c.phone.toLowerCase().includes(needle)) return true;
        if (digitsOnlyNeedle && c.phone.replace(/\D/g, "").includes(digitsOnlyNeedle)) {
          return true;
        }
      }
      return false;
    });
  }, [customers, needle, digitsOnlyNeedle]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* --------------------------------- Trigger / Current selection box */}
      {compact ? (
        <CustomerChip
          selected={selected}
          disabled={disabled}
          ticketNumber={ticketNumber}
          onDetach={() => onCustomerChange(null)}
        />
      ) : (
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <DialogTrigger asChild>
            <Button
              type="button"
              variant="outline"
              disabled={disabled}
              className={cn(
                "h-16 flex-1 justify-between rounded-xl px-4 text-left font-normal transition-colors",
                selected
                  ? "border-accent/40 bg-surface-hover/50 hover:bg-surface-hover"
                  : "border-2 border-dashed border-border-strong text-foreground hover:bg-surface-hover",
              )}
              aria-label={selected ? "Change customer" : "Add customer"}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                {disabled ? (
                  <Lock className="size-4 shrink-0 text-muted-foreground" />
                ) : (
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface-hover"><ICONS.customer className="size-5 text-foreground" /></span>
                )}
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-base font-semibold text-foreground">
                    {selected ? selected.label : "Add customer"}
                  </span>
                  {!selected ? <span className="text-label text-muted-foreground">Optional · walk-in if left empty</span> : null}
                  {selected && (selected.creditBalanceCents > 0 || selected.taxExempt) ? (
                    <span className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
                      {selected.creditBalanceCents > 0 ? (
                        <span className="font-semibold text-status-resolved-fg">
                          {formatCents(selected.creditBalanceCents)} credit
                        </span>
                      ) : null}
                      {selected.creditBalanceCents > 0 && selected.taxExempt ? (
                        <span>·</span>
                      ) : null}
                      {selected.taxExempt ? (
                        <span className="font-medium text-status-in-progress-fg">
                          Tax exempt
                        </span>
                      ) : null}
                    </span>
                  ) : null}
                </div>
              </div>

              {!disabled && (
                <span className="shrink-0 text-sm font-semibold text-foreground underline-offset-2 group-hover:underline">
                  {selected ? "Change" : "+ Add"}
                </span>
              )}
            </Button>
          </DialogTrigger>

          {/* Quick-detach button when customer is attached and not locked */}
          {selected && !disabled ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-12 shrink-0 text-muted-foreground hover:text-foreground"
              title="Detach customer (switch to Walk-in)"
              onClick={() => onCustomerChange(null)}
            >
              <X className="size-4" />
              <span className="sr-only">Switch to walk-in</span>
            </Button>
          ) : null}
        </div>

        {disabled && ticketNumber ? (
          <p className="text-caption leading-snug text-muted-foreground">
            The customer is set by ticket #{ticketNumber}. Remove the ticket to
            change it.
          </p>
        ) : null}
      </div>
      )}

      {/* --------------------------------- Customer search modal */}
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Attach a customer</DialogTitle>
          <DialogDescription>
            Search by name, phone, or email to link this sale to a customer account.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          <div className="relative">
            <ACTIONS.search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                // Enter takes the top match, the same as at check-in.
                if (e.key !== "Enter" || e.nativeEvent.isComposing || !query.trim() || !visible[0]) return;
                e.preventDefault();
                onCustomerChange(visible[0].id);
                setOpen(false);
              }}
              enterKeyHint="search"
              placeholder="Search by name, phone, or email…"
              className="h-12 pl-10 pr-9 text-[14px]"
              // Opened to search: the cursor (and a phone's keyboard) is wanted here.
              autoFocus
            />
            {query.length > 0 && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label="Clear search"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          <div className="max-h-[50vh] overflow-y-auto rounded-md border border-border">
            {/* Quick option: Walk-in (no account) */}
            <button
              type="button"
              onClick={() => {
                onCustomerChange(null);
                setOpen(false);
              }}
              className={cn(
                "flex w-full items-center justify-between border-b border-border px-4 py-3 text-left transition-colors hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                !customerId ? "bg-accent/5 font-medium" : "",
              )}
            >
              <div className="flex items-center gap-3">
                <div className="flex size-8 items-center justify-center rounded-full bg-surface-hover text-muted-foreground">
                  <UserRound className="size-4" />
                </div>
                <div>
                  <span className="block text-[14px] text-foreground">
                    Walk-in Customer
                  </span>
                  <span className="block text-caption text-muted-foreground">
                    Anonymous sale (no customer record)
                  </span>
                </div>
              </div>
              {!customerId ? (
                <Check className="size-4 text-accent shrink-0" />
              ) : null}
            </button>

            {/* Filtered list */}
            {visible.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-muted-foreground">
                <p>No customers match &ldquo;{query}&rdquo;.</p>
                <p className="mt-1 text-xs text-faint-foreground">
                  Check the spelling or search by digits of the phone number.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {visible.map((c) => {
                  const isCurrent = c.id === customerId;
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => {
                          onCustomerChange(c.id);
                          setOpen(false);
                        }}
                        className={cn(
                          "flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                          isCurrent ? "bg-accent/5" : "",
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline gap-2">
                            <span className="truncate text-[14px] font-medium text-foreground">
                              {c.label}
                            </span>
                            {c.creditBalanceCents > 0 ? (
                              <span className="shrink-0 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11.5px] font-semibold text-status-resolved-fg">
                                {formatCents(c.creditBalanceCents)} credit
                              </span>
                            ) : null}
                            {c.taxExempt ? (
                              <span className="shrink-0 rounded-full bg-amber-500/10 px-2 py-0.5 text-[11.5px] font-medium text-status-in-progress-fg">
                                Tax exempt
                              </span>
                            ) : null}
                          </div>

                          {(c.phone || c.email) && (
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-caption text-muted-foreground">
                              {c.phone ? <span>{c.phone}</span> : null}
                              {c.phone && c.email ? <span>·</span> : null}
                              {c.email ? (
                                <span className="truncate">{c.email}</span>
                              ) : null}
                            </div>
                          )}
                        </div>

                        {isCurrent ? (
                          <Check className="size-4 text-accent shrink-0" />
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="flex items-center justify-between text-caption text-muted-foreground">
            <span>
              {visible.length} customer{visible.length === 1 ? "" : "s"} available
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setOpen(false)}
            >
              Done
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The cart header's customer chip: the name (or "Walk-in"), what tapping does,
 * and a detach button. A long name is cut with an ellipsis and stays readable
 * in full through the tooltip and the dialog it opens.
 */
function CustomerChip({
  selected,
  disabled,
  ticketNumber,
  onDetach,
}: {
  selected: PosCustomer | null;
  disabled?: boolean;
  ticketNumber?: number | null;
  onDetach: () => void;
}) {
  const info = customerChipInfo(selected);
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex items-center gap-2">
        <DialogTrigger asChild>
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            aria-label={selected ? "Change customer" : "Add customer"}
            title={selected ? selected.label : undefined}
            className={cn(
              "h-12 min-w-0 flex-1 justify-between gap-3 rounded-xl px-3 text-left font-normal",
              info.walkIn ? "border-dashed" : "bg-surface-hover/50",
            )}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              {disabled ? (
                <Lock className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              ) : (
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-hover">
                  <ICONS.customer className="size-4 text-foreground" aria-hidden />
                </span>
              )}
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-body font-semibold leading-tight text-foreground">
                  {info.name}
                </span>
                {info.facts.length > 0 ? (
                  <span className="truncate text-caption leading-tight text-muted-foreground">
                    {info.facts.join(" · ")}
                  </span>
                ) : null}
              </span>
            </span>
            {disabled ? null : (
              <span className="shrink-0 text-label font-semibold text-accent-soft-foreground">
                {selected ? "Change" : "Add customer"}
              </span>
            )}
          </Button>
        </DialogTrigger>

        {selected && !disabled ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-12 shrink-0 text-muted-foreground hover:text-foreground"
            title="Detach customer (switch to Walk-in)"
            onClick={onDetach}
          >
            <X className="size-4" aria-hidden />
            <span className="sr-only">Switch to walk-in</span>
          </Button>
        ) : null}
      </div>

      {disabled && ticketNumber ? (
        // One line on the tablet register, where every pixel of height goes to the
        // lines: the "Remove" button sits in the repair's header right below, so the
        // rest of the sentence is kept for screen readers there.
        <p className="text-caption leading-snug text-muted-foreground">
          The customer is set by repair #{ticketNumber}.
          <span className="lg:sr-only"> Remove the repair to change it.</span>
        </p>
      ) : null}
    </div>
  );
}
