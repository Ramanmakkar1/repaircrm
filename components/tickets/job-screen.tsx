import * as React from "react";
import Link from "next/link";

import { cn } from "@/components/ui/cn";
import { FilterTabs } from "@/components/ui/filter-tabs";
import { EstimateStatusBadge, InvoiceStatusBadge } from "@/components/billing/status-badge";
import { ICONS } from "@/components/ui/icons";
import { JOB_TABS, jobTabCount, jobTabHref, type JobTab, type JobTabCounts } from "./job-screen-logic";

/**
 * The frame of the Easy-mode repair screen.
 *
 *   phone                      tablet (lg and up)
 *   ┌────────────────┐         ┌──────────────────────────────────────────┐
 *   │ header         │         │ header                                    │
 *   │ status row     │         │ status row (the full width)               │
 *   │ side: quick,   │         ├──────────────────────────────┬───────────┤
 *   │   at a glance  │         │ [Work][Updates][Photos]...    │ big button│
 *   │ tabs + section │         │ the section                   │ at a glance│
 *   │ ▔▔ pinned ▔▔▔▔ │         │                               │ quick tiles│
 *   └────────────────┘         └──────────────────────────────┴───────────┘
 *
 * One column on a phone, in reading order (who and what, where it stands, the
 * facts and quick actions, then the section), with the big button pinned above
 * the tab bar. From `lg` the status row spans the page under the header (so
 * each step has room for its name on one line), then the section sits on the
 * left and the big button, the facts and the quick actions on the right.
 */
export function JobScreen({
  notice,
  header,
  steps,
  side,
  main,
  pinned,
}: {
  /** The hand-off card right after check-in, above the repair. */
  notice?: React.ReactNode;
  header: React.ReactNode;
  /** The status row. */
  steps: React.ReactNode;
  /** The big button (side copy), the facts, the quick actions. */
  side: React.ReactNode;
  /** The tab row and the section. */
  main: React.ReactNode;
  /** The big button (phone copy), pinned to the bottom of the screen. */
  pinned?: React.ReactNode;
}) {
  return (
    // The DOM is in reading order (and so is the tab key); from `lg` the top panel spans both columns and the
    // grid puts the side panel to the right of the section. 21rem: two quick-action tiles to a row, each wide
    // enough for "Message customer" on one line.
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:grid-rows-[auto_1fr] lg:gap-x-6">
      {/* Who, what and where it stands: one panel from sm. On a phone the parts sit on the page. */}
      <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
        {notice}
        <div className="flex min-w-0 flex-col gap-4 sm:rounded-2xl sm:border sm:border-border sm:bg-surface sm:px-5 sm:pb-2 sm:pt-5 sm:shadow-xs">
          <div className="flex flex-col gap-3">{header}</div>
          <div className="min-w-0">{steps}</div>
        </div>
      </div>
      <aside
        aria-label="Next step and facts"
        className="flex min-w-0 flex-col gap-3 lg:col-start-2 lg:row-start-2 lg:self-start"
      >
        {side}
      </aside>
      <div className="flex min-w-0 flex-col gap-4 lg:col-start-1 lg:row-start-2">{main}</div>
      {pinned}
    </div>
  );
}

/**
 * The section tabs: big pills in the shared FilterTabs, one link per section.
 * The tab is in the URL (`?tab=money`), so a section can be shared and the back
 * button works; Work is the default and keeps the plain repair address.
 */
export function JobTabs({
  ticketId,
  active,
  counts,
  showMoney = true,
}: {
  ticketId: string;
  active: JobTab;
  counts: JobTabCounts;
  /** False for a technician: there is no Money tab (lib/money-access.ts). */
  showMoney?: boolean;
}) {
  return (
    // The shared row scrolls sideways when it must, with a thin scrollbar; here a tablet fits all five and a
    // phone scrolls by touch, so the bar is hidden (`!`: the app-wide `* { scrollbar-width }` is unlayered).
    <div className="[&_[role=navigation]]:[scrollbar-width:none]! [&_[role=navigation]::-webkit-scrollbar]:hidden">
      <FilterTabs
        aria-label="Repair sections"
        // Tighter than the shared pill (px-4) so all five fit the left column of a tablet without scrolling.
        className="[&>a]:px-3 lg:[&>a]:px-2.5"
        tabs={JOB_TABS.filter((tab) => showMoney || tab.id !== "money").map((tab) => ({
          label: tab.label,
          href: jobTabHref(ticketId, tab.id),
          active: tab.id === active,
          count: jobTabCount(tab.id, counts),
        }))}
      />
    </div>
  );
}

export type JobDetailRow = { label: string; value: React.ReactNode };

