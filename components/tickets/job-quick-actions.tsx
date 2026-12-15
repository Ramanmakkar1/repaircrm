"use client";

import * as React from "react";
import Link from "next/link";
import { MessageSquare, Package, Printer, Receipt, StickyNote } from "lucide-react";

import { cn } from "@/components/ui/cn";
import { useShopProfile } from "@/components/shop-profile/shop-profile-provider";
import { PartOrderDialog, type PartProductOption, type PartVendorOption } from "./part-order-dialog";
import { JobPhotoTile } from "./job-photo-tile";
import { jobTabHref, type JobInvoice } from "./job-screen-logic";
import { TILE_CLASS as TILE, TileFace } from "./job-tile";
import { MakeInvoiceButton } from "./ticket-actions";

type InvoiceProps = React.ComponentProps<typeof MakeInvoiceButton>;

/**
 * The six things people do to a repair at the counter: small tiles (an icon in
 * a soft square above one plain word) on a phone, 40px icon-and-word rows from `sm`.
 *
 * Client component on purpose: `PartOrderDialog` and `MakeInvoiceButton` slot
 * their trigger `<button>` onto Radix's `<DialogTrigger asChild>`. Building
 * those buttons on the server and handing them across the Server/Client boundary
 * lets Next's Flight chunks break Radix `Slot` during SSR (e.g. on `?checkedIn=1`).
 * Keeping this component on the client side means only plain data crosses the
 * boundary — the same rule `AddChargeButton` in `charge-dialog.tsx` uses.
 *
 *   Add part     opens the same "Order a part" form the Parts card has
 *   Add photo    the camera, the same dialog as Take photo (the file picker where there is no camera)
 *   Message      the composer, as a message to the customer
 *   Add note     the composer, as a private note
 *   Invoice      opens the repair's invoice (only when nothing else on the screen
 *                does: see invoiceDoorway), or the same "Make invoice" dialog
 *   Print        the work order
 *
 * A plain grid, so all six are on screen at once and nothing scrolls sideways:
 * three columns (two rows) on a phone and a tablet held upright, two columns
 * (three rows) in the side column from `lg`.
 */
export function JobQuickActions({
  ticketId,
  products,
  vendors,
  invoice,
  invoiceProps,
  showMoney = true,
  offerInvoice = true,
  invoiceWhenPosOff = false,
  linkInvoice = true,
}: {
  ticketId: string;
  products: PartProductOption[];
  vendors: PartVendorOption[];
  invoice: JobInvoice | null;
  invoiceProps: Omit<InvoiceProps, "trigger" | "label" | "triggerNode">;
  /** False for a technician: no invoice tile. */
  showMoney?: boolean;
  /** False when the big button already is Make invoice: the same action is never on screen twice. */
  offerInvoice?: boolean;
  /** True when the big button falls back to Make invoice once the counter POS module is switched off. */
  invoiceWhenPosOff?: boolean;
  /**
   * False when the big button or the bill line already opens the invoice: the
   * tile is left out rather than being a second way to the same invoice
   * (`invoiceDoorway`, QA round 3).
   */
  linkInvoice?: boolean;
}) {
  const shopProfile = useShopProfile();
  const posOff = shopProfile?.profile.enabledModules.counter_pos === false;
  const shouldOfferInvoice = offerInvoice && !(invoiceWhenPosOff && posOff);
  const nothingToBill = invoiceProps.chargeCount === 0 && invoiceProps.unbilledTimeCount === 0;

  return (
    <section aria-label="Quick actions" className="lg:order-2">
      <div className="grid grid-cols-3 gap-2 lg:grid-cols-2">
        <PartOrderDialog
          ticketId={ticketId}
          products={products}
          vendors={vendors}
          trigger={
            <button type="button" className={TILE}>
              <TileFace icon={Package} label="Add part" />
            </button>
          }
        />
        <JobPhotoTile ticketId={ticketId} />
        {/* scroll={false}: the composer focuses itself on arrival, which brings it into view;
            Next's scroll-to-top after the navigation would otherwise put it back off-screen. */}
        <Link href={jobTabHref(ticketId, "updates", "message")} scroll={false} className={TILE} data-touch-control>
          <TileFace icon={MessageSquare} label="Message customer" />
        </Link>
        <Link href={jobTabHref(ticketId, "updates", "note")} scroll={false} className={TILE} data-touch-control>
          <TileFace icon={StickyNote} label="Add note" />
        </Link>
        {!showMoney ? null : invoice ? (
          linkInvoice ? (
            <Link href={`/invoices/${invoice.id}`} className={TILE} data-touch-control>
              <TileFace icon={Receipt} label={`Invoice #${invoice.number}`} />
            </Link>
          ) : null
        ) : !shouldOfferInvoice ? null : (
          // The same Make invoice dialog as the big button, under the same name: one verb, never two.
          <MakeInvoiceButton
            {...invoiceProps}
            triggerNode={
              <button
                type="button"
                className={cn(TILE, "disabled:opacity-50")}
                disabled={nothingToBill}
                title={nothingToBill ? "Add a charge or log time first" : undefined}
              >
                <TileFace icon={Receipt} label="Make invoice" />
                {nothingToBill ? <span className="sr-only">Add a charge or log time first</span> : null}
              </button>
            }
          />
        )}
        <Link href={`/print/tickets/${ticketId}`} className={TILE} data-touch-control>
          <TileFace icon={Printer} label="Print" />
        </Link>
      </div>
    </section>
  );
}
