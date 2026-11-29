"use client";

import * as React from "react";
import { ACTIONS } from "@/components/ui/icons";

import { ScanButton } from "@/components/scan/scan-button";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/components/ui/cn";
import { keepScanEnter } from "@/components/ui/search-field";
import { resolveScanAction } from "@/app/(app)/scan/actions";
import { calcTotals, formatBps, formatCents, parseCents } from "@/lib/money";
import type { ProductOption, SubmittedLine } from "./types";
import { ProductImage } from "@/components/inventory/product-image";

/**
 * The shared line-item editor used by every billing document — new invoice,
 * edit invoice, new estimate, edit estimate.
 *
 * It keeps quantity/price as free *text* while the user types (so "12." and a
 * half-typed "1250" behave), and only parses to integers when serialising. The
 * parsed rows are posted as one hidden JSON field (`name`), which keeps the
 * server action free of `lines[3][unitPrice]` form-key archaeology.
 *
 * Totals are computed with the very same `calcTotals` the server uses, so the
 * live footer can never disagree with what gets saved.
 */


/**
 * The product picker's box keeps a long name on one line, cut with an ellipsis,
 * instead of spilling over its border at tablet and phone width. Products are
 * named in words; the stock code is not shown to the customer-facing line.
 */
const PRODUCT_TRIGGER = "min-w-0 [&>span]:min-w-0 [&>span]:truncate [&>span]:text-left";

export const CUSTOM = "__custom__";
/** Radix Select cannot hold "", so "no unit chosen" needs a sentinel. */
const NO_SERIAL = "__none__";

export type Draft = {
  key: string;
  productId: string;
  description: string;
  quantity: string;
  unitPrice: string;
  taxable: boolean;
  serial: string;
};

export type InitialLine = {
  productId?: string | null;
  description?: string;
  quantity?: number;
  unitPriceCents?: number;
  taxable?: boolean;
  serial?: string | null;
};

/** cents -> the plain "219.00" the price input shows. */
function centsToInput(cents: number): string {
  return (Math.round(cents) / 100).toFixed(2);
}

function blankDraft(key: string): Draft {
  return {
    key,
    productId: CUSTOM,
    description: "",
    quantity: "1",
    unitPrice: "0.00",
    taxable: true,
    serial: "",
  };
}

function toDraft(line: InitialLine, key: string): Draft {
  return {
    key,
    productId: line.productId ?? CUSTOM,
    description: line.description ?? "",
    quantity: String(line.quantity ?? 1),
    unitPrice: centsToInput(line.unitPriceCents ?? 0),
    taxable: line.taxable ?? true,
    serial: line.serial ?? "",
  };
}

