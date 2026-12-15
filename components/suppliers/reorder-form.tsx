"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { createReorderDraftsAction, type ReorderResult } from "@/app/(app)/inventory/reorder/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ACTIONS, ICONS } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { formatCents } from "@/lib/money";
import { groupReorder, type ReorderItem, type ReorderOption } from "@/lib/suppliers/reorder";

import { SELECT_CLASS, StockPill } from "./supplier-ui";

function ChosenStock({ option }: { option: ReorderOption | null }) {
  if (!option) return null;
  if (option.source === "on-file") {
    return <p className="text-[13px] text-muted-foreground">Usual supplier, no price list match</p>;
  }
  return (
    <span className="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
      <StockPill inStock={option.inStock} stockQty={option.stockQty} />
      {option.supplierSku ? <span className="font-mono">SKU {option.supplierSku}</span> : null}
    </span>
  );
}

/** Short enough not to be cut off in the select; stock is shown under it as a pill. */
function optionWords(option: ReorderOption): string {
  const tail = option.inStock === false ? " (out of stock)" : "";
  return `${option.vendorName} · ${formatCents(option.unitCostCents)}${tail}`;
}

/**
 * Low-stock items with a supplier choice each, and the draft orders those
 * choices make, grouped by supplier, before anything is written. The grouping
 * is the same pure function the server action re-runs (lib/suppliers/reorder.ts).
 */
export function ReorderForm({ items, empty = null }: {
  items: ReorderItem[];
  /**
   * What to show when nothing is low. Rendered here rather than by the page so
   * this component stays mounted after "Create draft orders": the refresh that
   * follows empties `items`, and the page swapping in its empty state used to
   * unmount the form before the links to the new orders could show.
   */
  empty?: React.ReactNode;
}) {
  const router = useRouter();
  const [choices, setChoices] = React.useState(
    () => new Map(items.map((item) => [item.productId, { vendorId: item.chosenVendorId, quantity: item.quantity }])),
  );
  const [busy, setBusy] = React.useState(false);
  const [done, setDone] = React.useState<Extract<ReorderResult, { ok: true }>["orders"] | null>(null);

  const groups = React.useMemo(() => groupReorder(items, choices), [items, choices]);
  const set = (productId: string, patch: Partial<{ vendorId: string | null; quantity: number }>) =>
    setChoices((prev) => {
      const next = new Map(prev);
      next.set(productId, { ...(prev.get(productId) ?? { vendorId: null, quantity: 1 }), ...patch });
      return next;
    });

  async function submit() {
    setBusy(true);
    const result = await createReorderDraftsAction(
      [...choices.entries()].map(([productId, choice]) => ({ productId, ...choice })),
    );
    setBusy(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(`${result.orders.length} draft order${result.orders.length === 1 ? "" : "s"} ready to check.`);
    setDone(result.orders);
    router.refresh();
  }

  if (!done && items.length === 0) return <>{empty}</>;

  if (done) {
    return (
      <Card>
        <CardHeader icon={ICONS.purchaseOrder} title="Draft orders ready to check" description="Nothing is sent until you open an order and send it." />
        <CardContent className="px-0 py-0">
          <ul className="divide-y divide-border">
            {done.map((order) => (
              <li key={order.id}>
                <Link
                  href={`/inventory/purchase-orders/${order.id}`}
                  className="flex min-h-12 items-center justify-between gap-3 px-4 py-3 text-[14px] hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50"
                >
                  <span>
                    <strong className="font-semibold">#{order.number} · {order.vendorName}</strong>
                    <span className="text-muted-foreground"> · {order.lines} item{order.lines === 1 ? "" : "s"}</span>
                  </span>
                  <ACTIONS.next aria-hidden className="size-4 shrink-0" />
                </Link>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
      <Card>
        <CardHeader icon={ICONS.product} title="Running low" description="Pick who to buy each one from. Your usual supplier is picked unless it is out, then the cheapest one that has it." />
        {/* Rows follow the list's own width: the summary panel narrows it on laptops. */}
        <ul className="@container divide-y divide-border">
          {items.map((item) => {
            const choice = choices.get(item.productId);
            return (
              <li key={item.productId} className="grid grid-cols-1 gap-3 px-4 py-3 @lg:grid-cols-[6rem_minmax(0,1fr)] @2xl:grid-cols-[minmax(0,1fr)_6rem_minmax(0,20rem)] @2xl:items-center">
                <div className="min-w-0 @lg:col-span-2 @2xl:col-span-1">
                  <p className="text-[15px] font-semibold leading-snug text-foreground">{item.name}</p>
                  <p className="text-[13px] text-muted-foreground">{item.stockQty} on the shelf</p>
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor={`qty-${item.productId}`} className="text-[13px] font-medium text-muted-foreground @2xl:sr-only">
                    Quantity
                  </label>
                  <Input
                    id={`qty-${item.productId}`}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={10000}
                    value={choice?.quantity ?? item.quantity}
                    onChange={(event) => set(item.productId, { quantity: Number(event.target.value) })}
                    className="h-10 text-[14px] pointer-coarse:h-12"
                    aria-label={`Quantity of ${item.name}`}
                  />
                </div>
                <div className="flex min-w-0 flex-col gap-1">
                  <label htmlFor={`supplier-${item.productId}`} className="text-[13px] font-medium text-muted-foreground @2xl:sr-only">
                    Supplier
                  </label>
                  {item.options.length === 0 ? (
                    <p className="text-[13px] text-muted-foreground">
                      No supplier lists it.{" "}
                      <Link href={`/inventory/find-part?productId=${item.productId}`} className="inline-flex items-center font-medium text-accent-soft-foreground hover:underline pointer-coarse:min-h-11">
                        Find it
                      </Link>
                    </p>
                  ) : (
                    <>
                      <select
                        id={`supplier-${item.productId}`}
                        className={SELECT_CLASS}
                        value={choice?.vendorId ?? ""}
                        onChange={(event) => set(item.productId, { vendorId: event.target.value || null })}
                      >
                        <option value="">Don&apos;t order now</option>
                        {item.options.map((option) => (
                          <option key={option.vendorId} value={option.vendorId}>
                            {optionWords(option)}
                          </option>
                        ))}
                      </select>
                      <ChosenStock option={item.options.find((option) => option.vendorId === choice?.vendorId) ?? null} />
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card className="lg:sticky lg:top-4">
        <CardHeader icon={ICONS.purchaseOrder} title="Draft orders" description="One per supplier, added to any draft already open." />
        <CardContent className="flex flex-col gap-3 px-4 py-3">
          {groups.length === 0 ? (
            <p className="text-[14px] text-muted-foreground">Nothing chosen yet.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {groups.map((group) => (
                <li key={group.vendorId} className="flex items-baseline justify-between gap-3 text-[14px]">
                  <span className="min-w-0 truncate">
                    <strong className="font-semibold">{group.vendorName}</strong>
                    <span className="text-muted-foreground"> · {group.lines.length} item{group.lines.length === 1 ? "" : "s"}</span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">
                    {formatCents(group.lines.reduce((sum, line) => sum + line.quantity * line.unitCostCents, 0))}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Button size="xl" className="w-full" disabled={busy || groups.length === 0} onClick={submit}>
            <ICONS.purchaseOrder />
            {busy ? "Creating…" : groups.length === 1 ? "Create 1 draft order" : `Create ${groups.length} draft orders`}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
