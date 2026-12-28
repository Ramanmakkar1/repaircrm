"use client";

import * as React from "react";
import { Search, UserPlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InitialsVisual } from "@/components/ui/record-card";
import { Field, IssueLines, MoreToggle, NextButton } from "@/components/tickets/intake/tiles";
import { contactFromQuery, type SearchCustomer } from "@/lib/customers/search-options";
import { NEW, customerOf, matchCustomers, recentCustomers, withCustomer, type BillContext, type BillState, type Issue } from "./flow";

const SHOWN = 8;
/** Customers shown to tap before anything is typed. */
const RECENT = 6;

function phoneOf(customer: SearchCustomer) {
  return customer.mobile || customer.phone || customer.email || "";
}

/** A person as one tap row: initials, name, number. */
function CustomerRow({ customer, onPick }: { customer: SearchCustomer; onPick: () => void }) {
  const phone = phoneOf(customer);
  return (
    <button
      type="button"
      onClick={onPick}
      className="flex min-h-15 w-full min-w-0 items-center gap-3.5 px-4 py-2.5 text-left transition-colors duration-150 hover:bg-surface-hover motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      <InitialsVisual name={customer.label} className="size-9 text-[13px]" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-[14px] font-semibold leading-tight">{customer.label}</span>
        {phone ? <span className="truncate text-[13px] leading-tight text-muted-foreground">{phone}</span> : null}
      </span>
    </button>
  );
}

/**
 * Step 1: who is this for. The check-in's pattern: one big search box (name or
 * phone), the matches as large rows, a few recent people to tap, and a "New
 * customer" box that asks for just a name or a number.
 */
