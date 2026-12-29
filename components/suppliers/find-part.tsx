"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";

import {
  addPartToEstimateAction,
  addPartToPoAction,
  addPartToStockAction,
  addPartToTicketAction,
  searchPartsAction,
  type FindPartResult,
} from "@/app/(app)/inventory/find-part/actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ACTIONS, ICONS } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { formatCents } from "@/lib/money";
import type { PartSearch, PartSearchResult, SupplierCoverage } from "@/lib/suppliers/service";

import { FIELD_CLASS, Field, StockPill, agoWords, centsFromInput } from "./supplier-ui";

/** Where the search was opened from: the main "add" button follows it. */
export type FindPartContext = {
  ticket: { id: string; number: number } | null;
  estimate: { id: string; number: number } | null;
  product: { id: string; name: string } | null;
};

type Mode = "ticket" | "estimate" | "stock" | "link" | "po";

export function FindPart({
  context,
  initialQuery,
  isOwner,
  canMoney,
  connected,
  coverage = [],
}: {
  context: FindPartContext;
  initialQuery: string;
  isOwner: boolean;
  canMoney: boolean;
  connected: number;
  /** Connected suppliers this search cannot reach live, one line each (lib/suppliers/service.ts). */
  coverage?: SupplierCoverage[];
}) {
  const [query, setQuery] = React.useState(initialQuery);
  const [search, setSearch] = React.useState<(PartSearch & { showCost: boolean }) | null>(null);
  const [pending, startTransition] = React.useTransition();
  const [dialog, setDialog] = React.useState<{ mode: Mode; result: PartSearchResult } | null>(null);
  const [now, setNow] = React.useState(0);

  const run = React.useCallback((text: string) => {
    startTransition(async () => {
      const next = await searchPartsAction(text);
      setNow(Date.now());
      setSearch(next);
    });
  }, []);

  // A search opened with a query (from a repair line or a product) runs at once.
  React.useEffect(() => {
    if (initialQuery.trim()) run(initialQuery);
  }, [initialQuery, run]);

  return (
    <div className="flex flex-col gap-5">
      <form
        role="search"
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          run(query);
        }}
      >
        <label htmlFor="part-query" className="sr-only">
          Part name, model or SKU
        </label>
        <Input
          id="part-query"
          type="search"
          autoFocus={!initialQuery}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="iPhone 13 screen, or a part number"
          className="h-11 flex-1 text-[15px] pointer-coarse:h-12"
        />
        <Button type="submit" size="xl" disabled={pending || query.trim().length < 2} className="sm:w-auto">
          <ACTIONS.search />
          {pending ? "Searching…" : "Search suppliers"}
        </Button>
      </form>

      {connected === 0 ? (
        <Card>
          <EmptyState
            icon={ICONS.vendor}
            title="No suppliers connected yet"
            hint="Connect MobileSentrix, Injured Gadgets or any supplier's price list to search their parts here."
            actionLabel={isOwner ? "Connect a supplier" : undefined}
            actionHref={isOwner ? "/settings/integrations/suppliers" : undefined}
          />
        </Card>
      ) : null}

      {coverage.length ? (
        <ul aria-label="Suppliers not searched live" className="flex flex-col gap-1.5 rounded-lg bg-surface-hover px-4 py-3">
          {coverage.map((line) => (
            <li key={line.vendorName} className="flex flex-wrap items-baseline gap-x-2 text-[14px] leading-relaxed text-muted-foreground">
              <span>
                <span className="font-semibold text-foreground">{line.vendorName}</span>: {line.message}
              </span>
              {isOwner ? (
                <Link href="/settings/integrations/suppliers" className="inline-flex items-center font-semibold text-accent-soft-foreground hover:underline pointer-coarse:min-h-11">
                  Set up
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {search?.problems.length ? (
        <ul role="status" className="flex flex-col gap-1">
          {search.problems.map((problem) => (
            <li key={problem.vendorName} className="text-[14px] font-medium text-destructive">
              {problem.vendorName}: {problem.message}
            </li>
          ))}
        </ul>
      ) : null}

      {search && connected > 0 ? (
        search.results.length === 0 ? (
          <Card>
            <EmptyState
              icon={ICONS.part}
              title="No parts found"
              hint="Try fewer words, the device model, or the supplier's part number."
            />
          </Card>
        ) : (
          <section aria-label="Parts found" className="flex flex-col gap-3">
            <p className="text-[14px] text-muted-foreground" aria-live="polite">
              {search.results.length} part{search.results.length === 1 ? "" : "s"} from {new Set(search.results.map((r) => r.vendorId)).size} supplier
              {new Set(search.results.map((r) => r.vendorId)).size === 1 ? "" : "s"}
            </p>
            <ul className="flex flex-col gap-3">
              {search.results.map((result) => (
                <li key={result.partId}>
                  <ResultCard
                    result={result}
                    showCost={search.showCost}
                    context={context}
                    isOwner={isOwner}
                    canMoney={canMoney}
                    nowMs={now}
                    onAction={(mode) => setDialog({ mode, result })}
                  />
                </li>
              ))}
            </ul>
          </section>
        )
      ) : null}

      {dialog ? (
        <AddDialog
          key={`${dialog.mode}-${dialog.result.partId}`}
          mode={dialog.mode}
          result={dialog.result}
          context={context}
          canMoney={canMoney}
          showCost={search?.showCost ?? false}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </div>
  );
}

function ResultCard({
  result,
  showCost,
  context,
  isOwner,
  canMoney,
  nowMs,
  onAction,
}: {
  result: PartSearchResult;
  showCost: boolean;
  context: FindPartContext;
  isOwner: boolean;
  canMoney: boolean;
  nowMs: number;
  onAction: (mode: Mode) => void;
}) {
  const { offer } = result;
  // The one black button follows where the search was opened from.
  const primary: { mode: Mode; label: string } | null = context.ticket
    ? { mode: "ticket", label: `Add to repair #${context.ticket.number}` }
    : context.estimate && canMoney
      ? { mode: "estimate", label: `Add to quote #${context.estimate.number}` }
      : context.product && isOwner
        ? { mode: "link", label: `Use for ${context.product.name}` }
        : isOwner
          ? { mode: "po", label: "Add to order" }
          : null;

  return (
    <Card className="flex flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:justify-between md:gap-6">
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="text-[15px] font-semibold leading-snug text-foreground">
          {offer.url ? (
            <a href={offer.url} target="_blank" rel="noopener noreferrer" className="hover:underline pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center">
              {offer.name}
            </a>
          ) : (
            offer.name
          )}
        </p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
          <span className="font-semibold text-foreground">{result.vendorName}</span>
          <span className="font-mono">SKU {offer.supplierSku}</span>
          {offer.brand ? <span>{offer.brand}</span> : null}
          <span>{result.live ? "live price" : `price list, ${agoWords(result.seenAt, nowMs || Date.parse(result.seenAt))}`}</span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <StockPill inStock={offer.inStock} stockQty={offer.stockQty} />
          {result.product ? (
            <Link href={`/inventory/${result.product.id}`} className="inline-flex items-center text-[13px] font-medium text-accent-soft-foreground hover:underline pointer-coarse:min-h-11">
              You have {result.product.stockQty} on the shelf
            </Link>
          ) : null}
        </div>
      </div>
      <div className="flex shrink-0 flex-col gap-2 md:items-end">
        {showCost ? (
          <p className="text-[18px] font-bold tabular-nums text-foreground">
            {offer.priceCents === null ? "Price not listed" : formatCents(offer.priceCents)}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2 md:justify-end">
          {primary ? (
            // Outline: the search button is this screen's one primary (DESIGN.md).
            <Button variant="outline" className="font-semibold" onClick={() => onAction(primary.mode)}>
              <ACTIONS.add />
              {primary.label}
            </Button>
          ) : null}
          {isOwner && primary?.mode !== "po" ? (
            <Button variant="outline" onClick={() => onAction("po")}>
              <ICONS.purchaseOrder />
              Add to order
            </Button>
          ) : null}
          {isOwner && !result.product && primary?.mode !== "link" ? (
            <Button variant="outline" onClick={() => onAction("stock")}>
              <ICONS.product />
              Add to stock
            </Button>
          ) : null}
          {!context.ticket && !primary ? (
            <p className="text-[13px] text-muted-foreground">Open this from a repair to add it there.</p>
          ) : null}
        </div>
      </div>
    </Card>
  );
}

const TITLES: Record<Mode, string> = {
  ticket: "Add to the repair",
  estimate: "Add to the quote",
  stock: "Add to stock",
  link: "Use this supplier part",
  po: "Add to a purchase order",
};

function AddDialog({
  mode,
  result,
  context,
  canMoney,
  showCost,
  onClose,
}: {
  mode: Mode;
  result: PartSearchResult;
  context: FindPartContext;
  canMoney: boolean;
  showCost: boolean;
  onClose: () => void;
}) {
  const cost = result.offer.priceCents;
  const [quantity, setQuantity] = React.useState("1");
  const [price, setPrice] = React.useState("");
  const [charge, setCharge] = React.useState(mode === "ticket" && canMoney);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState<Extract<FindPartResult, { ok: true }> | null>(null);

  const needsQty = mode === "ticket" || mode === "estimate" || mode === "po";
  const needsPrice = mode === "estimate" || mode === "stock" || (mode === "ticket" && charge);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const qty = Number(quantity);
    const cents = centsFromInput(price);
    let outcome: FindPartResult;
    if (mode === "ticket") {
      outcome = await addPartToTicketAction({
        partId: result.partId,
        ticketId: context.ticket?.id,
        quantity: qty,
        ...(charge && cents !== undefined ? { chargeCents: cents } : {}),
      });
    } else if (mode === "estimate") {
      outcome = await addPartToEstimateAction({ partId: result.partId, estimateId: context.estimate?.id, quantity: qty, unitPriceCents: cents ?? 0 });
    } else if (mode === "po") {
      outcome = await addPartToPoAction({ partId: result.partId, quantity: qty });
    } else {
      outcome = await addPartToStockAction({
        partId: result.partId,
        productId: mode === "link" ? context.product?.id : "",
        ...(cents !== undefined ? { sellPriceCents: cents } : {}),
      });
    }
    setBusy(false);
    if (!outcome.ok) {
      setError(outcome.error);
      return;
    }
    toast.success(outcome.message);
    setDone(outcome);
  }

  return (
    <Dialog open onOpenChange={(next) => (next ? null : onClose())}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg">{done ? "Done" : TITLES[mode]}</DialogTitle>
          <DialogDescription className="text-body">
            {result.offer.name} from {result.vendorName}
            {showCost && cost !== null ? `, ${formatCents(cost)} each` : ""}.
          </DialogDescription>
        </DialogHeader>

        {done ? (
          <>
            <p className="text-body text-foreground">{done.message}</p>
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
              <Button variant="ghost" onClick={onClose}>
                Keep searching
              </Button>
              {done.href ? (
                <Button asChild>
                  <Link href={done.href}>
                    Open it
                    <ACTIONS.next />
                  </Link>
                </Button>
              ) : null}
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-4">
            {error ? (
              <p role="alert" className="text-label font-medium text-destructive">
                {error}
              </p>
            ) : null}
            {mode === "stock" ? (
              <p className="text-[14px] text-muted-foreground">
                It is added with 0 on the shelf, this supplier and its part number, so reordering knows where to buy it.
              </p>
            ) : null}
            {mode === "link" ? (
              <p className="text-[14px] text-muted-foreground">
                {context.product?.name} will be bought from {result.vendorName} as part {result.offer.supplierSku}
                {cost !== null ? `, at ${formatCents(cost)}` : ""}.
              </p>
            ) : null}
            {needsQty ? (
              <Field label="Quantity" htmlFor="add-qty">
                <Input id="add-qty" type="number" inputMode="numeric" min={1} max={10000} required value={quantity} onChange={(e) => setQuantity(e.target.value)} className={FIELD_CLASS} />
              </Field>
            ) : null}
            {mode === "ticket" && canMoney ? (
              <label className="flex min-h-11 items-center gap-3 text-[14px] font-medium">
                <input type="checkbox" className="size-5 accent-[var(--accent)]" checked={charge} onChange={(e) => setCharge(e.target.checked)} />
                Also charge the customer for it
              </label>
            ) : null}
            {needsPrice ? (
              <Field
                label={mode === "stock" ? "Your selling price" : "Price to the customer (each)"}
                htmlFor="add-price"
                hint={showCost && cost !== null ? `You pay ${formatCents(cost)}.` : undefined}
              >
                <Input id="add-price" inputMode="decimal" required={mode !== "stock"} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0.00" className={FIELD_CLASS} />
              </Field>
            ) : null}
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Adding…" : TITLES[mode]}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
