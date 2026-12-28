"use client";

import * as React from "react";
import Link from "next/link";
import { MessageSquare, Package, Printer, Receipt, StickyNote } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { useShopProfile } from "@/components/shop-profile/shop-profile-provider";
import { PartOrderDialog, type PartProductOption, type PartVendorOption } from "./part-order-dialog";
import { JobPhotoTile } from "./job-photo-tile";
import { jobTabHref, type JobInvoice } from "./job-screen-logic";
import { TILE_CLASS as TILE, TileFace } from "./job-tile";
import { MoreActions } from "./more-actions";
import { MakeInvoiceButton } from "./ticket-actions";

type InvoiceProps = React.ComponentProps<typeof MakeInvoiceButton>;

/**
 * The six things people do to a repair at the counter: 40px icon-and-word rows
 * from `sm`; on a phone the shared action row (Part, Photo, Message, Note and
 * More, with the invoice and Print inside More).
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
 * three columns (two rows) on a tablet held upright, two columns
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
  more,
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
  /** Everything else about the repair (Edit, New quote, Delete...). On a phone it is this row's More; from `sm` it is in the header. */
  more?: React.ReactNode;
}) {
  const shopProfile = useShopProfile();
  const posOff = shopProfile?.profile.enabledModules.counter_pos === false;
  const shouldOfferInvoice = offerInvoice && !(invoiceWhenPosOff && posOff);
  const nothingToBill = invoiceProps.chargeCount === 0 && invoiceProps.unbilledTimeCount === 0;

  return (
    <section aria-label="Quick actions" className="max-sm:order-2 lg:order-2">
      <div data-action-row="" className="grid grid-cols-3 gap-2 lg:grid-cols-2">
        <PartOrderDialog
          ticketId={ticketId}
          products={products}
          vendors={vendors}
          trigger={
            <button type="button" className={TILE}>
              <TileFace icon={Package} label="Add part" short="Part" />
            </button>
          }
        />
        <JobPhotoTile ticketId={ticketId} />
        {/* scroll={false}: the composer focuses itself on arrival, which brings it into view;
            Next's scroll-to-top after the navigation would otherwise put it back off-screen. */}
        <Link href={jobTabHref(ticketId, "updates", "message")} scroll={false} className={TILE} data-touch-control>
          <TileFace icon={MessageSquare} label="Message customer" short="Message" />
        </Link>
        <Link href={jobTabHref(ticketId, "updates", "note")} scroll={false} className={TILE} data-touch-control>
          <TileFace icon={StickyNote} label="Add note" short="Note" />
        </Link>
        {!showMoney ? null : invoice ? (
          linkInvoice ? (
            <Link href={`/invoices/${invoice.id}`} className={TILE} data-touch-control data-phone-hide="">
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
                data-phone-hide=""
                disabled={nothingToBill}
                title={nothingToBill ? "Add a charge or log time first" : undefined}
              >
                <TileFace icon={Receipt} label="Make invoice" />
                {nothingToBill ? <span className="sr-only">Add a charge or log time first</span> : null}
              </button>
            }
          />
        )}
        <Link href={`/print/tickets/${ticketId}`} className={TILE} data-touch-control data-phone-hide="">
          <TileFace icon={Printer} label="Print" />
        </Link>
        {/* A phone's row is four actions and More: the invoice and Print (in `more`) are inside it. */}
        <MoreActions className="sm:hidden">
          {showMoney && invoice && linkInvoice ? (
            <Button asChild variant="outline">
              <Link href={`/invoices/${invoice.id}`}>
                <Receipt />
                Invoice #{invoice.number}
              </Link>
            </Button>
          ) : showMoney && !invoice && shouldOfferInvoice && !nothingToBill ? (
            <MakeInvoiceButton {...invoiceProps} trigger={{ variant: "outline", size: "default" }} />
          ) : null}
          {more}
        </MoreActions>
      </div>
    </section>
  );
}
