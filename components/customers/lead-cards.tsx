import * as React from "react";

import { StatusPill } from "@/components/ui/badge";
import { InitialsVisual, MetaChip, RecordCard, RecordGrid } from "@/components/ui/record-card";
import { LEAD_STATUS_META, asLeadStatus, messagePreview } from "@/components/leads/lead-meta";
import { CallButton, CallButtonSpace } from "./call-button";
import { leadFacts } from "./lead-facts";

export type LeadCardRow = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  source: string | null;
  message: string | null;
  status: string;
  createdAt: Date;
  customerId: string | null;
  ticketId: string | null;
};

/**
 * The Easy mode enquiries list: one row per enquiry, built like the customer
 * rows. Name with the phone (or email) under it, what they asked, the status in
 * words (New, Contacted, Converted, Closed) and up to three facts. The phone's tap-to-call button is a sibling of the card link,
 * never inside it.
 */
export function LeadCards({ rows, now, zone }: { rows: LeadCardRow[]; now?: Date; /** The shop's time zone, for dates. */ zone?: string }) {
  return (
    <RecordGrid>
      {rows.map((lead) => {
        const meta = LEAD_STATUS_META[asLeadStatus(lead.status)];
        const reach = lead.phone?.trim() || lead.email?.trim() || null;
        const ask = lead.message ? messagePreview(lead.message, 90) : null;
        const phone = lead.phone?.trim() || null;

        return (
          <li key={lead.id} className="relative">
            <RecordCard
              href={`/leads/${lead.id}`}
              visual={<InitialsVisual name={lead.name} />}
              title={lead.name}
              subtitle={reach ?? undefined}
              detail={ask ? <span className="line-clamp-2">{ask}</span> : null}
              status={<StatusPill tone={meta.tone} label={meta.label} />}
              meta={leadFacts({ ...lead, now, zone }).map((fact) => (
                <MetaChip key={fact}>{fact}</MetaChip>
              ))}
              trailing={phone ? <CallButtonSpace /> : null}
              trailingClassName="@3xl:w-12"
            />
            {phone ? <CallButton phone={phone} who={lead.name} /> : null}
          </li>
        );
      })}
    </RecordGrid>
  );
}
