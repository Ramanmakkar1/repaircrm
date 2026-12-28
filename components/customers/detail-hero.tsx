import * as React from "react";
import { Phone } from "lucide-react";

import { cn } from "@/components/ui/cn";
import { telHref } from "./customer-facts";

export type HeroFact = {
  label: string;
  value: React.ReactNode;
  /** `alert` is red money owed; `good` is credit on file. The words still carry the meaning. */
  tone?: "alert" | "good";
  /** A small control that belongs to this fact (for example "Add credit"). */
  action?: React.ReactNode;
};

/**
 * The top of a person's page in Easy mode (an enquiry), built like the customer
 * header (`CustomerHeader`) so the two sibling pages read the same: who they are
 * on the left (picture, name, the status in words and the email), their phone
 * as a 40px tap-to-call button on the right, then ONE row of actions under a
 * thin rule (`primary` first, `menu` beside it), then a few facts as plain
 * label/value pairs.
 *
 * One panel, no cards inside it, no coloured edge. The shell already provides
 * Back and Home above it, so there is no breadcrumb here.
 */
export function DetailHero({
  visual,
  title,
  subtitle,
  status,
  phone,
  contact,
  primary,
  menu,
  facts = [],
  className,
}: {
  /** InitialsVisual or IconVisual. */
  visual?: React.ReactNode;
  title: string;
  /** The business name, when there is one. */
  subtitle?: string | null;
  /** A StatusPill. Always carries its word. */
  status?: React.ReactNode;
  /** Dialled on tap. Nothing renders without one. */
  phone?: string | null;
  /** Anything else worth one tap beside the status (an email link). */
  contact?: React.ReactNode;
  /** The single filled button (or the row of actions it leads). */
  primary?: React.ReactNode;
  /** A "More" menu, beside the primary action. */
  menu?: React.ReactNode;
  facts?: HeroFact[];
  className?: string;
}) {
  return (
    <section className={cn("flex flex-col gap-4 sm:rounded-xl sm:border sm:border-border sm:bg-surface sm:p-5", className)}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
        <div className="flex min-w-0 items-center gap-4">
          {visual ? <span className="shrink-0">{visual}</span> : null}
          <div className="flex min-w-0 flex-col items-start gap-1">
            {/* 22px, 24px from sm: the same name size as the customer header. */}
            <h1 className="min-w-0 text-balance break-words text-[22px] font-semibold leading-tight tracking-tight sm:text-2xl">{title}</h1>
            {subtitle ? <p className="break-words text-[14px] leading-snug text-muted-foreground">{subtitle}</p> : null}
            {status || contact ? (
              <div className="flex min-w-0 max-w-full flex-wrap items-center gap-x-3 gap-y-1">
                {status}
                {contact}
              </div>
            ) : null}
          </div>
        </div>

        {phone ? (
          <div className="flex lg:shrink-0">
            <a
              href={telHref(phone)}
              data-touch-control
              aria-label={`Call ${phone}`}
              className="rf-num inline-flex h-10 max-w-full flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-accent-soft px-3.5 text-[15px] font-semibold text-accent-soft-foreground transition-colors hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:flex-none"
            >
              <Phone className="size-4 shrink-0" aria-hidden />
              <span className="truncate">{phone}</span>
            </a>
          </div>
        ) : null}
      </div>

      {primary || menu ? (
        // One row of ordinary buttons under a thin rule, like the customer header's; on a phone the first fills the row.
        <div className="flex flex-wrap items-center gap-2 sm:border-t sm:border-border sm:pt-4 max-sm:[&>*:first-child]:flex-1">
          {primary}
          {menu}
        </div>
      ) : null}

      {facts.length > 0 ? (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-t border-border pt-4 sm:grid-cols-3 lg:grid-cols-5">
          {facts.map((fact) => (
            <div key={fact.label} className="flex min-w-0 flex-col gap-0.5">
              <dt className="text-[13px] text-muted-foreground">{fact.label}</dt>
              <dd
                className={cn(
                  "rf-num min-w-0 text-[17px] font-semibold leading-snug",
                  fact.tone === "alert" && "text-status-overdue-fg",
                  fact.tone === "good" && "text-status-resolved-fg",
                )}
              >
                {fact.value}
              </dd>
              {fact.action ? <div className="pt-1">{fact.action}</div> : null}
            </div>
          ))}
        </dl>
      ) : null}
    </section>
  );
}
