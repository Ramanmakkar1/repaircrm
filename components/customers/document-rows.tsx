import * as React from "react";
import Link from "next/link";
import { AlertCircle } from "lucide-react";

import { calcTotals, formatCents } from "@/lib/money";
import { EstimateStatusBadge, InvoiceStatusBadge } from "@/components/billing/status-badge";
import { estimateCardLine, estimateMoneyLine, type CardLine, type MoneyLine, type MoneyTone } from "@/components/billing/record-format";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { ICONS } from "@/components/ui/icons";
import { MetaChip, RecordCard, RecordGrid } from "@/components/ui/record-card";
import { invoiceRowFigures, type InvoiceRowInput } from "./customer-screen";

export type CustomerInvoiceRow = InvoiceRowInput & { id: string; number: number };

export type CustomerEstimateRow = {
  id: string;
  number: number;
  status: string;
  taxRateBps: number;
  createdAt: Date;
  expiresAt: Date | null;
  approvedAt: Date | null;
  lines: { quantity: number; unitPriceCents: number; taxable: boolean }[];
};

const MONEY_TONE: Record<MoneyTone, string> = {
  owed: "text-foreground",
  overdue: "text-status-overdue-fg",
  paid: "text-status-resolved-fg",
  muted: "text-muted-foreground",
};

/** "Raised Sep 18 · due Oct 2", the due part in the alert colour once it is late. */
function Line({ line }: { line: CardLine }) {
  return (
    <>
      {line.lead}
      {line.tail ? (
        <>
          {/* A non-breaking space keeps the dot with the word before it when the line wraps. */}
          {" · "}
          <span className={cn(line.late && "font-semibold text-status-overdue-fg")}>{line.tail}</span>
        </>
      ) : null}
    </>
  );
}

/** The total, then the balance in words ("$27.05 due", "Paid"), right-aligned on every screen. */
function Money({ cents, money, struck }: { cents: number; money: MoneyLine; struck?: boolean }) {
  return (
    <span className="flex flex-col items-end gap-0.5 text-right">
      <span className={cn("rf-num text-[15px] font-semibold leading-tight tabular-nums", struck ? "text-faint-foreground line-through" : "text-foreground")}>
        {formatCents(cents)}
      </span>
      {money.text ? <span className={cn("rf-num text-[12.5px] leading-tight", MONEY_TONE[money.tone])}>{money.text}</span> : null}
    </span>
  );
}

const DATES = "text-[13px] leading-snug text-muted-foreground";
/** The same money column as the Invoices list. */
const MONEY_COLUMN = "max-w-[45%] @3xl:w-32 @3xl:max-w-none";

export function InvoiceRow({ invoice, now }: { invoice: CustomerInvoiceRow; now: number }) {
  const figures = invoiceRowFigures(invoice, now);
  const voided = invoice.status === "VOID";
  // "Paid" (or "Voided") already sits under the amount in words, so the status chip would only say it a second time.
  const chipRepeatsWords = (figures.status === "PAID" && figures.money.tone === "paid") || voided;

  return (
    <RecordCard
      href={`/invoices/${invoice.id}`}
      trailingClassName={MONEY_COLUMN}
      title={<span className={cn(voided && "text-faint-foreground line-through")}>Invoice #{invoice.number}</span>}
      status={chipRepeatsWords ? null : <InvoiceStatusBadge status={figures.status} size="md" />}
      meta={
        <>
          <span className={DATES}>
            <Line line={figures.line} />
          </span>
          {figures.overdue ? (
            <MetaChip tone="alert" icon={AlertCircle}>
              {figures.overdue}
            </MetaChip>
          ) : null}
        </>
      }
      trailing={<Money cents={figures.totalCents} money={figures.money} struck={voided} />}
    />
  );
}

export function EstimateRow({ estimate, now }: { estimate: CustomerEstimateRow; now: number }) {
  const { totalCents } = calcTotals(estimate.lines, estimate.taxRateBps);
  const line = estimateCardLine(estimate, now);
  const money = estimateMoneyLine(estimate.status);

  return (
    <RecordCard
      href={`/estimates/${estimate.id}`}
      trailingClassName={MONEY_COLUMN}
      title={`Quote #${estimate.number}`}
      status={<EstimateStatusBadge status={estimate.status} size="md" />}
      meta={
        <>
          <span className={DATES}>
            <Line line={line} />
          </span>
          {line.late ? (
            <MetaChip tone="alert" icon={AlertCircle}>
              Quote expired
            </MetaChip>
          ) : null}
        </>
      }
      trailing={<Money cents={totalCents} money={money} />}
    />
  );
}

function Group({ title, count, children }: { title: string; count?: number; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 text-[15px] font-semibold">
        {title}
        {count ? (
          <span className="rf-num min-w-5 rounded-full bg-surface-hover px-1.5 py-px text-center text-[12px] font-semibold tabular-nums text-muted-foreground">
            {count}
          </span>
        ) : null}
      </h2>
      {children}
    </section>
  );
}

/**
 * The Invoices section: what the customer has been billed, newest first, each
 * with its balance in words. Their estimates (quotes) sit under it as a second
 * group, so nothing the old screen showed has gone.
 */
export function CustomerInvoices({
  customerId,
  invoices,
  invoiceTotal,
  estimates,
  estimateTotal,
  now,
}: {
  customerId: string;
  invoices: CustomerInvoiceRow[];
  invoiceTotal: number;
  estimates: CustomerEstimateRow[];
  estimateTotal: number;
  now: number;
}) {
  return (
    <div className="flex flex-col gap-6">
      {invoices.length > 0 ? (
        <Group title="Invoices" count={invoiceTotal}>
          <RecordGrid>
            {invoices.map((invoice) => (
              <li key={invoice.id}>
                <InvoiceRow invoice={invoice} now={now} />
              </li>
            ))}
          </RecordGrid>
          {invoiceTotal > invoices.length ? (
            <Button variant="outline" className="w-full sm:w-auto sm:self-start" asChild>
              <Link href={`/invoices?customerId=${customerId}`}>See all {invoiceTotal} invoices</Link>
            </Button>
          ) : null}
        </Group>
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border-strong px-6 py-10 text-center">
          <ICONS.invoice className="size-8 text-faint-foreground" strokeWidth={1.4} aria-hidden />
          <div className="flex max-w-sm flex-col gap-1">
            <p className="text-[15px] font-semibold">No invoices yet</p>
            <p className="text-[14px] text-muted-foreground">Bills for this customer will show here with what is still owed.</p>
          </div>
          <Button asChild>
            <Link href={`/invoices/new?customerId=${customerId}`}>
              <ICONS.invoice className="size-4" aria-hidden />
              New invoice
            </Link>
          </Button>
        </div>
      )}

      {estimates.length > 0 ? (
        <Group title="Quotes" count={estimateTotal}>
          <RecordGrid>
            {estimates.map((estimate) => (
              <li key={estimate.id}>
                <EstimateRow estimate={estimate} now={now} />
              </li>
            ))}
          </RecordGrid>
          {estimateTotal > estimates.length ? (
            <Button variant="outline" className="w-full sm:w-auto sm:self-start" asChild>
              <Link href={`/estimates?customerId=${customerId}`}>See all {estimateTotal} quotes</Link>
            </Button>
          ) : null}
        </Group>
      ) : null}
    </div>
  );
}
