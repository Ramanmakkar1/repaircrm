"use client";

import * as React from "react";
import { AlertCircle, ArrowLeft, Check, Loader2, Lock, UserPlus, UserRound, X } from "lucide-react";

import { createCustomerAction, type CustomerFormState } from "@/app/(app)/customers/actions";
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
import { Label } from "@/components/ui/label";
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
  depositCents = 0,
  compact = false,
  canCreateCustomer = false,
  shopTaxRateBps = 0,
  onCustomerCreated,
}: {
  customers: PosCustomer[];
  customerId: string | null;
  onCustomerChange: (id: string | null) => void;
  disabled?: boolean;
  ticketNumber?: number | null;
  /** Deposit already taken off this bill: subtracted from shown credit so it never reads as spare money. */
  depositCents?: number;
  /** One 48px chip ("Walk-in" / the name, tap to change) for the one-screen register. */
  compact?: boolean;
  /** Front desk and owner: allow creating a new customer right from the till. */
  canCreateCustomer?: boolean;
  /** Default tax rate for a newly created customer (displayed until checkout re-prices on the server). */
  shopTaxRateBps?: number;
  /** Called with the newly saved customer so the register can attach them without losing the cart. */
  onCustomerCreated?: (customer: PosCustomer) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [creating, setCreating] = React.useState(false);
  const [newName, setNewName] = React.useState("");
  const [newPhone, setNewPhone] = React.useState("");
  const [newEmail, setNewEmail] = React.useState("");
  const [createError, setCreateError] = React.useState<string | null>(null);
  const [duplicateState, setDuplicateState] = React.useState<Pick<NonNullable<CustomerFormState>, "duplicates" | "duplicateCheck"> | null>(null);
  const [saving, startSaving] = React.useTransition();

  const resetCreateForm = () => {
    setCreating(false);
    setNewName("");
    setNewPhone("");
    setNewEmail("");
    setCreateError(null);
    setDuplicateState(null);
  };

  const onOpenChange = (next: boolean) => {
    if (saving) return;
    if (next) {
      setQuery("");
      resetCreateForm();
    } else {
      resetCreateForm();
    }
    setOpen(next);
  };

  const openNewCustomer = () => {
    const typed = query.trim();
    setCreateError(null);
    setDuplicateState(null);
    if (typed.includes("@")) {
      setNewName("");
      setNewPhone("");
      setNewEmail(typed);
    } else if (/\d{3,}/.test(typed) && !/[a-zA-Z]/.test(typed)) {
      setNewName("");
      setNewPhone(typed);
      setNewEmail("");
    } else {
      setNewName(typed);
      setNewPhone("");
      setNewEmail("");
    }
    setCreating(true);
  };

  const submitNewCustomer = (confirmDuplicate?: string) => {
    const name = newName.trim();
    const phone = newPhone.trim();
    const email = newEmail.trim();
    if (!name) {
      setCreateError("Enter the customer's name.");
      return;
    }
    if (!phone && !email) {
      setCreateError("Add a phone number or an email address.");
      return;
    }
    setCreateError(null);
    startSaving(async () => {
      const formData = new FormData();
      formData.set("noRedirect", "1");
      formData.set("name", name);
      if (phone) formData.set("mobile", phone);
      if (email) {
        formData.set("email", email);
        formData.set("emailOptIn", "on");
      }
      if (confirmDuplicate) formData.set("confirmDuplicate", confirmDuplicate);

      let result: CustomerFormState;
      try {
        result = await createCustomerAction(undefined, formData);
      } catch {
        setCreateError("Could not save this customer. Try again.");
        return;
      }
      if (result?.duplicates?.length) {
        setDuplicateState({ duplicates: result.duplicates, duplicateCheck: result.duplicateCheck });
        setCreateError(result.error ?? "This phone number already belongs to a customer.");
        return;
      }
      if (result?.created) {
        const c = result.created;
        const fullName = [c.firstName, c.lastName].filter(Boolean).join(" ").trim();
        const label = c.businessName
          ? fullName
            ? `${c.businessName} — ${fullName}`
            : c.businessName
          : fullName || c.mobile || c.phone || "Customer";
        const created: PosCustomer = {
          id: c.id,
          label,
          phone: c.mobile || c.phone,
          email: c.email,
          creditBalanceCents: 0,
          taxRateBps: shopTaxRateBps,
          taxExempt: false,
        };
        onCustomerCreated?.(created);
        onCustomerChange(created.id);
        resetCreateForm();
        setOpen(false);
        return;
      }
      const fieldMsg = result?.fieldErrors ? Object.values(result.fieldErrors)[0] : null;
      setCreateError(fieldMsg || result?.error || "Could not save this customer. Try again.");
    });
  };

  const selected = React.useMemo(
    () => (customerId ? customers.find((c) => c.id === customerId) ?? null : null),
    [customers, customerId],
  );
  const spendableCredit = Math.max(0, (selected?.creditBalanceCents ?? 0) - Math.max(0, depositCents));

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
          depositCents={depositCents}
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
                  {selected && (spendableCredit > 0 || selected.taxExempt) ? (
                    <span className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
                      {spendableCredit > 0 ? (
                        <span className="font-semibold text-status-resolved-fg">
                          {formatCents(spendableCredit)} credit
                        </span>
                      ) : null}
                      {spendableCredit > 0 && selected.taxExempt ? (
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

      {/* --------------------------------- Customer search / create modal */}
      <DialogContent className="max-w-lg">
        {creating && canCreateCustomer ? (
          <>
            <DialogHeader>
              <DialogTitle>New customer</DialogTitle>
              <DialogDescription>
                A name plus a phone number or email is enough. They will be attached to this sale.
              </DialogDescription>
            </DialogHeader>

            <form
              onSubmit={(event) => {
                event.preventDefault();
                submitNewCustomer();
              }}
              noValidate
              className="flex flex-col gap-3.5"
            >
              {createError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive-soft px-3.5 py-3 text-sm font-medium text-destructive"
                >
                  <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>{createError}</span>
                </div>
              ) : null}

              {duplicateState?.duplicates?.length ? (
                <div className="flex flex-col gap-2 rounded-xl border border-status-in-progress/40 bg-status-in-progress-bg p-3.5 text-status-in-progress-fg">
                  <p className="text-sm font-bold">Already on file:</p>
                  <div className="flex flex-col gap-1.5">
                    {duplicateState.duplicates.map((dup) => {
                      const existing = customers.find((c) => c.id === dup.id);
                      const dupName = existing?.label ?? ([dup.firstName, dup.lastName].filter(Boolean).join(" ").trim() || "Customer");
                      return (
                        <Button
                          key={dup.id}
                          type="button"
                          variant="outline"
                          className="h-12 justify-between rounded-xl bg-surface text-foreground"
                          disabled={saving}
                          onClick={() => {
                            if (!existing) {
                              onCustomerCreated?.({
                                id: dup.id,
                                label: dupName,
                                phone: newPhone.trim() || null,
                                email: null,
                                creditBalanceCents: 0,
                                taxRateBps: shopTaxRateBps,
                                taxExempt: false,
                              });
                            }
                            onCustomerChange(dup.id);
                            resetCreateForm();
                            setOpen(false);
                          }}
                        >
                          <span className="truncate font-semibold">Use {dupName}</span>
                          {existing?.phone ? <span className="shrink-0 text-label text-muted-foreground">{existing.phone}</span> : null}
                        </Button>
                      );
                    })}
                  </div>
                  {duplicateState.duplicateCheck ? (
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-11 self-start rounded-xl text-status-in-progress-fg hover:bg-surface/60"
                      disabled={saving}
                      onClick={() => submitNewCustomer(duplicateState.duplicateCheck)}
                    >
                      Create a new customer anyway
                    </Button>
                  ) : null}
                </div>
              ) : null}

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="pos-new-customer-name">Name</Label>
                <Input
                  id="pos-new-customer-name"
                  value={newName}
                  onChange={(e) => {
                    setNewName(e.target.value);
                    setCreateError(null);
                  }}
                  placeholder="e.g. Sarah Patel"
                  className="h-12 text-base"
                  autoFocus
                  maxLength={120}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="pos-new-customer-phone">Phone</Label>
                <Input
                  id="pos-new-customer-phone"
                  type="tel"
                  value={newPhone}
                  onChange={(e) => {
                    setNewPhone(e.target.value);
                    setCreateError(null);
                    setDuplicateState(null);
                  }}
                  placeholder="(555) 123-4567"
                  className="h-12 text-base"
                  maxLength={40}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="pos-new-customer-email">Email</Label>
                <Input
                  id="pos-new-customer-email"
                  type="email"
                  value={newEmail}
                  onChange={(e) => {
                    setNewEmail(e.target.value);
                    setCreateError(null);
                  }}
                  placeholder="sarah@example.com"
                  className="h-12 text-base"
                  maxLength={160}
                />
              </div>

              <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
                <Button
                  type="button"
                  variant="outline"
                  className="h-12 rounded-xl text-base"
                  disabled={saving}
                  onClick={() => {
                    setCreating(false);
                    setCreateError(null);
                    setDuplicateState(null);
                  }}
                >
                  <ArrowLeft aria-hidden />
                  Back to search
                </Button>
                <Button type="submit" className="h-12 rounded-xl px-6 text-base font-bold" disabled={saving}>
                  {saving ? <Loader2 className="animate-spin" aria-hidden /> : <UserPlus aria-hidden />}
                  {saving ? "Saving…" : "Save and attach"}
                </Button>
              </div>
            </form>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Attach a customer</DialogTitle>
              <DialogDescription>
                Search by name, phone, or email to link this sale to a customer account.
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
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
                {canCreateCustomer ? (
                  <Button
                    type="button"
                    variant="soft"
                    className="h-12 shrink-0 rounded-xl px-4 text-sm font-bold"
                    onClick={openNewCustomer}
                  >
                    <UserPlus className="size-4" aria-hidden />
                    New customer
                  </Button>
                ) : null}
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
                    "flex min-h-12 w-full items-center justify-between border-b border-border px-4 py-3 text-left transition-colors hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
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
                  <div className="flex flex-col items-center gap-2 px-5 py-8 text-center text-sm text-muted-foreground">
                    <p>No customers match &ldquo;{query}&rdquo;.</p>
                    <p className="text-xs text-faint-foreground">
                      Check the spelling or search by digits of the phone number.
                    </p>
                    {canCreateCustomer ? (
                      <Button
                        type="button"
                        variant="outline"
                        className="mt-1 h-12 rounded-xl px-4 text-sm font-bold text-foreground"
                        onClick={openNewCustomer}
                      >
                        <UserPlus className="size-4" aria-hidden />
                        Add &ldquo;{query.trim()}&rdquo; as a new customer
                      </Button>
                    ) : null}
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
                              "flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                              isCurrent ? "bg-accent/5" : "",
                            )}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline gap-2">
                                <span className="truncate text-[14px] font-medium text-foreground">
                                  {c.label}
                                </span>
                                {c.creditBalanceCents > 0 ? (
                                  <span className="shrink-0 rounded-full bg-status-resolved-bg px-2 py-0.5 text-[11.5px] font-semibold text-status-resolved-fg">
                                    {formatCents(c.creditBalanceCents)} credit
                                  </span>
                                ) : null}
                                {c.taxExempt ? (
                                  <span className="shrink-0 rounded-full bg-status-in-progress-bg px-2 py-0.5 text-[11.5px] font-medium text-status-in-progress-fg">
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
                  className="min-h-11"
                  onClick={() => setOpen(false)}
                >
                  Done
                </Button>
              </div>
            </div>
          </>
        )}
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
  depositCents = 0,
  onDetach,
}: {
  selected: PosCustomer | null;
  disabled?: boolean;
  ticketNumber?: number | null;
  depositCents?: number;
  onDetach: () => void;
}) {
  const info = customerChipInfo(selected, depositCents);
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
