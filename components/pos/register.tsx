"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle } from "lucide-react";

import { ACTIONS, ICONS } from "@/components/ui/icons";
import { PhoneScanDialog } from "@/components/scan/phone-scan-dialog";
import { ScanButton } from "@/components/scan/scan-button";
import { useHardwareScanner } from "@/components/scan/use-hardware-scanner";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { PageHeader } from "@/components/ui/page-header";
import { calcTotals } from "@/lib/money";
import { resolveCardFlow, type CardMachineSetting } from "@/lib/payments/card-machine";
import { normalizeScan, scanCodeVariants } from "@/lib/scan/codes";
import { resolveScanAction } from "@/app/(app)/scan/actions";
import {
  checkoutAction,
  posSquareTerminalCheckoutAction,
  posTerminalIntentAction,
} from "@/app/(app)/pos/actions";
import { toastWithUndo } from "@/components/ui/undo-toast";
import { CartPanel } from "./cart-panel";
import { PayBar } from "./pay-bar";
import { ProductGrid } from "./product-grid";
import { SaleComplete, type CompletedSale } from "./sale-complete";
import { SerialPickerDialog } from "./serial-picker-dialog";
import { TerminalCart } from "./terminal-cart";
import { PosToolbar } from "./terminal-toolbar";
import { useTerminalHeight } from "./use-terminal-height";
import {
  TenderDialog,
  type TenderSquareTerminal,
  type TenderTerminal,
} from "./tender-dialog";
import {
  isSerialLine,
  isTicketLine,
  tracksStock,
  type CartLine,
  type CheckoutInput,
  type PosCustomer,
  type PosProduct,
  type PosTicket,
  type TenderMethod,
} from "./types";

/**
 * The register.
 *
 * ---------------------------------------------------------------------------
 * WHY THE CART LIVES HERE
 * ---------------------------------------------------------------------------
 * A walk-in sale is a burst of small edits — scan, scan, bump a quantity, undo
 * one — and every one of them has to land instantly. So the cart is plain React
 * state in this one component, and the server is touched exactly once per sale,
 * at checkout. There is no draft persistence in this wave: an abandoned cart
 * dies with the tab, which is what a counter expects anyway.
 *
 * The prices held here are for DISPLAY ONLY. Checkout sends product ids and
 * quantities, and the server re-reads the authoritative price for every
 * catalogue line, so a stale tile or a tampered client cannot set a price.
 */
