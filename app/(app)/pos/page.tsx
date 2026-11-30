import { formatInZone } from "@/lib/shop-time";

import { db } from "@/lib/db";
import { requireMoneyUser } from "@/lib/money-guard";
import { locationWhere, newRecordLocationId } from "@/lib/location";
import { paymentsLive, readTerminalLocationId, stripeTestMode } from "@/lib/payments";
import { readCardMachine } from "@/lib/payments/card-machine";
import { listSquareDevices, squareConnectionStatus } from "@/lib/payments/square";
import { Register } from "@/components/pos/register";
import { customerLabel } from "@/components/billing/queries";
import { READY_FOR_PICKUP_STATUS, RESOLVED_STATUS } from "@/components/tickets/ticket-meta";
import { loadPickupCards } from "@/components/tickets/pickup-data";
import type { PosPickup, PosProduct, PosTicket } from "@/components/pos/types";
import { resolveTaxRate } from "@/lib/tax";
import { calcTotals } from "@/lib/money";
import { quotedPriceCents } from "@/lib/ticket-quote";

export const metadata = { title: "Sell · Repairs helper" };

// The register reads live stock and prices; nothing here is safe to prerender.
export const dynamic = "force-dynamic";

/**
 * The register screen.
 *
 * All the data the counter needs is loaded once, here, and handed to a single
 * client component: a walk-in sale should never wait on a round-trip to draw a
 * product tile. The only server round-trip in a sale is the checkout itself.
 */
