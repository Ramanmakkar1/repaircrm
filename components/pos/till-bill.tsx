"use client";

import * as React from "react";
import { Lock, ShoppingBag, Trash2 } from "lucide-react";

import { cn } from "@/components/ui/cn";
import { ICONS } from "@/components/ui/icons";
import { formatBps, formatCents, type Totals } from "@/lib/money";
import { CustomerPicker } from "./customer-picker";
import { TerminalLine } from "./terminal-cart";
import { ProductImage } from "@/components/inventory/product-image";
import { cartItemCount, cartScrollTarget, repairLineLabel } from "./terminal-logic";
import { isTicketLine, type CartLine, type PosCustomer, type PosProduct } from "./types";

/**
 * The bill: the right-hand side of every till screen.
 *
 * Who is buying, what is on it, the tax, any deposit already paid, and what is
 * left to pay in the largest type on the screen. Its foot is the one thing to
 * do next (Pay; Take $120 cash; Hand over device), handed in as `footer` by the
 * register, so the big button is always in the same place.
 *
 * `edit` is the sale being built: quantities step, lines come off, the
 * customer changes. `locked` is the same bill while it is being paid or once
 * it is paid: it shows exactly what is being charged and nothing moves.
 */
export function TillBill({
  mode,
  title,
  badge,
  lines,
  products = [],
  totals,
  taxRateBps,
  depositCents,
  dueCents,
  totalLabel,
  customers,
  customerId,
  onCustomerChange,
  canCreateCustomer = false,
  shopTaxRateBps,
  onCustomerCreated,
  onQuantityChange,
  onRemove,
  onClear,
  onRemoveTicket,
  disabled = false,
  emptyHint = "Tap a product or scan a barcode.",
  discount = null,
  discountControl = null,
  footer,
  className,
}: {
  mode: "edit" | "locked";
  title: string;
  /** Top-right of the header in locked mode ("Paid in full", "2 lines"). */
  badge?: React.ReactNode;
  lines: CartLine[];
  products?: PosProduct[];
  totals: Totals;
  taxRateBps: number;
  depositCents: number;
  dueCents: number;
  /** "Total" / "To pay" / "Paid". Defaults to "To pay" with a deposit, else "Total". */
  totalLabel?: string;
  customers: PosCustomer[];
  customerId: string | null;
  onCustomerChange?: (id: string | null) => void;
  /** Front desk and owner: allow creating a new customer from the till picker. */
  canCreateCustomer?: boolean;
  shopTaxRateBps?: number;
  onCustomerCreated?: (customer: PosCustomer) => void;
  onQuantityChange?: (key: string, quantity: number) => void;
  onRemove?: (key: string) => void;
  onClear?: () => void;
  onRemoveTicket?: () => void;
  disabled?: boolean;
  emptyHint?: string;
  /** Money off the sale (components/pos/discount.ts). `totals` already has it taken off. */
  discount?: { label: string; cents: number } | null;
  /** The "Add discount" opener, while the sale is being built. */
  discountControl?: React.ReactNode;
  footer: React.ReactNode;
  className?: string;
}) {
  const editing = mode === "edit";
  const customer = customers.find((c) => c.id === customerId) ?? null;
  const ticketLines = lines.filter(isTicketLine);
  const looseLines = lines.filter((line) => !isTicketLine(line));
  const ticketNumber = ticketLines[0]?.ticketNumber ?? null;
  const empty = lines.length === 0;
  const count = cartItemCount(lines);

  // Keep what was just added in view: loose items land at the bottom, a repair
  // is the block at the top.
  const linesRef = React.useRef<HTMLDivElement>(null);
  const before = React.useRef({ ticket: ticketLines.length, loose: looseLines.length });
  React.useEffect(() => {
    const after = { ticket: ticketLines.length, loose: looseLines.length };
    const list = linesRef.current;
    const target = cartScrollTarget(before.current, after);
    if (list && target) list.scrollTop = target === "top" ? 0 : list.scrollHeight;
    before.current = after;
  }, [ticketLines.length, looseLines.length]);

  return (
    <aside
      aria-label={title}
      className={cn("flex min-h-0 flex-col border-border bg-surface md:border-l", className)}
    >
      {/* ------------------------------------------------------------ header */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border px-5">
        <h2 className="flex items-center gap-2 text-[17px] font-bold tracking-tight text-foreground">
          {title}
          {editing && count > 0 ? (
            <span className="rf-num rounded-md bg-accent-soft px-1.5 py-0.5 text-[12px] font-bold text-accent-soft-foreground">{count}</span>
          ) : null}
        </h2>
        {editing ? (
          !empty && onClear ? (
            <button
              type="button"
              onClick={onClear}
              disabled={disabled}
              className="-mr-2 flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-[14px] font-semibold text-destructive/90 transition-colors hover:bg-destructive-soft hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-50"
            >
              <Trash2 className="size-4" aria-hidden />
              Clear
            </button>
          ) : null
        ) : (
          badge ?? null
        )}
      </div>

      {/* ---------------------------------------------------------- customer */}
      <div className="shrink-0 px-5 pt-3">
        {editing && onCustomerChange ? (
          <CustomerPicker
            compact
            customers={customers}
            customerId={customerId}
            onCustomerChange={onCustomerChange}
            disabled={ticketNumber !== null}
            ticketNumber={ticketNumber}
            depositCents={depositCents}
            canCreateCustomer={canCreateCustomer}
            shopTaxRateBps={shopTaxRateBps ?? taxRateBps}
            onCustomerCreated={onCustomerCreated}
          />
        ) : (
          <div className="flex min-h-12 items-center gap-3 rounded-xl border border-border bg-surface-hover/50 px-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-hover">
              <ICONS.customer className="size-4 text-foreground" aria-hidden />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-body font-bold leading-tight text-foreground">{customer?.label ?? "Walk-in"}</span>
              {customer?.phone ? <span className="truncate text-caption text-muted-foreground">{customer.phone}</span> : null}
            </span>
          </div>
        )}
      </div>

      {/* ------------------------------------------------------------- lines */}
      <div ref={linesRef} className="max-h-[40vh] min-h-[5rem] flex-1 overflow-y-auto px-1 md:max-h-none md:min-h-0">
        {empty ? (
          <div className="flex min-h-full flex-col items-center justify-center gap-1.5 px-6 py-8 text-center">
            <ShoppingBag className="size-9 text-faint-foreground" strokeWidth={1.5} aria-hidden />
            <p className="text-[16px] font-bold text-foreground">Nothing on the bill yet</p>
            <p className="text-[14px] leading-snug text-muted-foreground">{emptyHint}</p>
          </div>
        ) : (
          <>
            {ticketLines.length > 0 ? (
              <section aria-label={`Repair #${ticketNumber}`} className="mx-4 mt-3 overflow-hidden rounded-xl border border-border">
                <div className="flex items-center justify-between gap-3 bg-accent-soft/60 pl-3 pr-1.5">
                  <span className="flex items-center gap-1.5 py-2 text-[14px] font-extrabold text-accent-soft-foreground">
                    <ICONS.ticket className="size-4" aria-hidden />
                    Repair #{ticketNumber}
                    <span className="flex items-center gap-1 text-caption font-semibold opacity-80">
                      <Lock className="size-3" aria-hidden />
                      from the repair
                    </span>
                  </span>
                  {editing && onRemoveTicket ? (
                    <button
                      type="button"
                      onClick={onRemoveTicket}
                      disabled={disabled}
                      className="min-h-11 rounded-md px-3 text-label font-bold text-muted-foreground transition-colors hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-50"
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
                <ul className="divide-y divide-border">
                  {ticketLines.map((line) => (
                    <li key={line.key} className="flex items-start justify-between gap-3 px-3 py-2.5">
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="text-[14.5px] font-bold leading-snug text-foreground [overflow-wrap:anywhere]">{repairLineLabel(line)}</span>
                        {line.quantity !== 1 ? (
                          <span className="text-label tabular-nums text-muted-foreground">
                            {line.quantity} × {formatCents(line.unitPriceCents)}
                          </span>
                        ) : null}
                      </span>
                      <span className="shrink-0 text-body font-extrabold tabular-nums text-foreground">
                        {formatCents(line.quantity * line.unitPriceCents)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <ul className="divide-y divide-border">
              {looseLines.map((line) =>
                editing && onQuantityChange && onRemove ? (
                  <TerminalLine
                    key={line.key}
                    line={line}
                    product={products.find((product) => product.id === line.productId)}
                    disabled={disabled}
                    onQuantityChange={onQuantityChange}
                    onRemove={onRemove}
                  />
                ) : (
                  <li key={line.key} className="flex items-start justify-between gap-3 px-4 py-3">
                    <ReadOnlyLinePhoto product={products.find((product) => product.id === line.productId)} />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="text-[14.5px] font-bold leading-snug text-foreground [overflow-wrap:anywhere]">{line.name}</span>
                      <span className="text-label tabular-nums text-muted-foreground">
                        {line.serial ? `${line.serial} · ` : ""}
                        {line.quantity} × {formatCents(line.unitPriceCents)}
                      </span>
                    </span>
                    <span className="shrink-0 text-body font-extrabold tabular-nums text-foreground">
                      {formatCents(line.quantity * line.unitPriceCents)}
                    </span>
                  </li>
                ),
              )}
            </ul>
          </>
        )}
      </div>

      {/* ------------------------------------------------------------ totals */}
      <div className="flex shrink-0 flex-col gap-1.5 border-t border-border px-5 pb-3 pt-3.5">
        {/* The subtotal before the discount: the discount is its own line below it. */}
        <Row label="Subtotal" value={formatCents(totals.subtotalCents + (discount?.cents ?? 0))} />
        {discount && discount.cents > 0 ? <Row label={`Discount (${discount.label})`} value={`−${formatCents(discount.cents)}`} good /> : null}
        {discountControl && !empty ? <div className="-my-1 flex">{discountControl}</div> : null}
        <Row label={`Tax (${formatBps(taxRateBps)})`} value={formatCents(totals.taxCents)} />
        {depositCents > 0 ? <Row label="Deposit paid" value={`−${formatCents(depositCents)}`} good /> : null}
        <div className="mt-1.5 flex items-center justify-between gap-4 rounded-xl bg-surface-hover px-3.5 py-2.5">
          <span className="text-[16px] font-bold text-foreground">{totalLabel ?? (depositCents > 0 ? "To pay" : "Total")}</span>
          <span className="text-[28px] font-bold leading-9 tabular-nums tracking-tight text-foreground" data-testid="bill-due">
            {formatCents(dueCents)}
          </span>
        </div>
      </div>

      {/* -------------------------------------------------------------- foot */}
      <div className="flex shrink-0 flex-col gap-2 px-5 pb-4">{footer}</div>
    </aside>
  );
}

function Row({ label, value, good = false }: { label: string; value: string; good?: boolean }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4 text-[14px]", good ? "font-semibold text-status-ready-fg" : "font-medium text-muted-foreground")}>
      <span>{label}</span>
      <span className={cn("tabular-nums", good ? "" : "font-semibold text-foreground")}>{value}</span>
    </div>
  );
}

/** A product's photo beside its line once the bill is locked for payment (the same picture as on its tile). */
function ReadOnlyLinePhoto({ product }: { product?: PosProduct }) {
  if (!product) return null;
  return (
    <ProductImage
      productId={product.id}
      name={product.name}
      category={product.category}
      catalogImage={product.catalogImage}
      imageUrl={product.imageUrl}
      className="size-12 shrink-0 rounded-md"
      sizes="48px"
    />
  );
}
