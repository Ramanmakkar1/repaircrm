import Link from "next/link";

import { cn } from "@/components/ui/cn";
import { StatusPill } from "@/components/ui/badge";
import { InitialsVisual } from "@/components/ui/record-card";
import type { ConversationRow } from "@/lib/inbox/data";
import { formatInZone, shortDateIn, zonedCalendarDays } from "@/lib/shop-time";

/** "2:15 PM" today, "Oct 3" before that, on the shop's clock. */
export function messageTime(at: Date, now: number, zone: string): string {
  return zonedCalendarDays(at, now, zone) === 0 ? formatInZone(at, "h:mm a", zone) : shortDateIn(at, now, zone);
}

export function needsReplyWords(count: number): string {
  return count > 1 ? `Needs reply on ${count} repairs` : "Needs reply";
}

/** The conversations, newest message first. The whole row is the link. */
export function ConversationList({
  rows,
  openKey,
  hrefFor,
  now,
  zone,
}: {
  rows: ConversationRow[];
  openKey: string | null;
  hrefFor: (key: string) => string;
  now: number;
  zone: string;
}) {
  return (
    <ul className="divide-y divide-border">
      {rows.map((row) => {
        const open = row.key === openKey;
        return (
          <li key={row.key}>
            <Link
              href={hrefFor(row.key)}
              aria-current={open ? "true" : undefined}
              data-touch-control
              className={cn(
                "flex min-h-[76px] items-start gap-3 px-4 py-3 transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                open && "bg-surface-hover",
              )}
            >
              <InitialsVisual name={row.name} className="size-10 shrink-0 text-[13px]" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate text-[15px] font-semibold text-foreground">{row.name}</span>
                  <time dateTime={row.at.toISOString()} className="rf-num shrink-0 text-[12.5px] text-muted-foreground">
                    {messageTime(row.at, now, zone)}
                  </time>
                </span>
                <span className="line-clamp-2 text-[13.5px] leading-snug text-muted-foreground [overflow-wrap:anywhere]">
                  {row.preview === null ? "The customer wrote in" : `${row.fromShop ? "You: " : ""}${row.preview}`}
                </span>
                <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-muted-foreground">
                  {row.needsReply > 0 ? <StatusPill size="sm" tone="active" label={needsReplyWords(row.needsReply)} /> : null}
                  {row.enquiry ? <StatusPill size="sm" tone="neutral" label={`${row.enquiry} enquiry`} /> : null}
                  <span>{row.fromShop && row.via === "Repair page" ? "Update" : row.via}</span>
                  {row.repairNumber === null ? null : <span className="rf-num">Repair #{row.repairNumber}</span>}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
