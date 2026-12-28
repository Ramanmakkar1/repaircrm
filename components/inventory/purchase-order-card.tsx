import Link from "next/link";
import { PackageCheck } from "lucide-react";

import { StatusPill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InitialsVisual, MetaChip } from "@/components/ui/record-card";
import { isLate } from "@/lib/inventory/dates";
import { formatCents } from "@/lib/money";
import { poDateLabel, receivedLabel } from "./easy-lists";
import { PO_STATUS_META, asPoStatus, poTotals } from "./purchasing";
import { FOOTER_ACTION, RecordWithActions } from "./record-with-actions";

export type PurchaseOrderCardData = {
  id: string;
  number: number;
  status: string;
  shippingCents: number;
  createdAt: Date;
  orderedAt: Date | null;
  expectedAt: Date | null;
  receivedAt?: Date | null;
  vendor: { id: string; name: string };
  lines: { quantity: number; unitCostCents: number; receivedQty: number }[];
};

/**
 * One purchase order in the Easy-mode list: the supplier's initials, "Order
 * #1002" with the supplier underneath, its status in words, the delivery date
 * and what has arrived, and what it costs. A delivery that is past its day says "Late" in
 * words. An order that is out with the supplier carries a "Book in delivery"
 * button beside it, which opens the order with the booking-in sheet already up.
 *
 * `todayKey` and `zone` are the shop's calendar day and time zone
 * (lib/inventory/dates.ts); without them nothing is ever called late.
 */
export function PurchaseOrderCard({
  order,
  todayKey,
  zone,
}: {
  order: PurchaseOrderCardData;
  todayKey?: string;
  zone?: string;
}) {
  const status = asPoStatus(order.status);
  const meta = PO_STATUS_META[status];
  const totals = poTotals(order.lines, order.shippingCents);
  const received = receivedLabel(status, totals.receivedQty, totals.orderedQty);
  const late = todayKey ? isLate({ status, expectedAt: order.expectedAt }, todayKey) : false;
  const canBookIn = (status === "ORDERED" || status === "PARTIAL") && totals.receivedQty < totals.orderedQty;
  const href = `/inventory/purchase-orders/${order.id}`;

  const card = {
    href,
    visual: <InitialsVisual name={order.vendor.name} />,
    title: <span className="block whitespace-normal break-words">Order #{order.number}</span>,
    subtitle: order.vendor.name,
    meta: (
      <>
        {late ? (
          <MetaChip tone="alert">
            <span className="whitespace-nowrap font-semibold">Late</span>
          </MetaChip>
        ) : null}
        <MetaChip>
          <span className="whitespace-nowrap">{poDateLabel({ status, expectedAt: order.expectedAt, receivedAt: order.receivedAt }, zone)}</span>
        </MetaChip>
        {received ? (
          // "Nothing received yet" is what Ordered already means, so a phone leaves it off.
          <span className={totals.receivedQty === 0 ? "hidden @md:inline-flex" : "inline-flex"}>
            <MetaChip>
              <span className="whitespace-nowrap">{received}</span>
            </MetaChip>
          </span>
        ) : null}
      </>
    ),
    status: <StatusPill tone={meta.tone} label={meta.label} struck={meta.struck} />,
    trailing: <span className="rf-num text-[15px] font-semibold tabular-nums">{formatCents(totals.totalCents)}</span>,
  };

  return (
    <RecordWithActions
      {...card}
      actionsClassName="@3xl:w-44"
      actions={
        canBookIn ? (
          <Button variant="ghost" asChild className={`${FOOTER_ACTION} gap-1.5 font-semibold text-foreground`}>
            <Link href={`${href}?receive=1`} aria-label={`Book in the delivery for order #${order.number}`}>
              <PackageCheck aria-hidden />
              Book in delivery
            </Link>
          </Button>
        ) : null
      }
    />
  );
}
