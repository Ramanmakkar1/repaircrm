import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Package } from "lucide-react";

import { cn } from "@/components/ui/cn";
import { IconVisual } from "@/components/ui/record-card";

export type PurchaseOrderFact = { label: string; value: React.ReactNode };

/**
 * The top of a purchase order in Easy mode: a big title, its status in words,
 * who it is from, ONE line that says where it is ("0 of 7 arrived · due Oct 4",
 * or "Late · ..." in words), what it costs, and the single next step as one big
 * black button with the other buttons beside it.
 *
 * Facts (account number, who raised it...) are optional here: the order page
 * shows them once, at the bottom, rather than as a strip of tiny columns.
 */
export function PurchaseOrderHeader({
  back,
  title,
  status,
  id,
  subtitle,
  supplier,
  progress,
  total,
  facts = [],
  actions,
}: {
  /** An in-page back link. Easy mode leaves it out: the top bar already has Back. */
  back?: { label: string; href: string };
  title: string;
  /** A StatusPill. */
  status: React.ReactNode;
  /** A CopyableId, or anything else that identifies the order. */
  id?: React.ReactNode;
  subtitle?: string;
  /** "From Meridian Component Group", usually a link to the supplier. */
  supplier?: React.ReactNode;
  /** Where the order is, in one line. `late` makes it say so in bold. */
  progress?: { text: string; late: boolean };
  /** The formatted order total. */
  total: string;
  facts?: PurchaseOrderFact[];
  /** The buttons. The next step comes first and is the only black one. */
  actions: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3">
      {back ? (
        <Link
          href={back.href}
          data-touch-control
          className="inline-flex min-h-10 w-fit items-center gap-2 rounded-lg pr-3 text-[14px] font-semibold pointer-coarse:min-h-12 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft aria-hidden className="size-4 shrink-0" />
          {back.label}
        </Link>
      ) : null}

      <section className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
          <div className="flex min-w-0 items-start gap-4">
            <IconVisual icon={Package} className="hidden sm:flex" />
            <div className="flex min-w-0 flex-col gap-1.5">
              <h1 className="text-balance text-title font-semibold leading-tight tracking-tight">{title}</h1>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0">
                {status}
                {supplier ? <div className="text-[14px] text-muted-foreground">{supplier}</div> : null}
              </div>
              {progress ? (
                <p className={cn("text-[14px] leading-snug", progress.late ? "font-semibold text-destructive" : "text-foreground")}>
                  {progress.text}
                </p>
              ) : null}
              {subtitle || id ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  {subtitle ? <p className="text-[14px] text-muted-foreground">{subtitle}</p> : null}
                  {id}
                </div>
              ) : null}
            </div>
          </div>
          <div className="flex flex-col sm:items-end">
            <span className="rf-num text-title font-semibold leading-tight tabular-nums">{total}</span>
            <span className="text-[13px] text-muted-foreground">order total</span>
          </div>
        </div>

        {/* Phone: the buttons grow to fill each row, so a wrapped one is a full row. */}
        <div className="flex flex-wrap items-center gap-2 max-sm:[&>*]:flex-auto">{actions}</div>

        {facts.length > 0 ? (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-4 border-t border-border pt-4 sm:grid-cols-3 xl:grid-cols-6">
            {facts.map((fact) => (
              <div key={fact.label} className="flex min-w-0 flex-col gap-1">
                <dt className="text-[13px] text-muted-foreground">{fact.label}</dt>
                <dd className="min-w-0 break-words text-[14px] font-medium text-foreground">{fact.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </section>
    </div>
  );
}
