"use client";

import * as React from "react";
import { Search, UserPlus, X } from "lucide-react";

import { Input } from "@/components/ui/input";
import { prefersFinePointer } from "@/components/ui/auto-focus";
import { cn } from "@/components/ui/cn";
import { contactFromQuery, matchesCustomer, newCustomerContactMessage, type SearchCustomer } from "@/lib/customers/search-options";

export type ComboCustomer = SearchCustomer;

/** Matches lib/customers/quick-add.ts — kept literal so this file stays client-safe. */
const NEW = "new";

/**
 * Pick a customer by typing, or add a new one right here.
 *
 * Replaces a plain dropdown that listed EVERY customer with no search — fine
 * for the demo's eight, hopeless for a shop with two thousand. Posts
 * `customerId` (an id, or "new" with the `newCustomer*` fields) as ordinary
 * form fields, so any server action can read it with
 * `readQuickCustomer` / `findOrCreateQuickCustomer`.
 */
export function CustomerCombobox({
  customers,
  value,
  onChange,
  allowNew = true,
  invalid = false,
  newValue = NEW,
  id,
  autoFocus = false,
}: {
  customers: ComboCustomer[];
  value: string;
  onChange: (id: string) => void;
  allowNew?: boolean;
  invalid?: boolean;
  newValue?: string;
  id?: string;
  /**
   * The form's first question: the cursor waits in the search on a counter PC
   * and waits for a tap on a touch screen (components/ui/auto-focus.ts).
   */
  autoFocus?: boolean;
}) {
  const [query, setQuery] = React.useState("");
  const [person, setPerson] = React.useState({ name: "", phone: "", email: "", smsOk: true });
  const selected = customers.find((customer) => customer.id === value) ?? null;

  const matches = React.useMemo(() => {
    return customers.filter((customer) => matchesCustomer(customer, query)).slice(0, 30);
  }, [customers, query]);

  // Not `required` on the name: a phone number alone is enough. Native validity
  // is what useGuidedForm's checkValidity() reads, so the rule has to live here.
  const nameRef = React.useRef<HTMLInputElement>(null);
  const adding = value === newValue;
  React.useEffect(() => {
    nameRef.current?.setCustomValidity(newCustomerContactMessage(person.name, person.phone));
  }, [adding, person.name, person.phone]);

  // Picking, changing or adding swaps the box out from under the focus. Put the
  // caret back where the person is (the chosen card, or the search to try
  // again) rather than on <body>, where the next Tab starts over at the top.
  const searchRef = React.useRef<HTMLInputElement>(null);
  const chosenRef = React.useRef<HTMLDivElement>(null);
  const refocus = React.useRef<"search" | "chosen" | null>(null);
  React.useEffect(() => {
    if (autoFocus && prefersFinePointer()) searchRef.current?.focus({ preventScroll: true });
  }, [autoFocus]);
  React.useEffect(() => {
    const target = refocus.current;
    refocus.current = null;
    if (target === "search") searchRef.current?.focus();
    else if (target === "chosen") chosenRef.current?.focus({ preventScroll: true });
  }, [value]);
  const choose = (next: string) => {
    refocus.current = next === "" ? "search" : next === newValue ? null : "chosen";
    onChange(next);
  };
  const startNew = (text: string) => {
    setPerson((current) => ({ ...current, ...contactFromQuery(text) }));
    choose(newValue);
  };

  if (adding) {
    return (
      <div className="flex flex-col gap-3 rounded-md border border-border-strong bg-surface-hover p-3.5">
        <input type="hidden" name="customerId" value={newValue} />
        <div className="flex items-center justify-between gap-2">
          <span className="text-label font-semibold text-foreground">New customer</span>
          <button
            type="button"
            onClick={() => {
              choose("");
              setQuery("");
            }}
            className="text-label font-semibold text-muted-foreground underline underline-offset-2 hover:text-foreground"
          >
            Search instead
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            ref={nameRef}
            name="newCustomerName"
            value={person.name}
            onChange={(event) => setPerson({ ...person, name: event.target.value })}
            placeholder="Full name"
            aria-label="New customer's name"
            autoComplete="off"
            autoFocus
            maxLength={160}
          />
          <Input
            name="newCustomerPhone"
            value={person.phone}
            onChange={(event) => setPerson({ ...person, phone: event.target.value })}
            placeholder="Mobile number"
            aria-label="New customer's mobile number"
            inputMode="tel"
            autoComplete="off"
            maxLength={40}
          />
          <details open={person.email.trim() ? true : undefined} className="sm:col-span-2">
          <summary className="flex min-h-12 cursor-pointer items-center text-sm font-medium">Add email · optional</summary>
          <Input
            name="newCustomerEmail"
            value={person.email}
            onChange={(event) => setPerson({ ...person, email: event.target.value })}
            placeholder="Email (optional)"
            aria-label="New customer's email (optional)"
            type="email"
            inputMode="email"
            autoComplete="off"
            className="sm:col-span-2"
            maxLength={160}
          />
          <p className="mt-2 text-xs text-muted-foreground">Leave blank if unknown or the customer prefers not to share.</p>
          </details>
        </div>
        <label className="flex items-start gap-2.5 text-label text-foreground">
          <input
            type="checkbox"
            name="newCustomerSmsOk"
            checked={person.smsOk && person.phone.trim() !== ""}
            disabled={person.phone.trim() === ""}
            onChange={(event) => setPerson({ ...person, smsOk: event.target.checked })}
            className="mt-0.5 size-4 shrink-0 accent-[var(--accent)]"
          />
          <span>
            Happy to get texts from the shop
            <span className="block text-caption text-muted-foreground">
              {person.phone.trim() === "" ? "Add a mobile number to text them." : "Receipts and updates can go by text."}
            </span>
          </span>
        </label>
        <p className="text-caption text-muted-foreground">
          Saved with this repair or document. Search first to reuse someone already on file.
        </p>
      </div>
    );
  }

  if (selected) {
    return (
      // Focusable from code only: where the caret waits after a pick, so a second
      // Enter does nothing and the next Tab goes on to "Change customer".
      <div ref={chosenRef} tabIndex={-1} className="flex min-h-12 items-center justify-between gap-2 rounded-md border border-border-strong bg-surface px-3.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
        <input type="hidden" name="customerId" value={selected.id} />
        <span className="min-w-0"><span className="block truncate font-medium text-foreground">{selected.label}</span>{selected.mobile || selected.phone || selected.email ? <span className="block truncate text-xs text-muted-foreground">{selected.mobile || selected.phone || selected.email}</span> : null}</span>
        <button
          type="button"
          onClick={() => {
            choose("");
            setQuery("");
          }}
          className="flex size-12 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Change customer"
        >
          <X className="size-4" />
        </button>
      </div>
    );
  }

  const typed = query.trim();
  return (
    <div className="flex flex-col gap-2">
      <input type="hidden" name="customerId" value="" />
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint-foreground" />
        <Input
          ref={searchRef}
          id={id}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
            // Enter here never sends the form: a half-typed name is not a finished
            // repair or invoice. Like check-in, it takes the top match, or starts
            // a new customer from what was typed. The guided form's own Enter
            // ("next step") must not also run: it would check the step before
            // the pick has landed and call the customer missing.
            event.preventDefault();
            event.stopPropagation();
            if (!typed) return;
            if (matches[0]) choose(matches[0].id);
            else if (allowNew) startNew(typed);
          }}
          enterKeyHint="search"
          placeholder="Search by name, mobile, or email…"
          aria-label="Customer"
          aria-invalid={invalid || undefined}
          className="pl-10"
          autoComplete="off"
        />
      </div>
      {typed ? (
        <div className="max-h-56 overflow-y-auto rounded-md border border-border bg-surface">
          {matches.length > 0 ? (
            <ul className="divide-y divide-border">
              {matches.map((customer) => (
                <li key={customer.id}>
                  <button
                    type="button"
                    onClick={() => choose(customer.id)}
                    className="w-full px-3.5 py-2.5 text-left text-[14px] text-foreground transition-colors hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  >
                    <span className="block font-medium">{customer.label}</span>
                    {customer.mobile || customer.phone || customer.email ? <span className="block text-xs text-muted-foreground">{customer.mobile || customer.phone || customer.email}</span> : null}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-3.5 py-3 text-label text-muted-foreground">Nobody on file matches &ldquo;{typed}&rdquo;.</p>
          )}
          {allowNew ? (
            <button
              type="button"
              onClick={() => startNew(typed)}
              className={cn(
                "flex w-full items-center gap-2 border-t border-border px-3.5 py-3 text-left text-[14px] font-semibold text-foreground transition-colors",
                "hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
              )}
            >
              <UserPlus className="size-4 shrink-0" />
              <span className="truncate">New customer using &ldquo;{typed}&rdquo;</span>
            </button>
          ) : null}
        </div>
      ) : allowNew ? <button type="button" onClick={() => choose(newValue)} className="flex min-h-12 items-center gap-2 text-left text-sm font-semibold text-foreground underline underline-offset-2"><UserPlus className="size-4" /> Add a new customer</button> : null}
    </div>
  );
}