export function CustomerStep({
  state,
  ctx,
  setState,
  onChosen,
  onNext,
  issues,
  allowNew = true,
}: {
  state: BillState;
  ctx: BillContext;
  setState: (change: (state: BillState) => BillState) => void;
  /** A customer was tapped: on to the items. */
  onChosen: () => void;
  onNext: () => void;
  issues: Issue[];
  /**
   * Off when changing a saved document: its save moves it to someone already
   * on file, and a brand-new person is made only with a new document.
   */
  allowNew?: boolean;
}) {
  const [query, setQuery] = React.useState("");
  const [more, setMore] = React.useState(false);
  const selected = customerOf(state, ctx);
  const adding = state.customerId === NEW;
  const typed = query.trim();

  const matches = React.useMemo(() => matchCustomers(ctx.customers, typed), [ctx.customers, typed]);
  const recent = React.useMemo(() => recentCustomers(ctx.customers, ctx.recentCustomerIds, RECENT), [ctx.customers, ctx.recentCustomerIds]);

  const pick = (id: string) => {
    setState((current) => withCustomer(current, id, ctx));
    setQuery("");
    onChosen();
  };
  const startNew = (fromQuery: string) => {
    const contact = fromQuery ? contactFromQuery(fromQuery) : { name: "", phone: "", email: "" };
    setState((current) => ({
      ...withCustomer(current, NEW, ctx),
      newCustomer: { ...current.newCustomer, ...contact },
    }));
    setMore(Boolean(contact.email));
  };
  const person = state.newCustomer;
  const setPerson = (patch: Partial<BillState["newCustomer"]>) =>
    setState((current) => ({ ...current, newCustomer: { ...current.newCustomer, ...patch } }));

  const messages = issues.filter((issue) => issue.step === 0).map((issue) => issue.message);

  if (selected) {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3 rounded-xl border border-accent bg-surface px-4 py-3 ring-1 ring-accent">
          <InitialsVisual name={selected.label} className="size-10" />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="truncate text-[15px] font-semibold leading-tight">{selected.label}</span>
            {phoneOf(selected) ? <span className="truncate text-[13px] leading-tight text-muted-foreground">{phoneOf(selected)}</span> : null}
          </div>
          <Button type="button" variant="outline" onClick={() => setState((current) => withCustomer(current, "", ctx))}>
            Change
          </Button>
        </div>
        <NextButton onClick={onNext}>Next: Items</NextButton>
      </div>
    );
  }

  if (adding) {
    return (
      <div className="flex flex-col gap-4">
        <IssueLines messages={messages} />
        <div className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-[15px] font-semibold">New customer</h3>
            <Button type="button" variant="ghost" className="px-3" onClick={() => setState((current) => withCustomer(current, "", ctx))}>
              Search instead
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" htmlFor="bill-new-name">
              <Input
                id="bill-new-name"
                data-enter="next"
                value={person.name}
                onChange={(event) => setPerson({ name: event.target.value })}
                placeholder="Full name"
                autoComplete="off"
                autoFocus
                maxLength={160}
                className="h-10 rounded-lg text-[14px]"
              />
            </Field>
            <Field label="Mobile number" htmlFor="bill-new-phone">
              <Input
                id="bill-new-phone"
                data-enter="next"
                value={person.phone}
                onChange={(event) => setPerson({ phone: event.target.value })}
                placeholder="Mobile number"
                inputMode="tel"
                autoComplete="off"
                maxLength={40}
                className="h-10 rounded-lg text-[14px]"
              />
            </Field>
          </div>
          <p className="text-label text-muted-foreground">A name or a phone number is enough. Someone already on file is reused, not added twice.</p>
          <MoreToggle open={more} onToggle={() => setMore((open) => !open)}>Email and text messages</MoreToggle>
          {more ? (
            <div className="flex flex-col gap-3">
              <Field label="Email (optional)" htmlFor="bill-new-email" hint="Leave blank if unknown or the customer prefers not to share.">
                <Input
                  id="bill-new-email"
                  type="email"
                  inputMode="email"
                  value={person.email}
                  onChange={(event) => setPerson({ email: event.target.value })}
                  placeholder="name@example.com"
                  autoComplete="off"
                  maxLength={160}
                  className="h-10 rounded-lg text-[14px]"
                />
              </Field>
              <label className="flex min-h-10 items-start gap-3 text-[14px]">
                <input
                  type="checkbox"
                  checked={person.smsOk && person.phone.trim() !== ""}
                  disabled={person.phone.trim() === ""}
                  onChange={(event) => setPerson({ smsOk: event.target.checked })}
                  className="mt-0.5 size-[18px] shrink-0 accent-[var(--accent)]"
                />
                <span>
                  Happy to get texts from the shop
                  <span className="block text-[13px] text-muted-foreground">
                    {person.phone.trim() === "" ? "Add a mobile number to text them." : "Receipts and updates can go by text."}
                  </span>
                </span>
              </label>
            </div>
          ) : null}
        </div>
        <NextButton onClick={onNext}>Next: Items</NextButton>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <IssueLines messages={messages} />
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-faint-foreground" />
        <Input
          id="bill-search"
          aria-label="Search customers by name or phone"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            // Enter takes the top match; with no match it starts a new customer from what was typed.
            if (event.key !== "Enter" || event.nativeEvent.isComposing || !typed) return;
            event.preventDefault();
            if (matches[0]) pick(matches[0].id);
            else if (allowNew) startNew(typed);
          }}
          placeholder="Name or phone number"
          autoComplete="off"
          autoFocus
          className="h-11 rounded-lg pl-10 text-[15px]"
        />
      </div>

      {typed ? (
        <div className="flex flex-col gap-2" aria-live="polite">
          {matches.length > 0 ? (
          <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
          {matches.slice(0, SHOWN).map((customer) => (
            <CustomerRow key={customer.id} customer={customer} onPick={() => pick(customer.id)} />
          ))}
          </div>
          ) : null}
          {matches.length === 0 ? (
            <p className="px-1 text-[14px] text-muted-foreground">Nobody on file matches &ldquo;{typed}&rdquo;.</p>
          ) : null}
          {matches.length > SHOWN ? (
            <p className="px-1 text-[13px] text-muted-foreground">{matches.length - SHOWN} more match. Keep typing to narrow it down.</p>
          ) : null}
        </div>
      ) : ctx.customers.length === 0 ? (
        <p className="px-1 text-[14px] text-muted-foreground">Start typing a name or a phone number.</p>
      ) : null}

      {allowNew ? (
      <button
        type="button"
        onClick={() => startNew(typed)}
        className="flex min-h-15 w-full min-w-0 items-center gap-3.5 rounded-xl border border-border bg-surface px-4 py-2.5 text-left transition-colors duration-150 hover:bg-surface-hover motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <UserPlus className="size-[18px]" />
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-[14px] font-semibold leading-tight">{typed && matches.length === 0 ? <>New customer: {typed}</> : "New customer"}</span>
          <span className="text-[13px] leading-tight text-muted-foreground">Just a name or a phone number</span>
        </span>
      </button>
      ) : null}

      {!typed && recent.length > 0 ? (
        <div className="flex flex-col gap-2">
          <h3 className="text-[13px] font-medium text-muted-foreground">{ctx.recentCustomerIds.length > 0 ? "Recent customers" : "Or tap a customer"}</h3>
          <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
            {recent.map((customer) => (
              <CustomerRow key={customer.id} customer={customer} onPick={() => pick(customer.id)} />
            ))}
          </div>
          {ctx.customers.length > RECENT ? (
            <p className="px-1 text-[13px] text-muted-foreground">Start typing to find anyone else.</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