export function Register({
  products,
  customers,
  tickets,
  taxRateBps,
  cardReader,
  drawer,
  simple = true,
}: {
  products: PosProduct[];
  customers: PosCustomer[];
  /** Open tickets with un-invoiced work — the "Add from ticket" list. */
  tickets: PosTicket[];
  taxRateBps: number;
  /**
   * Whether this shop can take a card at a reader, and whether the platform is
   * on test keys (which is what makes Stripe offer a simulated reader). Both
   * are decided on the server; no key material crosses over.
   */
  cardReader: {
    enabled: boolean;
    testMode: boolean;
    squareDevices: { id: string; name: string; status: string }[];
    /** The owner's choice in Settings → Payments: send to a machine, or key it in. */
    machine: CardMachineSetting;
  };
  /**
   * The cash-drawer strip, rendered by the page so this component stays
   * ignorant of the till: the register rings sales, the drawer holds money.
   */
  drawer?: React.ReactNode;
  /**
   * Easy mode (the default) is the one-screen register: a slim toolbar, the
   * products on the left and the cart, with Pay always in view, on the right.
   * Full mode keeps the page the way it was.
   */
  simple?: boolean;
}) {
  const [lines, setLines] = React.useState<CartLine[]>([]);
  const [customerId, setCustomerId] = React.useState<string | null>(null);
  const [ticketId, setTicketId] = React.useState<string | null>(null);
  const [tender, setTender] = React.useState<TenderMethod | null>(null);
  const [sale, setSale] = React.useState<CompletedSale | null>(null);
  /** The serialized product waiting on a "which unit?" answer. */
  const [pickingSerial, setPickingSerial] = React.useState<PosProduct | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  /** The "use my phone as a scanner" pairing dialog. */
  const [phonePairing, setPhonePairing] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  const scanRef = React.useRef<HTMLInputElement | null>(null);
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  useTerminalHeight(rootRef, simple && !sale);
  const keySeq = React.useRef(0);
  const nextKey = () => `line-${keySeq.current++}`;

  const customer = customers.find((c) => c.id === customerId) ?? null;

  // A walk-in is taxed at the shop default; an attached customer at their own
  // rate, which is 0% when they are exempt. The server resolves it again at
  // checkout — this keeps the cart honest while the cashier is looking at it.
  const effectiveTaxRateBps = customer ? customer.taxRateBps : taxRateBps;
  const totals = calcTotals(lines, effectiveTaxRateBps);

  // Money already on account against the repair being billed. It comes off the
  // total before the drawer opens, so the customer is only asked for the rest.
  const attachedTicket = tickets.find((t) => t.id === ticketId) ?? null;
  const depositCents = Math.min(
    attachedTicket?.depositCents ?? 0,
    totals.totalCents,
  );
  const dueCents = totals.totalCents - depositCents;

  // ------------------------------------------------------------ cart edits ---

  /**
   * Scanning the same thing twice bumps the quantity rather than stacking rows —
   * except for a serialized product, where every unit is a different physical
   * thing and therefore its own row. Those detour through the serial picker.
   */
  const addProduct = (product: PosProduct) => {
    setError(null);
    if (product.serialized) {
      setPickingSerial(product);
      return;
    }
    setLines((current) => {
      const existing = current.find((line) => line.productId === product.id);
      if (existing) {
        return current.map((line) =>
          line === existing ? { ...line, quantity: line.quantity + 1 } : line,
        );
      }
      return [
        ...current,
        {
          key: nextKey(),
          productId: product.id,
          name: product.name,
          unitPriceCents: product.priceCents,
          taxable: product.taxable,
          quantity: 1,
          stockQty: tracksStock(product) ? product.stockQty : null,
        },
      ];
    });
  };

  /** One serialized unit, added as its own quantity-1 line. */
  const addSerialUnit = (product: PosProduct, serial: string) => {
    setPickingSerial(null);
    setLines((current) => [
      ...current,
      {
        key: nextKey(),
        productId: product.id,
        name: product.name,
        unitPriceCents: product.priceCents,
        taxable: product.taxable,
        quantity: 1,
        stockQty: null,
        serial,
      },
    ]);
    scanRef.current?.focus();
  };

  /**
   * A scanned code, from the camera button or a paired phone.
   *
   * ---------------------------------------------------------------------------
   * LOCAL FIRST, SERVER SECOND
   * ---------------------------------------------------------------------------
   * The whole catalogue is already in memory (the page loaded it), so an exact
   * UPC or SKU is answered instantly with no round trip — which is the
   * difference between a scanner that feels like hardware and one that feels
   * like a web page. Only a code the catalogue does not recognise goes to the
   * server, where it can still turn out to be a serial number or one of the
   * shop's own printed work orders.
   *
   * A serialized product scanned by its own serial skips the "which unit?"
   * picker entirely: the barcode already said which one.
   */
  const handleScan = async (
    code: string,
  ): Promise<{ message: string; matched: boolean }> => {
    const value = normalizeScan(code);
    if (!value) return { message: "Nothing to add", matched: false };

    // Both spellings of a retail code, because a UPC-A barcode decodes to its
    // 13-digit EAN-13 form while the shop typed the 12 printed digits.
    const codes = scanCodeVariants(value).map((variant) => variant.toLowerCase());
    const local = products.find(
      (product) =>
        (product.upc && codes.includes(product.upc.trim().toLowerCase())) ||
        (product.sku && codes.includes(product.sku.trim().toLowerCase())),
    );
    if (local && !local.serialized) {
      addProduct(local);
      return { message: `Added ${local.name}`, matched: true };
    }

    const result = await resolveScanAction(value);

    if (result.kind === "product") {
      const product = products.find((row) => row.id === result.product.id);
      if (!product) {
        // In the catalogue but not on this register: an inactive product, or
        // one added since the page loaded.
        setError(`${result.product.name} is not available on the register.`);
        return { message: `${result.product.name} is not on the register`, matched: true };
      }
      if (product.serialized) {
        // Tapping the tile opens the "which unit?" picker, but a SCAN must not:
        // stacking a picker behind the open scanner is a trap, and the unit's
        // own serial barcode is the answer the picker is asking for anyway.
        setError(
          `${product.name} is tracked by serial — scan the unit's serial number.`,
        );
        return { message: `Scan the serial on the ${product.name}`, matched: true };
      }
      addProduct(product);
      return { message: `Added ${product.name}`, matched: true };
    }

    if (result.kind === "serial") {
      const product = products.find((row) => row.id === result.serial.productId);
      const unit = product?.serials.find(
        (row) => row.serial === result.serial.serial,
      );
      if (!product || !unit) {
        const why =
          result.serial.status === "SOLD"
            ? "has already been sold"
            : "is not in stock";
        setError(`Serial ${result.serial.serial} ${why}.`);
        return { message: `That unit ${why}`, matched: true };
      }
      if (lines.some((line) => line.serial === unit.serial)) {
        return { message: "That unit is already in the cart", matched: true };
      }
      addSerialUnit(product, unit.serial);
      return { message: `Added ${product.name} · ${unit.serial}`, matched: true };
    }

    if (result.kind === "ticket") {
      // Scanning the work order stapled to a device pulls the job onto the sale.
      const ticket = tickets.find((row) => row.number === result.number);
      if (!ticket) {
        setError(`${result.label} has nothing left to bill.`);
        return { message: "Nothing left to bill on that ticket", matched: true };
      }
      addTicket(ticket);
      return { message: `Added ticket #${ticket.number}`, matched: true };
    }

    if (result.kind !== "none") {
      // An invoice, estimate or purchase order is a document, not a line item.
      setError(`${result.label} is not something the register can add.`);
      return { message: `${result.label} — not a sale item`, matched: true };
    }

    setError(`No product matches ${value}.`);
    return { message: `No product matches ${value}`, matched: false };
  };

  /**
   * A code entered in the scan box that no product on the shelves carries (a
   * serial, a work order): the same lookup as a camera scan. A miss stays in
   * the box, which says so itself, so the banner is not raised twice.
   */
  const scanFromBox = async (code: string): Promise<boolean> => {
    const { matched } = await handleScan(code);
    if (!matched) setError(null);
    return matched;
  };

  /*
   * A USB gun fired while the caret is NOT in a field — on a cart button after
   * tapping +, on a tender button — must still add the item, and its closing
   * Enter must not press whatever button has focus (that bumped a quantity or
   * opened Cash). The app-wide wedge stands down on /pos for exactly this
   * (components/scan/hardware-scan-router.tsx). While a dialog is up the scan
   * is dropped (its Enter still swallowed): it never lands in a cart hidden
   * behind one.
   */
  useHardwareScanner({
    onScan: (code) => {
      if (document.querySelector('[role="dialog"]')) return;
      void handleScan(code);
    },
    disabled: Boolean(sale),
  });

  const addCustom = (item: {
    name: string;
    unitPriceCents: number;
    taxable: boolean;
  }) => {
    setError(null);
    setLines((current) => [
      ...current,
      {
        key: nextKey(),
        productId: null,
        name: item.name,
        unitPriceCents: item.unitPriceCents,
        taxable: item.taxable,
        quantity: 1,
        stockQty: null,
      },
    ]);
    scanRef.current?.focus();
  };

  /**
   * Pull a repair ticket's un-invoiced charges onto the sale.
   *
   * The lines land LOCKED (see `TicketCartRow`) and the ticket's customer is
   * attached automatically — an invoice that links back to ticket #N had better
   * be addressed to the person the ticket is for. The single-ticket rule is
   * enforced by the picker's own disabled state; this replaces any previous
   * ticket block defensively so the cart can never hold two.
   */
  const addTicket = (ticket: PosTicket) => {
    setError(null);
    setTicketId(ticket.id);
    setCustomerId(ticket.customerId);
    setLines((current) => [
      ...ticket.charges.map((charge) => ({
        key: nextKey(),
        productId: null,
        name: `Ticket #${ticket.number} — ${charge.description}`,
        unitPriceCents: charge.unitPriceCents,
        taxable: charge.taxable,
        quantity: charge.quantity,
        stockQty: null,
        ticketChargeId: charge.id,
        ticketId: ticket.id,
        ticketNumber: ticket.number,
      })),
      ...current.filter((line) => !isTicketLine(line)),
    ]);
    scanRef.current?.focus();
  };

  /** Ticket lines go as a set: a half-billed repair is not a thing. */
  const removeTicket = () => {
    setLines((current) => current.filter((line) => !isTicketLine(line)));
    setTicketId(null);
    setCustomerId(null);
    scanRef.current?.focus();
  };

  /** Stepping a quantity to zero removes the row — one less button to hunt for. */
  const setQuantity = (key: string, quantity: number) => {
    setLines((current) =>
      quantity <= 0
        ? current.filter((line) => line.key !== key)
        : current.map((line) =>
            // A serialized line is one unit by definition; the stepper is
            // hidden for it, and this holds the line even if that changes.
            line.key === key && !isSerialLine(line)
              ? { ...line, quantity: Math.min(quantity, 9999) }
              : line,
          ),
    );
  };

  const removeLine = (key: string) => {
    setLines((current) => current.filter((line) => line.key !== key));
    scanRef.current?.focus();
  };

  const clearCart = () => {
    // One tap used to throw away a pile of scanned items for good. The cart
    // only lives in this component, so putting it back is exact.
    const before = { lines, ticketId, customerId };
    setLines([]);
    setTicketId(null);
    setError(null);
    scanRef.current?.focus();
    toastWithUndo({
      message: "Cart cleared",
      undo: async () => {
        setLines(before.lines);
        setTicketId(before.ticketId);
        setCustomerId(before.customerId);
      },
    });
  };

  // -------------------------------------------------------------- checkout ---

  /**
   * The cart as the server will re-price it.
   *
   * Descriptions and prices ride along for the CUSTOM lines only — everything
   * with a productId or a ticketChargeId is re-read from the database, so this
   * payload is a list of intents rather than a bill.
   */
  const cartPayload = React.useCallback(
    (method: TenderMethod): CheckoutInput => ({
      lines: lines.map((line) => ({
        productId: line.productId,
        description: line.name,
        unitPriceCents: line.unitPriceCents,
        taxable: line.taxable,
        quantity: line.quantity,
        serial: line.serial ?? null,
        ticketChargeId: line.ticketChargeId ?? null,
      })),
      customerId,
      method,
      reference: null,
      tenderedCents: null,
    }),
    [lines, customerId],
  );

  /** Rings the sale up. Shared by the keyed-in tenders and the card reader. */
  const runCheckout = React.useCallback(
    async (
      method: TenderMethod,
      extra: {
        reference: string | null;
        tenderedCents: number | null;
        cashAmountCents?: number | null;
        terminalPaymentIntentId?: string | null;
        squareTerminalCheckoutId?: string | null;
      },
    ): Promise<{ ok: true } | { ok: false; error: string }> => {
      const result = await checkoutAction({
        ...cartPayload(method),
        reference: extra.reference,
        tenderedCents: extra.tenderedCents,
        cashAmountCents: extra.cashAmountCents ?? null,
        terminalPaymentIntentId: extra.terminalPaymentIntentId ?? null,
        squareTerminalCheckoutId: extra.squareTerminalCheckoutId ?? null,
      });

      if (!result.ok) {
        // The cart is left exactly as it was: nothing was charged, and the
        // cashier can fix the problem and take the payment again.
        setError(result.error);
        return { ok: false, error: result.error };
      }

      setTender(null);
      setLines([]);
      setCustomerId(null);
      setTicketId(null);
      setSale({
        invoiceId: result.invoiceId,
        number: result.number,
        totalCents: result.totalCents,
        depositAppliedCents: result.depositAppliedCents,
        changeDueCents: result.changeDueCents,
        method: result.method,
        ticketId: result.ticketId,
        ticketNumber: result.ticketNumber,
      });
      return { ok: true };
    },
    [cartPayload],
  );

  const confirmTender = ({
    reference,
    tenderedCents,
    cashAmountCents,
  }: {
    reference: string | null;
    tenderedCents: number | null;
    cashAmountCents?: number | null;
  }) => {
    if (!tender) return;
    setError(null);
    startTransition(async () => {
      await runCheckout(tender, { reference, tenderedCents, cashAmountCents });
    });
  };

  /**
   * The card-reader tender.
   *
   * `createIntent` prices the cart on the server and opens a card-present
   * PaymentIntent for it; `record` completes the sale once Stripe has approved
   * the card. Nothing is written until then, so a decline leaves the cart
   * exactly as it was.
   */
  const terminal: TenderTerminal | undefined = cardReader.enabled
    ? {
        testMode: cardReader.testMode,
        createIntent: async () => {
          const result = await posTerminalIntentAction(cartPayload("CARD"));
          return result.ok
            ? {
                ok: true as const,
                clientSecret: result.clientSecret,
                paymentIntentId: result.paymentIntentId,
              }
            : { ok: false as const, error: result.error };
        },
        record: (paymentIntentId: string) =>
          runCheckout("CARD", {
            reference: null,
            tenderedCents: null,
            terminalPaymentIntentId: paymentIntentId,
          }),
      }
    : undefined;

  const squareTerminal: TenderSquareTerminal | undefined = cardReader.squareDevices.length > 0
    ? {
        devices: cardReader.squareDevices,
        createCheckout: async (deviceId: string) => {
          const result = await posSquareTerminalCheckoutAction(cartPayload("CARD"), deviceId);
          return result.ok
            ? { ok: true as const, checkoutId: result.checkoutId }
            : { ok: false as const, error: result.error };
        },
        record: (checkoutId: string) =>
          runCheckout("CARD", {
            reference: null,
            tenderedCents: null,
            squareTerminalCheckoutId: checkoutId,
          }),
      }
    : undefined;

  const tendersRef = React.useRef<HTMLDivElement>(null);
  const startTender = (method: TenderMethod) => {
    setError(null);
    setTender(method);
  };

  const startNewSale = () => {
    setSale(null);
    setError(null);
    // The next customer is already at the counter — put the caret in the scanner.
    requestAnimationFrame(() => scanRef.current?.focus());
  };

  // ----------------------------------------------------------------- render ---

  if (sale) {
    return simple ? (
      <div className="flex flex-col gap-4">
        <PosToolbar drawer={drawer} />
        <SaleComplete sale={sale} onNewSale={startNewSale} />
      </div>
    ) : (
      <div className="flex flex-col gap-5">
        <PageHeader
          title="Sell"
          description="Ring up walk-in sales at the counter."
        />
        {drawer}
        <SaleComplete sale={sale} onNewSale={startNewSale} />
      </div>
    );
  }

  const errorAlert =
    error && tender === null ? (
      <div
        role="alert"
        className="flex shrink-0 items-start gap-2.5 rounded-lg border border-destructive/40 bg-destructive-soft px-4 py-3 text-sm font-medium text-destructive"
      >
        <AlertCircle className="mt-0.5 size-4 shrink-0" />
        <span>{error}</span>
      </div>
    ) : null;

  /*
    The slot ProductGrid keeps to the right of the search box. These shops have
    no laser guns, so this is THE way to add something — full height beside the
    field, and icon-only at 390px where the word would eat the search box.
    `continuous` because a counter sale is a pile of items, not one.
  */
  const scanButton = (
    <ScanButton
      continuous
      showLabel
      variant="outline"
      size="lg"
      className={cn(
        "shrink-0 gap-2 px-4 sm:px-5",
        simple ? "h-14 rounded-xl" : "h-11",
      )}
      labelClassName="hidden sm:inline"
      label="Scan barcode"
      title="Scan into the cart"
      description="Every code adds a line. Keep scanning until the pile is done."
      onScan={async (hit) => (await handleScan(hit.value)).message}
    />
  );

  const cartProps = {
    lines,
    products,
    totals,
    taxRateBps: effectiveTaxRateBps,
    depositCents,
    dueCents,
    customers,
    customerId,
    onCustomerChange: setCustomerId,
    onQuantityChange: setQuantity,
    onRemove: removeLine,
    onClear: clearCart,
    onAddCustom: addCustom,
    tickets,
    attachedTicketId: ticketId,
    onPickTicket: addTicket,
    onRemoveTicket: removeTicket,
    onTender: startTender,
    disabled: pending,
    tendersRef,
  };

  return (
    <div
      ref={rootRef}
      className={cn(
        "flex flex-col",
        simple
          ? // One fixed screen from `lg`: the height and the cancelling bottom
            // margin are measured (see useTerminalHeight); these are the
            // first-paint fallbacks.
            "gap-3 md:mb-[var(--pos-mb,-7rem)] md:h-[var(--pos-h,calc(100dvh_-_6.5rem))] md:min-h-[30rem]"
          : "gap-5",
      )}
    >
      {simple ? (
        <PosToolbar drawer={drawer} onPhoneScanner={() => setPhonePairing(true)} />
      ) : (
        <>
          <PageHeader
            title="Sell"
            className="[&_h1]:text-display sm:[&_h1]:text-[32px]"
            actions={
              <Button variant="outline" onClick={() => setPhonePairing(true)}>
                <ACTIONS.scan />
                Use my phone as a scanner
              </Button>
            }
          />

          {drawer}
        </>
      )}

      {errorAlert}

      <div
        className={cn(
          "grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]",
          // Two columns from md: the products scroll, the cart and its Pay row stay put.
          simple ? "gap-4 md:min-h-0 md:flex-1 md:grid-cols-[minmax(0,1fr)_340px] md:grid-rows-1 lg:grid-cols-[minmax(0,1fr)_380px]" : "items-start md:grid-cols-[minmax(0,1fr)_320px] lg:grid-cols-[minmax(0,1fr)_360px]",
        )}
      >
        <div className={cn("min-w-0", simple && "flex flex-col md:min-h-0")}>
          <ProductGrid
            products={products}
            onAdd={addProduct}
            onCode={scanFromBox}
            inputRef={scanRef}
            layout={simple ? "terminal" : "classic"}
            scanSlot={scanButton}
          />
        </div>

        {simple ? <TerminalCart {...cartProps} /> : <CartPanel {...cartProps} />}
      </div>

      {simple ? null : (
        <nav aria-label="Everyday tools" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { href: "/tickets/new", label: "New repair", icon: ACTIONS.add },
            { href: "/tickets", label: "Repairs", icon: ICONS.ticket },
            { href: "/customers", label: "Customers", icon: ICONS.customer },
            { href: "/appointments", label: "Appointments", icon: ICONS.appointment },
            { href: "/inventory", label: "Inventory", icon: ICONS.inventory },
            { href: "/counter", label: "All tools", icon: ICONS.settings },
          ].map(({ href, label, icon: Icon }) => <Button key={href} asChild variant="outline" className="h-12 justify-start"><Link href={href}><Icon />{label}</Link></Button>)}
        </nav>
      )}

      <PayBar
        itemCount={lines.reduce((sum, line) => sum + line.quantity, 0)}
        dueCents={dueCents}
        tendersRef={tendersRef}
        onTender={startTender}
        disabled={pending}
        // From md the cart (and its Pay row) is its own column beside the
        // products, so this bar is for phones only.
        className="md:hidden"
      />

      <PhoneScanDialog
        open={phonePairing}
        onOpenChange={setPhonePairing}
        label="the register"
        onScan={(value) => {
          void handleScan(value);
        }}
      />

      <SerialPickerDialog
        product={pickingSerial}
        taken={lines
          .map((line) => line.serial)
          .filter((serial): serial is string => Boolean(serial))}
        onPick={(serial) => {
          if (pickingSerial) addSerialUnit(pickingSerial, serial);
        }}
        onClose={() => setPickingSerial(null)}
      />

      <TenderDialog
        method={tender}
        totalCents={dueCents}
        customerCredit={customer?.creditBalanceCents ?? 0}
        customerName={customer?.label ?? "a walk-in"}
        pending={pending}
        error={tender ? error : null}
        terminal={terminal}
        squareTerminal={squareTerminal}
        cardFlow={resolveCardFlow(cardReader.machine, {
          stripe: Boolean(terminal),
          square: Boolean(squareTerminal),
        })}
        onClose={() => {
          setTender(null);
          setError(null);
          scanRef.current?.focus();
        }}
        onConfirm={confirmTender}
      />
    </div>
  );
}
