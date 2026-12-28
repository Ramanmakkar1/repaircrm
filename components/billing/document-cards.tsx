import * as React from "react";
import { AlertCircle } from "lucide-react";

import { formatCents } from "@/lib/money";
import { StatusPill, type StatusTone } from "@/components/ui/badge";
import { cn } from "@/components/ui/cn";
import { MetaChip, RecordCard, RecordGrid } from "@/components/ui/record-card";
import { EstimateStatusBadge, InvoiceStatusBadge } from "./status-badge";
import {
  autoLabel,
  estimateCardLine,
  estimateMoneyLine,
  invoiceCardLine,
  invoiceMoneyLine,
  invoicesSoFar,
  overdueLabel,
  scheduleCardLine,
  type CardLine,
  type MoneyLine,
  type MoneyTone,
} from "./record-format";

/**
 * The rows of the Invoices, Quotes and Recurring lists, built from the shared
 * `RecordCard`, so a bill reads like a repair or a customer two screens over:
 *
 *   #1014 · Okonkwo Dental Group   ● Sent   Raised Sep 18 · due Oct 2   $450.00
 *                                           (1 day overdue)             $450.00 due
 *
 * No picture: every row would carry the same receipt icon, and it cost the
 * customer's name its room. Late is said in words (the red date, the chip and
 * the balance), never by a red box round the row.
 *
 * Plain data in, no database, no hooks: the page decides what to load and the
 * sentences come from `record-format.ts`, which is unit-tested.
 */
export function DocumentGrid({ children }: { children: React.ReactNode }) {
  return <RecordGrid>{children}</RecordGrid>;
}

const MONEY_TONE: Record<MoneyTone, string> = {
  owed: "text-foreground",
  overdue: "text-status-overdue-fg",
  paid: "text-status-resolved-fg",
  muted: "text-muted-foreground",
};

/** The right-hand column of a bill: wide enough for "$27.05 refunded", the same on every row. */
const MONEY_COLUMN = "max-w-[45%] @3xl:w-32 @3xl:max-w-none";

function Dates({ line }: { line: CardLine }) {
  return (
    <span className="text-[13px] leading-snug text-muted-foreground">
      <Line line={line} />
    </span>
  );
}

/** "Raised Sep 18 - due Oct 2", the due part emphasised in the alert colour once it is late. */
function Line({ line }: { line: CardLine }) {
  return (
    <>
      {line.lead}
      {line.tail ? (
        <>
          {/* A non-breaking space keeps the dot with the word before it when the line wraps. */}
          {"\u00A0· "}
          <span className={cn(line.late && "font-semibold text-status-overdue-fg")}>{line.tail}</span>
        </>
      ) : null}
    </>
  );
}

/** The money: the total in tabular figures, then one plain-words line, right-aligned on every screen. */
function Money({ cents, line, struck }: { cents: number; line: MoneyLine; struck?: boolean }) {
  return (
    <span className="flex flex-col items-end gap-0.5 text-right">
      <Total cents={cents} struck={struck} />
      <MoneyWords line={line} />
    </span>
  );
}

function Total({ cents, struck }: { cents: number; struck?: boolean }) {
  return (
    <span
      className={cn(
        "rf-num text-[15px] font-semibold leading-tight tabular-nums",
        struck ? "text-faint-foreground line-through" : "text-foreground",
      )}
    >
      {formatCents(cents)}
    </span>
  );
}

function MoneyWords({ line }: { line: MoneyLine }) {
  if (!line.text) return null;
  return <span className={cn("rf-num max-w-28 text-[12.5px] leading-tight", MONEY_TONE[line.tone])}>{line.text}</span>;
}

export interface InvoiceCardData {
  id: string;
  number: number;
  customerName: string;
  status: string;
  createdAt: Date;
  dueDate: Date | null;
  paidAt: Date | null;
  totalCents: number;
  /** Refund-aware, from `refundAwareTotals`. */
  balanceCents: number;
  /**
   * Money handed back on it. `status` should then be the display status
   * (`invoiceDisplayStatus`), so a fully refunded one reads "Refunded".
   */
  refundedCents?: number;
}

