"use client";

import * as React from "react";
import { AlertCircle, Banknote, CreditCard, PackageCheck, Package, Plus, Smartphone } from "lucide-react";

import { PhoneScanDialog } from "@/components/scan/phone-scan-dialog";
import { ScanButton } from "@/components/scan/scan-button";
import { useHardwareScanner } from "@/components/scan/use-hardware-scanner";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { calcTotals, formatCents } from "@/lib/money";
import { resolveCardFlow, type CardMachineSetting } from "@/lib/payments/card-machine";
import { normalizeScan, scanCodeVariants } from "@/lib/scan/codes";
import { resolveScanAction } from "@/app/(app)/scan/actions";
import {
  checkoutAction,
  posSquareTerminalCheckoutAction,
  posTerminalIntentAction,
} from "@/app/(app)/pos/actions";
import { toastWithUndo } from "@/components/ui/undo-toast";
import { useRouter } from "next/navigation";
import { CustomItemDialog } from "./custom-item-dialog";
import { DrawerOpenDialog } from "./drawer-open-dialog";
import { PayBar } from "./pay-bar";
import { PaymentWork } from "./payment-screen";
import { PickupList } from "./pickup-list";
import { ProductGrid } from "./product-grid";
import { SerialPickerDialog } from "./serial-picker-dialog";
import { TicketPickerDialog } from "./ticket-picker-dialog";
import { TillBill } from "./till-bill";
import { PaidFooter, PaidWork, type TillSale } from "./till-paid";
import {
  TenderForm,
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
  type PosPickup,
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
  pickups = [],
  initialTicketId = null,
  drawerOpen = true,
  canCreateCustomer = false,
  taxRateBps,
  cardReader,
}: {
  products: PosProduct[];
  customers: PosCustomer[];
  /** Open tickets with un-invoiced work — the "Add from ticket" list. */
  tickets: PosTicket[];
  /** Repairs ready to collect — the "Ready for pickup" tab. */
  pickups?: PosPickup[];
  /** A repair to put on the bill as the till opens (from "Take payment at the till"). */
  initialTicketId?: string | null;
  /** Whether this branch's cash drawer is open: cash taken while it is closed is never counted in a drawer. */
  drawerOpen?: boolean;
  /** Front desk and owner: allow creating a new customer from the till picker. */
  canCreateCustomer?: boolean;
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
}) {
  const [lines, setLines] = React.useState<CartLine[]>([]);
  const [addedCustomers, setAddedCustomers] = React.useState<PosCustomer[]>([]);
  const [customerId, setCustomerId] = React.useState<string | null>(null);
  const [ticketId, setTicketId] = React.useState<string | null>(null);
  /** Products, or the repairs waiting to be collected. Opens on pickups when that is all there is to do. */
  const [view, setView] = React.useState<"products" | "pickup">(() =>
    initialTicketId || (products.length === 0 && pickups.length > 0) ? "pickup" : "products",
  );
  /** The payment screen is up, on this way of paying. */
  const [paying, setPaying] = React.useState(false);
  const [payMethod, setPayMethod] = React.useState<TenderMethod>("CASH");
  const tender: TenderMethod | null = paying ? payMethod : null;
  const [sale, setSale] = React.useState<TillSale | null>(null);
  const [receipt, setReceipt] = React.useState<"print" | "email" | "none" | null>(null);
  /** Where the payment screen draws its confirm button: the foot of the bill, or a fixed bottom bar on phones. */
  const [submitSlot, setSubmitSlot] = React.useState<HTMLDivElement | null>(null);
  const [phoneSubmitSlot, setPhoneSubmitSlot] = React.useState<HTMLDivElement | null>(null);
  const [isPhone, setIsPhone] = React.useState(false);
  React.useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(min-width: 48rem)");
    const sync = () => setIsPhone(!mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  /** The serialized product waiting on a "which unit?" answer. */
  const [pickingSerial, setPickingSerial] = React.useState<PosProduct | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  /** The "use my phone as a scanner" pairing dialog. */
  const [phonePairing, setPhonePairing] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  const scanRef = React.useRef<HTMLInputElement | null>(null);
  const keySeq = React.useRef(0);
  const nextKey = () => `line-${keySeq.current++}`;

  const allCustomers = React.useMemo(() => {
    if (addedCustomers.length === 0) return customers;
    const ids = new Set(customers.map((c) => c.id));
    return [...addedCustomers.filter((c) => !ids.has(c.id)), ...customers];
  }, [customers, addedCustomers]);
  const handleCustomerCreated = React.useCallback((created: PosCustomer) => {
    setAddedCustomers((current) => [created, ...current.filter((c) => c.id !== created.id)]);
  }, []);
  const customer = allCustomers.find((c) => c.id === customerId) ?? null;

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
  // A deposit is held as the customer's store credit until a bill uses it, and
  // this bill already does: only credit beyond it is there to pay with.
  const spendableCredit = Math.max(0, (customer?.creditBalanceCents ?? 0) - depositCents);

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

  // Arriving from a repair's "Take payment at the till": it is on the bill before the first tap.
  // The address is tidied afterwards so a refresh does not put it on a second time.
  const openedWith = React.useRef(false);
  React.useEffect(() => {
    if (openedWith.current || !initialTicketId) return;
    openedWith.current = true;
    const ticket = tickets.find((row) => row.id === initialTicketId);
    if (ticket) addTicket(ticket);
    window.history.replaceState(null, "", "/pos");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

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

      // The paid screen shows the bill exactly as it was charged.
      setSale({
        invoiceId: result.invoiceId,
        number: result.number,
        totalCents: result.totalCents,
        depositAppliedCents: result.depositAppliedCents,
        changeDueCents: result.changeDueCents,
        method: result.method,
        ticketId: result.ticketId,
        ticketNumber: result.ticketNumber,
        lines,
        totals,
        taxRateBps: effectiveTaxRateBps,
        customerId,
        customerLabel: customer?.label ?? null,
        customerEmail: customer?.email ?? null,
        ticketSubject: attachedTicket?.subject ?? null,
        tenderedCents: extra.tenderedCents,
        cashPartCents: extra.cashAmountCents ?? null,
      });
      setReceipt(null);
      setPaying(false);
      setLines([]);
      setCustomerId(null);
      setTicketId(null);
      return { ok: true };
    },
    [cartPayload, lines, totals, effectiveTaxRateBps, customerId, customer, attachedTicket],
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
  /** Pay, Cash and Card all open the payment screen; Cash and Card arrive with that way already picked. */
  const startTender = (method: TenderMethod) => {
    if (lines.length === 0) return;
    setError(null);
    setPayMethod(method === "CREDIT" && spendableCredit <= 0 ? "CASH" : method);
    setPaying(true);
  };
  const backToSale = () => {
    setPaying(false);
    setError(null);
    requestAnimationFrame(() => scanRef.current?.focus({ preventScroll: true }));
  };

  const startNewSale = () => {
    setSale(null);
    setReceipt(null);
    setError(null);
    setView("products");
    // The next customer is already at the counter — put the caret in the scanner.
    requestAnimationFrame(() => scanRef.current?.focus());
  };

  /** "Sam Carter · Repair #1043 and 1 item" — what is being paid for, in words. */
  const paySummary = (() => {
    const loose = lines.filter((line) => !isTicketLine(line)).reduce((sum, line) => sum + line.quantity, 0);
    const parts: string[] = [];
    if (attachedTicket) parts.push(`Repair #${attachedTicket.number}`);
    if (loose > 0) parts.push(`${loose} ${loose === 1 ? "item" : "items"}`);
    return [customer?.label ?? "Walk-in", parts.join(" and ")].filter(Boolean).join(" · ");
  })();

  const inCart = React.useMemo(() => {
    const counts: Record<string, number> = {};
    for (const line of lines) if (line.productId) counts[line.productId] = (counts[line.productId] ?? 0) + line.quantity;
    return counts;
  }, [lines]);

  // ----------------------------------------------------------------- render ---

  const errorAlert =
    error && !paying ? (
      <div
        role="alert"
        className="flex shrink-0 items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive-soft px-4 py-3 text-sm font-medium text-destructive"
      >
        <AlertCircle className="mt-0.5 size-4 shrink-0" />
        <span>{error}</span>
      </div>
    ) : null;

  /*
    The camera scan button beside the product search: these shops often have no
    laser gun, so the phone or tablet camera is the scanner. `continuous`
    because a counter sale is a pile of items, not one.
  */
  const scanButton = (
    <ScanButton
      continuous
      showLabel
      variant="outline"
      size="lg"
      className="h-12 shrink-0 gap-2 rounded-xl px-4"
      labelClassName="hidden xl:inline"
      label="Scan"
      title="Scan into the sale"
      description="Every code adds a line. Keep scanning until the pile is done."
      onScan={async (hit) => (await handleScan(hit.value)).message}
    />
  );

  const customTile = (
    <CustomItemDialog
      onAdd={addCustom}
      trigger={
        <button
          type="button"
          className="flex min-h-[11rem] flex-col items-center justify-center gap-2.5 rounded-xl border-2 border-dashed border-border-strong px-3 text-center text-muted-foreground transition-colors hover:border-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex size-12 items-center justify-center rounded-xl border border-border bg-surface text-foreground">
            <Plus className="size-6" aria-hidden />
          </span>
          <span className="text-[15.5px] font-extrabold text-foreground">Custom item</span>
          <span className="text-label font-medium">Type a name and a price</span>
        </button>
      }
    />
  );

  const tabs = (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
      <div role="tablist" aria-label="What to sell" className="inline-flex gap-1 rounded-xl border border-border bg-surface p-1">
        {(
          [
            ["products", "Products", Package, null],
            ["pickup", "Ready for pickup", PackageCheck, pickups.length],
          ] as const
        ).map(([key, label, Icon, count]) => {
          const on = view === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setView(key)}
              className={cn(
                "flex h-11 items-center gap-2 rounded-lg px-4 text-[15px] font-extrabold transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                on ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-5" aria-hidden />
              {label}
              {count ? (
                <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-status-ready-bg px-1.5 text-caption font-extrabold tabular-nums text-status-ready-fg">
                  {count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <Button variant="outline" onClick={() => setPhonePairing(true)} className="h-11 rounded-xl">
        <Smartphone aria-hidden />
        <span className="hidden 2xl:inline">Use my phone as a scanner</span>
        <span className="2xl:hidden">Phone scanner</span>
      </Button>
    </div>
  );

  let work: React.ReactNode;
  let bill: React.ReactNode;

  if (sale) {
    work = <PaidWork sale={sale} receipt={receipt} onReceipt={setReceipt} onNoReceipt={startNewSale} />;
    bill = (
      <TillBill
        mode="locked"
        title={sale.customerLabel ? `${sale.customerLabel.split(" ")[0]}'s bill` : "Paid"}
        badge={
          <span className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-status-resolved-bg px-2.5 text-label font-extrabold text-status-resolved-fg">
            Paid in full
          </span>
        }
        lines={sale.lines}
        products={products}
        totals={sale.totals}
        taxRateBps={sale.taxRateBps}
        depositCents={sale.depositAppliedCents}
        dueCents={sale.totalCents - sale.depositAppliedCents}
        totalLabel="Paid"
        customers={allCustomers}
        customerId={sale.customerId}
        footer={<PaidFooter key={sale.invoiceId} sale={sale} onNewSale={startNewSale} />}
      />
    );
  } else if (paying) {
    work = (
      <PaymentWork
        dueCents={dueCents}
        summary={paySummary}
        method={payMethod}
        onMethod={(method) => {
          setError(null);
          setPayMethod(method);
        }}
        creditCents={spendableCredit}
        customerName={customer?.label ?? null}
        hasCardMachine={Boolean(terminal || squareTerminal)}
        onBack={backToSale}
        pending={pending}
      >
        {!drawerOpen && (payMethod === "CASH" || payMethod === "SPLIT") ? <DrawerClosedNote /> : null}
        <TenderForm
          key={payMethod}
          method={payMethod}
          totalCents={dueCents}
          customerCredit={spendableCredit}
          pending={pending}
          error={error}
          terminal={terminal}
          squareTerminal={squareTerminal}
          cardFlow={resolveCardFlow(cardReader.machine, {
            stripe: Boolean(terminal),
            square: Boolean(squareTerminal),
          })}
          onClose={backToSale}
          onConfirm={confirmTender}
          inline={{ formId: "till-tender", submitSlot: isPhone ? phoneSubmitSlot : submitSlot }}
        />
      </PaymentWork>
    );
    bill = (
      <TillBill
        mode="locked"
        title={customer ? `${customer.label.split(" ")[0]}'s bill` : "The bill"}
        badge={
          <span className="inline-flex h-8 items-center rounded-lg bg-surface-hover px-2.5 text-label font-bold text-muted-foreground">
            {lines.length} {lines.length === 1 ? "line" : "lines"}
          </span>
        }
        lines={lines}
        products={products}
        totals={totals}
        taxRateBps={effectiveTaxRateBps}
        depositCents={depositCents}
        dueCents={dueCents}
        customers={allCustomers}
        customerId={customerId}
        footer={<div ref={setSubmitSlot} className="hidden flex-col gap-2 md:flex" />}
      />
    );
  } else {
    work = (
      <>
        {tabs}
        {errorAlert}
        {view === "products" ? (
          <ProductGrid
            products={products}
            onAdd={addProduct}
            onCode={scanFromBox}
            inputRef={scanRef}
            layout="till"
            scanSlot={scanButton}
            inCart={inCart}
            leadingTile={customTile}
          />
        ) : (
          <PickupList
            pickups={pickups}
            tickets={tickets}
            attachedTicketId={ticketId}
            onAdd={(ticket) => {
              addTicket(ticket);
            }}
            disabled={pending}
          >
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-border-strong px-4 py-3">
              <span className="text-[14.5px] font-semibold text-muted-foreground">
                Billing a repair that isn&apos;t marked ready, or adding a case to this sale?
              </span>
              <div className="flex flex-wrap gap-2">
                <div className="w-48">
                  <TicketPickerDialog compact tickets={tickets} attachedTicketId={ticketId} onPick={addTicket} disabled={pending} />
                </div>
                <Button variant="outline" className="h-12 rounded-xl" onClick={() => setView("products")}>
                  <Package aria-hidden />
                  Products
                </Button>
              </div>
            </div>
          </PickupList>
        )}
      </>
    );
    bill = (
      <TillBill
        mode="edit"
        title="Current sale"
        lines={lines}
        products={products}
        totals={totals}
        taxRateBps={effectiveTaxRateBps}
        depositCents={depositCents}
        dueCents={dueCents}
        customers={allCustomers}
        customerId={customerId}
        onCustomerChange={setCustomerId}
        canCreateCustomer={canCreateCustomer}
        shopTaxRateBps={taxRateBps}
        onCustomerCreated={handleCustomerCreated}
        onQuantityChange={setQuantity}
        onRemove={removeLine}
        onClear={clearCart}
        onRemoveTicket={removeTicket}
        disabled={pending}
        emptyHint={view === "pickup" ? "Add a ready repair, or tap a product." : "Tap a product or scan a barcode."}
        footer={
          <div ref={tendersRef} className="flex flex-col gap-2.5">
            <Button
              onClick={() => startTender("CASH")}
              disabled={lines.length === 0 || pending}
              className="h-[68px] w-full justify-between rounded-2xl px-6 text-[20px] font-extrabold disabled:opacity-100 disabled:bg-surface-hover disabled:text-faint-foreground"
            >
              <span>Pay</span>
              <span className="tabular-nums">{formatCents(dueCents)}</span>
            </Button>
            <div className="grid grid-cols-2 gap-2.5">
              <Button variant="outline" onClick={() => startTender("CASH")} disabled={lines.length === 0 || pending} className="h-12 rounded-xl text-[16px] font-extrabold">
                <Banknote aria-hidden className="size-5" />
                Cash
              </Button>
              <Button variant="outline" onClick={() => startTender("CARD")} disabled={lines.length === 0 || pending} className="h-12 rounded-xl text-[16px] font-extrabold">
                <CreditCard aria-hidden className="size-5" />
                Card
              </Button>
            </div>
          </div>
        }
      />
    );
  }

  return (
    <div
      className={cn(
        "grid w-full grid-cols-1 md:h-full md:grid-cols-[minmax(0,1fr)_minmax(0,360px)] md:grid-rows-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)] 2xl:grid-cols-[minmax(0,1fr)_minmax(0,420px)]",
        paying && !sale && "max-md:pb-28",
      )}
    >
      <section aria-label={sale ? "Paid" : paying ? "Take payment" : "Sell"} className="flex min-w-0 flex-col gap-3 p-3 sm:p-4 md:min-h-0 md:p-5">
        {work}
      </section>

      {bill}

      {paying && !sale ? (
        <div
          ref={setPhoneSubmitSlot}
          role="region"
          aria-label="Confirm payment"
          className="rf-sticky-bar empty:hidden md:hidden print:hidden"
        />
      ) : null}

      {!sale && !paying ? (
        <PayBar
          itemCount={lines.reduce((sum, line) => sum + line.quantity, 0)}
          dueCents={dueCents}
          tendersRef={tendersRef}
          onTender={startTender}
          disabled={pending}
          // From md the bill (and its Pay button) is its own column beside the
          // products, so this bar is for phones only.
          className="md:hidden"
        />
      ) : null}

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
    </div>
  );
}

/**
 * Cash with the drawer closed: the sale still goes through, but that cash is in
 * no drawer's count at the end of the day. Said once, with the fix beside it.
 */
function DrawerClosedNote() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  return (
    <div role="status" className="flex shrink-0 flex-col gap-2 rounded-xl border border-status-in-progress/40 bg-status-in-progress-bg px-3.5 py-3 text-status-in-progress-fg">
      <p className="text-[14px] font-bold leading-snug">
        The cash drawer is closed. Open it first so this cash is counted at the end of the day.
      </p>
      <Button type="button" variant="outline" className="h-11 self-start rounded-xl bg-surface" onClick={() => setOpen(true)}>
        Open drawer
      </Button>
      <DrawerOpenDialog
        open={open}
        onOpenChange={setOpen}
        onOpened={() => {
          setOpen(false);
          router.refresh();
        }}
      />
    </div>
  );
}