function draftQty(draft: Draft): number {
  const n = Number.parseInt(draft.quantity, 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function draftUnitCents(draft: Draft): number {
  return parseCents(draft.unitPrice);
}

/** A row the user started but left completely empty is dropped, not rejected. */
function isBlank(draft: Draft): boolean {
  return (
    draft.description.trim() === "" &&
    draftUnitCents(draft) === 0 &&
    draft.productId === CUSTOM &&
    draft.serial.trim() === ""
  );
}

/**
 * The rows as the server reads them (the hidden `lines` JSON): blank rows
 * dropped, text parsed to whole quantities and integer cents, the serial kept
 * only where the document carries one. Exported so the Easy-mode bill builder
 * (components/billing/bill) can be held to exactly this encoding by a test.
 */
export function draftsToPayload(drafts: Draft[], showSerial: boolean): SubmittedLine[] {
  return drafts.filter((d) => !isBlank(d)).map((d) => ({
    productId: d.productId === CUSTOM ? null : d.productId,
    description: d.description.trim(),
    quantity: draftQty(d),
    unitPriceCents: draftUnitCents(d),
    taxable: d.taxable,
    serial: showSerial && d.serial.trim() !== "" ? d.serial.trim() : null,
  }));
}

export function LineItemsEditor({
  products,
  taxRateBps,
  initialLines,
  showSerial = false,
  name = "lines",
  simple = false,
}: {
  products: ProductOption[];
  taxRateBps: number;
  initialLines?: InitialLine[];
  /** Invoices carry a per-unit serial; estimates do not. */
  showSerial?: boolean;
  name?: string;
  /** The counter's guided invoice uses stacked touch-sized item cards. */
  simple?: boolean;
}) {
  const seeded = React.useMemo(
    () =>
      initialLines && initialLines.length > 0
        ? initialLines.map((l, i) => toDraft(l, `seed-${i}`))
        : [blankDraft("seed-0")],
    [initialLines],
  );

  const [drafts, setDrafts] = React.useState<Draft[]>(seeded);
  const nextKey = React.useRef(0);

  const update = React.useCallback((key: string, patch: Partial<Draft>) => {
    setDrafts((rows) =>
      rows.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  }, []);

  const remove = React.useCallback((key: string) => {
    setDrafts((rows) => {
      const next = rows.filter((row) => row.key !== key);
      return next.length > 0 ? next : [blankDraft("empty-0")];
    });
  }, []);

  const addRow = React.useCallback(() => {
    nextKey.current += 1;
    setDrafts((rows) => [...rows, blankDraft(`new-${nextKey.current}`)]);
  }, []);

  /** Picking a product fills the row; picking "Custom" leaves it untouched. */
  const pickProduct = React.useCallback(
    (key: string, productId: string) => {
      if (productId === CUSTOM) {
        update(key, { productId: CUSTOM });
        return;
      }
      const product = products.find((p) => p.id === productId);
      if (!product) return;
      update(key, {
        productId,
        description: product.name,
        unitPrice: centsToInput(product.priceCents),
        taxable: product.taxable,
        // One row per physical unit, so a serialized product starts at one and
        // drops whatever serial the previous product had chosen.
        ...(product.serialized ? { quantity: "1", serial: "" } : { serial: "" }),
      });
    },
    [products, update],
  );

  /**
   * Appends a line for a scanned product.
   *
   * A blank starter row is replaced rather than left sitting above the new
   * line: the row the editor opens with is a placeholder, and stacking under it
   * would leave an empty first line on every scanned document.
   */
  const addScanned = React.useCallback(
    (product: ProductOption, serial?: string | null) => {
      nextKey.current += 1;
      const draft: Draft = {
        key: `scan-${nextKey.current}`,
        productId: product.id,
        description: product.name,
        quantity: "1",
        unitPrice: centsToInput(product.priceCents),
        taxable: product.taxable,
        serial: serial ?? "",
      };
      setDrafts((rows) => [...rows.filter((row) => !isBlank(row)), draft]);
    },
    [],
  );

  /** One scanned code, resolved shop-side and turned into a line. */
  const onScan = React.useCallback(
    async (value: string): Promise<string> => {
      const result = await resolveScanAction(value);

      if (result.kind === "product") {
        const product = products.find((row) => row.id === result.product.id);
        if (!product) return `${result.product.name} is not on this list`;
        addScanned(product);
        return `Added ${product.name}`;
      }

      if (result.kind === "serial") {
        const product = products.find((row) => row.id === result.serial.productId);
        if (!product) return "That unit's product is not on this list";
        // An estimate has no serial column, so the unit is dropped and only the
        // product is quoted — which is what quoting a serialized item means.
        addScanned(product, showSerial ? result.serial.serial : null);
        return showSerial
          ? `Added ${product.name} · ${result.serial.serial}`
          : `Added ${product.name}`;
      }

      return `Nothing matches ${result.value}`;
    },
    [addScanned, products, showSerial],
  );

  const payload: SubmittedLine[] = React.useMemo(
    () => draftsToPayload(drafts, showSerial),
    [drafts, showSerial],
  );

  const totals = React.useMemo(
    () => calcTotals(payload, taxRateBps),
    [payload, taxRateBps],
  );

  /**
   * The serials a row may choose from, or null when the row is not a
   * serialized product (and therefore keeps the free-text box).
   */
  const serialsFor = React.useCallback(
    (draft: Draft): string[] | null => {
      if (draft.productId === CUSTOM) return null;
      const product = products.find((p) => p.id === draft.productId);
      if (!product?.serialized) return null;
      const available = product.serials ?? [];
      const current = draft.serial.trim();
      return current && !available.includes(current)
        ? [current, ...available]
        : available;
    },
    [products],
  );

  const colCount = showSerial ? 7 : 6;

  return (
    <div className="flex flex-col">
      <input type="hidden" name={name} value={JSON.stringify(payload)} />

      {simple ? <div className="flex flex-col gap-4">
        {drafts.map((draft, index) => <div key={draft.key} className="border-b border-border bg-surface px-1 py-4 last:border-b-0">
          <div className="mb-4 flex items-center justify-between gap-3"><h3 className="text-base font-semibold">Item {index + 1}</h3><Button type="button" variant="ghost" className="min-h-12 min-w-12 text-destructive" onClick={() => remove(draft.key)} aria-label={"Remove item " + (index + 1)}><ACTIONS.delete /> Remove</Button></div>
          {draft.productId !== CUSTOM ? (() => {
            const product = products.find((item) => item.id === draft.productId);
            return product ? <div className="mb-4 flex items-center gap-4 rounded-lg border border-border bg-surface p-3"><ProductImage productId={product.id} name={product.name} category={product.category} catalogImage={product.catalogImage} imageUrl={product.imageUrl} sizes="80px" className="size-20 shrink-0 rounded-md border border-border" /><span className="min-w-0 break-words text-base font-semibold">{product.name}</span></div> : null;
          })() : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-2 text-sm font-medium sm:col-span-2">Product or service
              <Select value={draft.productId} onValueChange={(value) => pickProduct(draft.key, value)}><SelectTrigger aria-label="Product" className={PRODUCT_TRIGGER}><SelectValue placeholder="Custom" /></SelectTrigger><SelectContent className="max-h-64 overflow-y-auto"><SelectItem value={CUSTOM}>Custom line</SelectItem>{products.map((product) => <SelectItem key={product.id} value={product.id}>{product.name}</SelectItem>)}</SelectContent></Select>
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium sm:col-span-2">Description<Input value={draft.description} onChange={(event) => update(draft.key, { description: event.target.value })} placeholder="What are you billing for?" aria-label="Description" maxLength={500} /></label>
            <label className="flex flex-col gap-2 text-sm font-medium">Quantity<Input id={"line-quantity-" + draft.key} value={draft.quantity} onChange={(event) => update(draft.key, { quantity: event.target.value })} required type="number" min="1" max="100000" step="1" inputMode="numeric" aria-label="Quantity" className="tabular-nums" /></label>
            <label className="flex flex-col gap-2 text-sm font-medium">Unit price<Input id={"line-price-" + draft.key} value={draft.unitPrice} onChange={(event) => update(draft.key, { unitPrice: event.target.value })} onBlur={(event) => update(draft.key, { unitPrice: centsToInput(parseCents(event.target.value)) })} required type="number" min="-1000000" max="1000000" step="0.01" inputMode="decimal" aria-label="Unit price" className="tabular-nums" /></label>
            {showSerial ? <label className="flex flex-col gap-2 text-sm font-medium sm:col-span-2">Serial number
              {serialsFor(draft) ? <Select value={draft.serial || NO_SERIAL} onValueChange={(value) => update(draft.key, { serial: value === NO_SERIAL ? "" : value })}><SelectTrigger aria-label="Serial number"><SelectValue placeholder="Pick a unit" /></SelectTrigger><SelectContent className="max-h-64 overflow-y-auto"><SelectItem value={NO_SERIAL}>No unit yet</SelectItem>{serialsFor(draft)?.map((serial) => <SelectItem key={serial} value={serial}>{serial}</SelectItem>)}</SelectContent></Select> : <Input value={draft.serial} onChange={(event) => update(draft.key, { serial: event.target.value })} onKeyDown={keepScanEnter} placeholder="Optional" aria-label="Serial number" maxLength={120} />}
            </label> : null}
            <label className="flex min-h-12 items-center gap-3 text-sm sm:col-span-2"><Checkbox checked={draft.taxable} onCheckedChange={(value) => update(draft.key, { taxable: value === true })} aria-label="Taxable" /> Apply tax to this item</label>
          </div>
          <div className="mt-4 flex justify-between border-t border-border pt-4 text-base font-semibold"><span>Item total</span><span className="tabular-nums">{formatCents(draftQty(draft) * draftUnitCents(draft))}</span></div>
        </div>)}
        <div className="flex flex-wrap items-center gap-3"><Button type="button" variant="outline" className="min-h-12 px-5" onClick={addRow}><ACTIONS.add /> Add another item</Button><ScanButton continuous size="lg" showLabel label="Scan" title="Scan to add a line" description="Each code adds a line at the price on file." onScan={(hit) => onScan(hit.value)} /></div>
      </div> : <div className="w-full overflow-x-auto">
        <table className="w-full min-w-[780px] caption-bottom text-sm">
          <thead className="border-b border-border">
            <tr>
              <Head className="w-[190px]">Product</Head>
              <Head>Description</Head>
              <Head className="w-[80px] text-right">Qty</Head>
              <Head className="w-[120px] text-right">Unit price</Head>
              <Head className="w-[70px] text-center">Tax</Head>
              {showSerial ? <Head className="w-[150px]">Serial</Head> : null}
              <Head className="w-[110px] text-right">Amount</Head>
              <th className="w-12" />
            </tr>
          </thead>

          <tbody>
            {drafts.map((draft) => {
              const amount = draftQty(draft) * draftUnitCents(draft);
              return (
                <tr key={draft.key} className="border-b border-border align-top">
                  <Cell>
                    <Select
                      value={draft.productId}
                      onValueChange={(v) => pickProduct(draft.key, v)}
                    >
                      <SelectTrigger aria-label="Product" className={PRODUCT_TRIGGER}>
                        <SelectValue placeholder="Custom" />
                      </SelectTrigger>
                      <SelectContent className="max-h-64 overflow-y-auto">
                        <SelectItem value={CUSTOM}>Custom line</SelectItem>
                        {products.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Cell>

                  <Cell>
                    <Input
                      value={draft.description}
                      onChange={(e) =>
                        update(draft.key, { description: e.target.value })
                      }
                      placeholder="What are you billing for?"
                      aria-label="Description"
                    />
                  </Cell>

                  <Cell>
                    <Input
                      value={draft.quantity}
                      onChange={(e) =>
                        update(draft.key, { quantity: e.target.value })
                      }
                      inputMode="numeric"
                      className="text-right tabular-nums"
                      aria-label="Quantity"
                    />
                  </Cell>

                  <Cell>
                    <Input
                      value={draft.unitPrice}
                      onChange={(e) =>
                        update(draft.key, { unitPrice: e.target.value })
                      }
                      onBlur={(e) =>
                        update(draft.key, {
                          unitPrice: centsToInput(parseCents(e.target.value)),
                        })
                      }
                      inputMode="decimal"
                      className="text-right tabular-nums"
                      aria-label="Unit price"
                    />
                  </Cell>

                  <Cell className="text-center">
                    <div className="flex h-10 items-center justify-center">
                      <Checkbox
                        checked={draft.taxable}
                        onCheckedChange={(v) =>
                          update(draft.key, { taxable: v === true })
                        }
                        aria-label="Taxable"
                      />
                    </div>
                  </Cell>

                  {showSerial ? (
                    <Cell>
                      {/* A serialized product sells specific units, so the
                          serial is a choice from what's in stock rather than
                          free text — the same rule the register enforces. The
                          line's existing serial stays selectable when editing,
                          because that unit is already committed to this
                          invoice and is no longer "in stock". */}
                      {serialsFor(draft) ? (
                        <Select
                          value={draft.serial || NO_SERIAL}
                          onValueChange={(v) =>
                            update(draft.key, { serial: v === NO_SERIAL ? "" : v })
                          }
                        >
                          <SelectTrigger aria-label="Serial number">
                            <SelectValue placeholder="Pick a unit" />
                          </SelectTrigger>
                          <SelectContent className="max-h-64 overflow-y-auto">
                            <SelectItem value={NO_SERIAL}>No unit yet</SelectItem>
                            {serialsFor(draft)?.map((serial) => (
                              <SelectItem key={serial} value={serial}>
                                {serial}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input
                          value={draft.serial}
                          onChange={(e) =>
                            update(draft.key, { serial: e.target.value })
                          }
                          // A scanned serial ends in Enter; it must not save the invoice.
                          onKeyDown={keepScanEnter}
                          placeholder="—"
                          aria-label="Serial number"
                        />
                      )}
                    </Cell>
                  ) : null}

                  <Cell className="text-right">
                    <span className="inline-flex h-10 items-center font-semibold tabular-nums text-foreground">
                      {formatCents(amount)}
                    </span>
                  </Cell>

                  <Cell className="pr-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="text-faint-foreground hover:bg-destructive-soft hover:text-destructive"
                      onClick={() => remove(draft.key)}
                      aria-label="Remove line"
                    >
                      <ACTIONS.delete />
                    </Button>
                  </Cell>
                </tr>
              );
            })}
          </tbody>

          <tfoot>
            <tr>
              <td colSpan={colCount - 1} className="px-3 py-3">
                <div className="flex items-center gap-2">
                  <Button type="button" variant="soft" size="sm" onClick={addRow}>
                    <ACTIONS.add /> Add line
                  </Button>
                  {/* Scanning is just a faster "Add line": it fills the product,
                      the price and — on an invoice — the unit being sold. */}
                  <ScanButton
                    continuous
                    size="sm"
                    showLabel
                    label="Scan"
                    title="Scan to add a line"
                    description="Each code adds a line at the price on file."
                    onScan={(hit) => onScan(hit.value)}
                  />
                </div>
              </td>
              <td colSpan={2} />
            </tr>
          </tfoot>
        </table>
      </div>}

      <div className="mt-2 flex justify-end rounded-md bg-surface-hover px-4 py-4">
        <dl className="flex w-full max-w-[300px] flex-col gap-2.5 text-sm">
          <TotalRow label="Subtotal" value={formatCents(totals.subtotalCents)} />
          <TotalRow
            label={`Tax (${formatBps(taxRateBps)})`}
            value={formatCents(totals.taxCents)}
          />
          <div className="flex items-baseline justify-between gap-3 border-t border-border-strong pt-3">
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Total
            </dt>
            <dd className="text-title font-bold leading-none tabular-nums tracking-tight text-foreground">
              {formatCents(totals.totalCents)}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

function Head({
  className,
  ...props
}: React.ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      className={cn(
        "h-11 whitespace-nowrap px-3 text-left align-middle text-xs font-semibold uppercase tracking-wide text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}

function Cell({
  className,
  ...props
}: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn("px-3 py-2.5 align-middle", className)} {...props} />;
}

function TotalRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-semibold tabular-nums text-foreground">{value}</dd>
    </div>
  );
}