export default async function PosPage({
  searchParams,
}: {
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
} = {}) {
  const [{ shopId, userId, role }, query] = await Promise.all([requireMoneyUser(), searchParams ?? Promise.resolve({} as Record<string, string | string[] | undefined>)]);
  // ?ticket=<id>: "Take payment at the till" on a repair opens the till with it on the bill.
  const ticketParam = Array.isArray(query.ticket) ? query.ticket[0] : query.ticket;
  // The branch this till is standing in. Resolved before the queries because
  // the drawer session is scoped to it.
  const drawerLocationId = await newRecordLocationId(shopId, userId);

  const [products, customerRows, ticketRows, shop, taxRates, drawer] =
    await Promise.all([
      db.product.findMany({
        where: { shopId, active: true },
        orderBy: [{ category: "asc" }, { name: "asc" }],
        select: {
          id: true,
          name: true,
          priceCents: true,
          taxable: true,
          stockQty: true,
          sku: true,
          upc: true,
          category: true,
          catalogImage: true,
          lowStockAt: true,
          serialized: true,
          attachments: {
            where: { mimeType: { startsWith: "image/" } },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            take: 1,
            select: { id: true },
          },
          // Only what's on the shelf: the picker at the counter must never offer
          // a unit that has already been sold.
          serials: {
            where: { status: "IN_STOCK" },
            orderBy: { serial: "asc" },
            select: { id: true, serial: true },
          },
        },
      }),
      db.customer.findMany({
        where: {
          shopId,
          // The "Walk-in Customer" placeholder backs anonymous sales; offering it
          // in the attach list next to the real "Walk-in" default would just be
          // two ways to say the same thing.
          NOT: { firstName: "Walk-in", lastName: "Customer" },
        },
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        select: {
          id: true,
          firstName: true,
          lastName: true,
          businessName: true,
          creditBalanceCents: true,
          taxExempt: true,
          taxRateId: true,
          phone: true,
          mobile: true,
          email: true,
        },
      }),
      // Tickets the counter can bill: still open, and carrying work nobody has
      // invoiced yet. `charges: { some: { invoiceId: null } }` is the whole
      // filter — an already-invoiced repair has nothing left to sell, and
      // offering it would invite charging the customer twice.
      db.ticket.findMany({
        where: {
          shopId,
          status: { not: RESOLVED_STATUS },
          charges: { some: { invoiceId: null } },
        },
        orderBy: { updatedAt: "desc" },
        // A counter list, not a report: the recently-touched jobs are the ones
        // whose owners are standing at the desk.
        take: 50,
        select: {
          id: true,
          number: true,
          subject: true,
          customerId: true,
          customer: {
            select: { firstName: true, lastName: true, businessName: true },
          },
          charges: {
            where: { invoiceId: null },
            orderBy: { createdAt: "asc" },
            select: {
              id: true,
              description: true,
              quantity: true,
              unitPriceCents: true,
              taxable: true,
            },
          },
          // Only deposits still sitting unapplied count — `Ticket.depositCents`
          // is the lifetime total and would double-count a refunded one.
          deposits: {
            where: { appliedInvoiceId: null, refundedAt: null },
            select: { amountCents: true },
          },
        },
      }),
      db.shop.findUnique({
        where: { id: shopId },
        select: { taxRateBps: true, settings: true, timezone: true },
      }),
      db.taxRate.findMany({
        where: { shopId },
        select: {
          id: true,
          name: true,
          rateBps: true,
          isDefault: true,
          active: true,
        },
      }),
      // The open cash-drawer session for the branch this register is standing in
      // — resolved the same way openDrawerAction resolves it, so the till on
      // screen is the till that was opened here.
      db.cashDrawerSession.findFirst({
        where: { shopId, locationId: drawerLocationId, closedAt: null },
        orderBy: { openedAt: "desc" },
        select: {
          id: true,
          openedAt: true,
          openingCents: true,
          openedBy: { select: { name: true } },
        },
      }),
    ]);

  const square = await squareConnectionStatus(shopId);
  const squareDevices = square.connected ? await listSquareDevices(shopId) : [];

  const shopTax = { taxRateBps: shop?.taxRateBps ?? 0, taxRates };
  const zone = shop?.timezone ?? "UTC";

  // The "Ready for pickup" tab: every repair waiting at the counter, with what
  // the customer still owes on it (the same money rules as the Repairs list's
  // pickup counter, components/tickets/pickup-card-facts.ts).
  // The branch on screen, the same filter the Repairs board uses, so the two
  // never disagree about what is waiting at this counter.
  const branch = await locationWhere();
  const readyRows = await db.ticket.findMany({
    where: { shopId, ...branch, status: READY_FOR_PICKUP_STATUS, pickedUpAt: null },
    orderBy: { updatedAt: "desc" },
    take: 30,
    select: {
      id: true,
      number: true,
      subject: true,
      updatedAt: true,
      customFields: true,
      customerId: true,
      customer: { select: { firstName: true, lastName: true, businessName: true } },
      charges: {
        where: { invoiceId: null },
        orderBy: { createdAt: "asc" },
        select: { id: true, description: true, quantity: true, unitPriceCents: true, taxable: true },
      },
      deposits: {
        where: { appliedInvoiceId: null, refundedAt: null },
        select: { amountCents: true },
      },
    },
  });
  const readyCards = await loadPickupCards({ shopId, tickets: readyRows, readyStatus: READY_FOR_PICKUP_STATUS });
  // A ready repair with work still to bill must be addable even when it is not
  // among the 50 most recently touched open repairs above.
  for (const row of readyRows) {
    if (row.charges.length > 0 && !ticketRows.some((ticket) => ticket.id === row.id)) ticketRows.push(row);
  }

  const tickets: PosTicket[] = ticketRows.map((ticket) => ({
    id: ticket.id,
    number: ticket.number,
    customerId: ticket.customerId,
    customerLabel: customerLabel(ticket.customer),
    subject: ticket.subject,
    charges: ticket.charges,
    subtotalCents: ticket.charges.reduce(
      (sum, charge) => sum + charge.quantity * charge.unitPriceCents,
      0,
    ),
    depositCents: ticket.deposits.reduce(
      (sum, deposit) => sum + deposit.amountCents,
      0,
    ),
  }));

  const todayKey = formatInZone(new Date(), "yyyy-MM-dd", zone);
  const pickups: PosPickup[] = readyCards.map((card) => {
    const row = readyRows.find((ready) => ready.id === card.id);
    const depositCents = (row?.deposits ?? []).reduce((sum, deposit) => sum + deposit.amountCents, 0);
    const since = card.readySince ?? row?.updatedAt ?? null;
    const sinceLabel = since
      ? formatInZone(since, formatInZone(since, "yyyy-MM-dd", zone) === todayKey ? "h:mm a" : "EEE d MMM", zone)
      : "";
    const unbilled = row?.charges ?? [];
    const kind: PosPickup["kind"] =
      unbilled.length > 0 ? "bill" : card.money.kind === "due" ? "owed" : card.money.kind === "none" ? "none" : "paid";
    const billDue = Math.max(0, calcTotals(unbilled, shop?.taxRateBps ?? 0).totalCents - depositCents);
    return {
      id: card.id,
      number: card.number,
      customerLabel: customerLabel({ ...card.customer, businessName: card.customer.businessName ?? null }),
      subject: card.subject,
      readyLabel: sinceLabel ? `Ready since ${sinceLabel}` : "Ready",
      kind,
      dueCents: kind === "bill" ? billDue : kind === "owed" ? card.money.dueCents : 0,
      depositCents: kind === "bill" ? depositCents : 0,
      invoiceId: kind === "owed" ? card.money.invoiceId : null,
      quotedCents: kind === "none" ? quotedPriceCents(row?.customFields ?? null) : null,
    };
  });

  const posProducts: PosProduct[] = products.map(({ attachments, ...product }) => ({
    ...product,
    imageUrl: attachments[0] ? `/files/${attachments[0].id}` : null,
  }));

  const openDrawer = drawer
    ? {
        id: drawer.id,
        // Formatted here rather than in the strip: see OpenDrawer.
        openedAtLabel: formatInZone(drawer.openedAt, "h:mm a", shop?.timezone ?? "UTC"),
        openedByName: drawer.openedBy.name,
        openingCents: drawer.openingCents,
      }
    : null;

  return (
    // One till in both Easy mode and Full view; the drawer light lives in the
    // app's top bar (app/(app)/layout.tsx), so the register draws none.
    <Register
      products={posProducts}
      customers={customerRows.map((c) => {
        // The rate each customer resolves to, so attaching them at the counter
        // re-prices the cart instantly. performCheckout resolves it again —
        // this is the display half, never the authority.
        const tax = resolveTaxRate({ shop: shopTax, customer: c });
        return {
          id: c.id,
          label: customerLabel(c),
          phone: c.mobile || c.phone,
          email: c.email,
          creditBalanceCents: c.creditBalanceCents,
          taxRateBps: tax.taxRateBps,
          taxExempt: c.taxExempt,
        };
      })}
      // The reader option appears only for a shop that has actually registered
      // one — an empty Terminal Location means no hardware was ever paired, and
      // a dead button on every till in the world is not a feature. `testMode`
      // is the only thing derived from the Stripe key that crosses to the
      // browser, and it is a boolean.
      cardReader={{
        enabled: paymentsLive() && Boolean(readTerminalLocationId(shop?.settings)),
        testMode: stripeTestMode(),
        machine: readCardMachine(shop?.settings),
        squareDevices: squareDevices.map((device) => ({
          id: device.deviceId ?? device.id,
          name: device.name,
          status: device.status,
        })),
      }}
      tickets={tickets}
      pickups={pickups}
      drawerOpen={Boolean(openDrawer)}
      canCreateCustomer={role === "OWNER" || role === "FRONT_DESK"}
      initialTicketId={ticketParam && tickets.some((ticket) => ticket.id === ticketParam) ? ticketParam : null}
      taxRateBps={shop?.taxRateBps ?? 0}
    />
  );
}
