import * as React from "react";

import { cn } from "@/components/ui/cn";
import { ICONS } from "@/components/ui/icons";
import { IconVisual, InitialsVisual, MetaChip, RecordCard, RecordGrid } from "@/components/ui/record-card";
import { CallButton, CallButtonSpace } from "./call-button";
import { customerFacts, isPlaceholderName, primaryPhone } from "./customer-facts";

export type CustomerCardRow = {
  id: string;
  /** The person: "Elena Marquez". Falls back to the business name when blank. */
  name: string;
  businessName: string | null;
  email: string | null;
  phone: string | null;
  mobile: string | null;
  openRepairs: number;
  owedCents: number;
  lastVisit: Date | null;
};

/**
 * The Easy mode customer list: one row per person. Initials, name with the
 * business under it, how to reach them, and up to three facts in words, each
 * only when true.
 *
 * The row is one link to the customer. The phone's tap-to-call button is a
 * SIBLING of that link (never inside it: a link in a link is invalid and
 * ambiguous), parked over the space the card reserves on its right edge.
 */
export function CustomerCards({
  rows,
  now,
  timeZone,
}: {
  rows: CustomerCardRow[];
  now?: Date;
  /** The shop's time zone (Shop.timezone): "Last repair Sep 30" is the shop's calendar day. */
  timeZone?: string | null;
}) {
  return (
    <RecordGrid>
      {rows.map((row) => {
        const { value: phone } = primaryPhone(row);
        const facts = customerFacts({
          openRepairs: row.openRepairs,
          owedCents: row.owedCents,
          lastVisit: row.lastVisit,
          now,
          timeZone,
        });
        const title = row.name || row.businessName || "Unnamed customer";
        const business = row.name && row.businessName ? row.businessName : null;
        const email = row.email?.trim() || null;

        return (
          <li key={row.id} className="relative">
            <RecordCard
              href={`/customers/${row.id}`}
              visual={isPlaceholderName(title) ? <IconVisual icon={ICONS.customer} /> : <InitialsVisual name={title} />}
              title={title}
              subtitle={business ?? undefined}
              // The phone first (it never shortens), the email under it. On a phone
              // the email is left off when there is a number: the customer page has it.
              detail={
                phone || email ? (
                  <span className="flex min-w-0 flex-col">
                    {phone ? <span className="rf-num text-foreground">{phone}</span> : null}
                    {email ? <span className={cn("truncate", phone && "hidden @3xl:block")}>{email}</span> : null}
                  </span>
                ) : null
              }
              meta={
                facts.length > 0
                  ? facts.map((fact, index) => (
                      // One line on a phone: the third fact shows where there are columns.
                      <span key={fact.key} className={index > 1 ? "hidden @md:inline-flex" : "inline-flex"}>
                        <MetaChip tone={fact.tone}>{fact.label}</MetaChip>
                      </span>
                    ))
                  : null
              }
              // Reserves the right edge for the call button below.
              trailing={phone ? <CallButtonSpace /> : null}
              trailingClassName="@3xl:w-12"
            />
            {phone ? <CallButton phone={phone} who={title} /> : null}
          </li>
        );
      })}
    </RecordGrid>
  );
}