export function InvoiceCard({
  invoice,
  now,
  className,
}: {
  invoice: InvoiceCardData;
  now: number;
  className?: string;
}) {
  const late = overdueLabel(invoice.dueDate, invoice.balanceCents, now);
  const overdue = invoice.status !== "VOID" && late !== null;
  const line = invoiceCardLine(invoice, now);
  const words = invoiceMoneyLine({ status: invoice.status, balanceCents: invoice.balanceCents, overdue, refundedCents: invoice.refundedCents });
  // A plain settled bill already says Paid twice (the chip and "Paid Nov 29"),
  // so under its total there is nothing more to add. A refunded one keeps it.
  // Nothing paid yet: the amount above is the amount due, so it is not printed twice.
  const money =
    invoice.status === "PAID" && words.tone === "paid" && !invoice.refundedCents
      ? { ...words, text: "" }
      : invoice.balanceCents === invoice.totalCents && words.text === `${formatCents(invoice.balanceCents)} due`
        ? { ...words, text: "due" }
        : words;

  return (
    <RecordCard
      href={`/invoices/${invoice.id}`}
      className={className}
      trailingClassName={MONEY_COLUMN}
      title={
        <span className={cn(invoice.status === "VOID" && "text-faint-foreground line-through")}>
          #{invoice.number} · {invoice.customerName}
        </span>
      }
      status={<InvoiceStatusBadge status={invoice.status} size="md" />}
      meta={
        <>
          <Dates line={line} />
          {overdue ? (
            <MetaChip tone="alert" icon={AlertCircle}>
              {late}
            </MetaChip>
          ) : null}
        </>
      }
      trailing={<Money cents={invoice.totalCents} line={money} struck={invoice.status === "VOID"} />}
    />
  );
}

export interface EstimateCardData {
  id: string;
  number: number;
  customerName: string;
  status: string;
  createdAt: Date;
  expiresAt: Date | null;
  approvedAt: Date | null;
  totalCents: number;
}

export function EstimateCard({ estimate, now }: { estimate: EstimateCardData; now: number }) {
  const line = estimateCardLine(estimate, now);
  const money = estimateMoneyLine(estimate.status);

  return (
    <RecordCard
      href={`/estimates/${estimate.id}`}
      trailingClassName={MONEY_COLUMN}
      title={
        <>
          #{estimate.number} · {estimate.customerName}
        </>
      }
      status={<EstimateStatusBadge status={estimate.status} size="md" />}
      meta={
        <>
          <Dates line={line} />
          {line.late ? (
            <MetaChip tone="alert" icon={AlertCircle}>
              Quote expired
            </MetaChip>
          ) : null}
        </>
      }
      trailing={<Money cents={estimate.totalCents} line={money} />}
    />
  );
}

const EACH_TIME: MoneyLine = { text: "each time", tone: "muted" };

export interface ScheduleCardData {
  id: string;
  name: string;
  customerName: string;
  cadence: string;
  nextRunAt: Date;
  active: boolean;
  due: boolean;
  autoSend: boolean;
  autoCharge: boolean;
  lastChargeError: string | null;
  invoiceCount: number;
  totalCents: number;
  state: { label: string; tone: StatusTone };
}

export function ScheduleCard({ schedule, now }: { schedule: ScheduleCardData; now: number }) {
  const line = scheduleCardLine(schedule, now);
  const auto = autoLabel(schedule.autoSend, schedule.autoCharge);

  return (
    <RecordCard
      href={`/invoices/recurring/${schedule.id}`}
      trailingClassName={MONEY_COLUMN}
      title={schedule.name}
      subtitle={schedule.customerName}
      status={
        <span className="flex flex-wrap gap-1">
          <StatusPill tone={schedule.state.tone} label={schedule.state.label} />
          {schedule.lastChargeError ? <StatusPill tone="danger" label="Charge failed" title={schedule.lastChargeError} /> : null}
        </span>
      }
      meta={
        <>
          <Dates line={line} />
          {auto ? <MetaChip>{auto}</MetaChip> : null}
          <MetaChip>{invoicesSoFar(schedule.invoiceCount)}</MetaChip>
        </>
      }
      trailing={<Money cents={schedule.totalCents} line={EACH_TIME} />}
    />
  );
}
