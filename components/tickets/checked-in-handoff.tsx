"use client";

import * as React from "react";
import Link from "next/link";
import { Banknote, Check, ChevronRight, MessageCircle, Plus, Printer } from "lucide-react";
import { toast } from "sonner";

import { formatCents } from "@/lib/money";
import { textCheckInReceiptAction } from "@/app/(app)/tickets/actions";
import { TakeDepositDialog } from "./deposit-card";

/**
 * Right after check-in, the things the counter does next, as big tiles, so the
 * person at the desk is not left looking at a repair screen wondering:
 *
 *   Print claim stub     the work order, whose tear-off stub the customer keeps
 *   Text a receipt       only when the customer said yes to texts
 *   Take a deposit       money up front (front desk and owner only)
 *   Check in another     back to an empty check-in
 *
 * Shown once (`?checkedIn=1`); "Done" drops it.
 */
export function CheckedInHandoff({
  ticketId,
  ticketNumber,
  customerName,
  canText,
  canTakeDeposit = false,
  depositCents = 0,
  summary,
  doneHref,
}: {
  ticketId: string;
  ticketNumber: number;
  customerName: string;
  /** The customer said yes to texts and has a mobile. */
  canText: boolean;
  /** Front desk and owner: deposits are money. */
  canTakeDeposit?: boolean;
  /** Deposits already held on this repair, so the tile says so after one is taken. */
  depositCents?: number;
  /** "Apple iPhone 13 — Screen Repair · Promised Thu, Dec 3" */
  summary?: string;
  /** The repair without the hand-off. */
  doneHref: string;
}) {
  const [pending, startTransition] = React.useTransition();
  const [texted, setTexted] = React.useState(false);

  const text = () =>
    startTransition(async () => {
      const result = await textCheckInReceiptAction(ticketId);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      setTexted(true);
      if (result.notice) toast.warning(result.notice);
      else toast.success(result.done ?? "Receipt texted.");
    });

  return (
    <section
      aria-labelledby="checked-in-title"
      className="flex flex-col gap-3.5 rounded-xl border border-border bg-surface p-4 sm:px-5 print:hidden"
    >
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-status-resolved-bg text-status-resolved-fg">
          <Check aria-hidden className="size-5" strokeWidth={2.5} />
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 id="checked-in-title" className="text-lg font-semibold leading-tight tracking-tight">
            Repair #{ticketNumber} is checked in
          </h2>
          <p className="text-[14px] text-muted-foreground">
            {summary ? `${summary}. ` : ""}What next for {customerName}?
          </p>
        </div>
      </div>

      {/* Two to a row, then all in one row once there is room (three or four, whichever this shop offers). */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-[repeat(auto-fit,minmax(15rem,1fr))]">
        <Tile href={`/print/tickets/${ticketId}`} icon={Printer} title="Print claim stub" hint={`${customerName} brings it back at pickup`} />
        {canText ? (
          <Tile
            onClick={text}
            disabled={pending || texted}
            icon={texted ? Check : MessageCircle}
            title={texted ? "Receipt texted" : pending ? "Texting…" : "Text a receipt"}
            hint="With the link to follow the repair"
          />
        ) : (
          <Tile disabled icon={MessageCircle} title="Text a receipt" hint="They didn't say yes to texts" />
        )}
        {canTakeDeposit ? (
          <TakeDepositDialog
            ticketId={ticketId}
            ticketNumber={ticketNumber}
            customerName={customerName}
            trigger={
              <button type="button" className={TILE}>
                <TileBody
                  icon={depositCents > 0 ? Check : Banknote}
                  title={depositCents > 0 ? `Deposit taken: ${formatCents(depositCents)}` : "Take a deposit"}
                  hint={depositCents > 0 ? "It comes off the bill at pickup" : "Cash, card, check or other"}
                />
              </button>
            }
          />
        ) : null}
        <Tile href="/tickets/new" icon={Plus} title="Check in another" hint="Start the next repair" />
      </div>

      <Link
        href={doneHref}
        data-touch-control
        className="inline-flex min-h-9 w-fit items-center text-[14px] font-semibold text-accent-soft-foreground hover:underline"
      >
        Done, show the repair
      </Link>
    </section>
  );
}

// items-start: every title in the row sits on the same top line whether its hint
// wraps or not; the icon and the chevron centre themselves.
const TILE =
  "flex min-h-16 w-full items-start gap-3 rounded-xl border border-border bg-surface px-3.5 py-3 text-left transition-colors hover:border-border-strong hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60";

function TileBody({ icon: Icon, title, hint }: { icon: React.ComponentType<{ className?: string }>; title: string; hint: string }) {
  return (
    <>
      <span className="flex size-9 shrink-0 items-center justify-center self-center rounded-lg bg-surface-hover text-foreground">
        <Icon className="size-[18px]" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[15px] font-semibold leading-tight">{title}</span>
        <span className="text-label text-muted-foreground">{hint}</span>
      </span>
      <ChevronRight aria-hidden className="size-4 shrink-0 self-center text-faint-foreground" />
    </>
  );
}

function Tile({
  href,
  onClick,
  disabled,
  icon,
  title,
  hint,
}: {
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  hint: string;
}) {
  if (href && !disabled) {
    return (
      <Link href={href} data-touch-control className={TILE}>
        <TileBody icon={icon} title={title} hint={hint} />
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={TILE}>
      <TileBody icon={icon} title={title} hint={hint} />
    </button>
  );
}