/** Label / value lines in one bordered box, for the Customer & device section. */
export function JobDetailList({ rows, className }: { rows: JobDetailRow[]; className?: string }) {
  return (
    <dl className={cn("flex flex-col divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface", className)}>
      {rows.map((row) => (
        <div key={row.label} className="flex min-h-11 flex-col justify-center gap-0.5 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
          <dt className="shrink-0 text-label text-muted-foreground">{row.label}</dt>
          <dd className="min-w-0 break-words text-[14px] text-foreground sm:text-right">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A heading for a block inside a section: a section heading, a step above a card title. */
export function JobBlockTitle({ children }: { children: React.ReactNode }) {
  // No inset: the heading starts on the same left edge as the cards and buttons under it.
  return <h2 className="text-[15px] font-semibold tracking-tight text-foreground">{children}</h2>;
}

export type JobMoneyLink = { id: string; number: number; status: string };

/**
 * The invoices and estimates that belong to this repair, as big links with the
 * status in words. They were only reachable from the Make invoice redirect and
 * the customer page before.
 */
export function JobMoneyLinks({
  invoices,
  estimates,
}: {
  invoices: JobMoneyLink[];
  estimates: JobMoneyLink[];
}) {
  if (invoices.length === 0 && estimates.length === 0) return null;

  return (
    <section aria-label="Invoices and quotes" className="flex flex-col gap-2">
      <JobBlockTitle>Invoices and quotes</JobBlockTitle>
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
        {invoices.map((invoice) => (
          <li key={`i-${invoice.id}`}>
            <Link
              href={`/invoices/${invoice.id}`}
              data-touch-control
              className="flex min-h-12 items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              {/* The words are one flex child, so the gap sits only between the icon and the text. */}
              <span className="flex items-center gap-2 text-[14px] font-semibold">
                <ICONS.invoice aria-hidden className="size-[18px] text-muted-foreground" />
                <span>
                  Invoice <span className="rf-num">#{invoice.number}</span>
                </span>
              </span>
              <InvoiceStatusBadge status={invoice.status} size="md" />
            </Link>
          </li>
        ))}
        {estimates.map((estimate) => (
          <li key={`e-${estimate.id}`}>
            <Link
              href={`/estimates/${estimate.id}`}
              data-touch-control
              className="flex min-h-12 items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <span className="flex items-center gap-2 text-[14px] font-semibold">
                <ICONS.estimate aria-hidden className="size-[18px] text-muted-foreground" />
                <span>
                  Quote <span className="rf-num">#{estimate.number}</span>
                </span>
              </span>
              <EstimateStatusBadge status={estimate.status} size="md" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * What is on the bill so far, as one link to the Money section. The charges
 * themselves live there; this is the glance a tech wants at the bench ("did I
 * put the part on?") without the table.
 *
 *   [$]  On the bill: 2 charges           $546.14
 *        See Money
 *
 * The words stack on the left and the total keeps its own column, so on a phone
 * neither "On the bill: 2 charges" nor "See Money" breaks across lines.
 */
export function JobBillLink({
  href,
  lines,
  total,
  unbilledTime = null,
  billed = null,
  billedLinked = true,
}: {
  href: string;
  /** How many charge lines the repair has. */
  lines: number;
  /** The total those lines foot to, formatted. */
  total: string | null;
  /** Logged time not on any invoice yet ("0:55 of time not billed · $87.08"), so it is never a surprise on the bill. */
  unbilledTime?: string | null;
  /**
   * The repair has no charges of its own but is billed on an invoice (a quote
   * turned into one, say): the link says so and opens that invoice, instead of
   * "Nothing on the bill yet" beside a live bill.
   */
  billed?: { href: string; number: number; state: string; total: string } | null;
  /**
   * The big button already opens this invoice (View invoice, Take payment):
   * the line still says what is on the bill but is not a second link to the
   * same place (`invoiceDoorway`, QA round 3).
   */
  billedLinked?: boolean;
}) {
  if (lines === 0 && billed) {
    const body = (
      <>
        <span className="flex min-w-0 items-center gap-3">
          <ICONS.invoice aria-hidden className="size-[18px] shrink-0 text-muted-foreground" />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-[15px] font-semibold">
              On the bill: invoice <span className="rf-num">#{billed.number}</span>
            </span>
            {unbilledTime ? <span className="text-label text-muted-foreground">{unbilledTime}</span> : null}
            {/* Link blue only where it is a link; as a plain line the state reads as a fact. */}
            <span className={cn("text-label", billedLinked ? "text-accent-soft-foreground" : "text-muted-foreground")}>{billed.state}</span>
          </span>
        </span>
        <span className="rf-num shrink-0 text-[15px] font-semibold">{billed.total}</span>
      </>
    );
    const box = "flex min-h-12 items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-2.5";
    return billedLinked ? (
      <Link
        href={billed.href}
        data-touch-control
        className={cn(box, "transition-colors hover:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")}
      >
        {body}
      </Link>
    ) : (
      <div className={box}>{body}</div>
    );
  }
  return (
    <Link
      href={href}
      data-touch-control
      className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-2.5 transition-colors hover:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="flex min-w-0 items-center gap-3">
        <ICONS.invoice aria-hidden className="size-[18px] shrink-0 text-muted-foreground" />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[15px] font-semibold">
            {lines > 0 ? `On the bill: ${lines} ${lines === 1 ? "charge" : "charges"}` : "Nothing on the bill yet"}
          </span>
          {unbilledTime ? <span className="text-label text-muted-foreground">{unbilledTime}</span> : null}
          {/* Nothing billed yet: on a wide screen the rail beside it already has the Add a charge button, so the cue shows only where the rail is out of view. */}
          <span className={cn("text-label text-accent-soft-foreground", lines > 0 ? "" : "lg:hidden")}>{lines > 0 ? "See Money" : "Add a charge"}</span>
        </span>
      </span>
      {total ? <span className="rf-num shrink-0 text-[15px] font-semibold">{total}</span> : null}
    </Link>
  );
}
