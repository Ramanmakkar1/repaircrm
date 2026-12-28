import Link from "next/link";
import { Mail, MessageSquare, Megaphone, Send, Timer } from "lucide-react";

import { StatusPill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { EmptyState } from "@/components/ui/empty-state";
import { ICONS } from "@/components/ui/icons";
import {
  IconVisual,
  MetaChip,
  RecordCard,
  RecordGrid,
} from "@/components/ui/record-card";
import { CampaignActiveStrip } from "./campaign-controls";
import { campaignCardParts, type CampaignFact } from "./card-meta";

export type CampaignCardRow = {
  id: string;
  name: string;
  trigger: string;
  delayDays: number;
  channel: string;
  active: boolean;
};

const FACT_ICON: Record<CampaignFact["key"], typeof Mail> = {
  channel: Mail,
  sent: Send,
  queued: Timer,
};

/**
 * The Easy-mode campaign list: one row each.
 *
 *   [ megaphone ]  Campaign name        ● Live   Email  12 sent   Sending on its own (on/off)
 *                  After a repair is finished · 14 days later
 *
 * The whole card opens the campaign. The on/off switch sits beside it (in
 * a strip under it on a phone) rather than inside the link (a switch inside a link is a switch
 * you cannot press without also navigating): The whole strip is the tap target, and the
 * Live / Paused word is on the card, so the state is never colour alone.
 */
export function CampaignCards({
  rows,
  stats,
}: {
  rows: CampaignCardRow[];
  stats: Map<string, { scheduled: number; sent: number }>;
}) {
  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-surface">
        <EmptyState
            className="py-8"
          icon={ICONS.marketing}
          title="Nothing in this view"
          hint="Every campaign is on one of the other tabs."
          action={
            <Button variant="outline" asChild>
              <Link href="/marketing">Show all campaigns</Link>
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <RecordGrid>
      {rows.map((campaign) => {
        const parts = campaignCardParts(
          campaign,
          stats.get(campaign.id) ?? { scheduled: 0, sent: 0 },
        );
        const channelIcon = campaign.channel === "SMS" ? MessageSquare : Mail;

        return (
          <li key={campaign.id} className="flex flex-col @3xl:flex-row @3xl:items-center">
            <RecordCard
              href={`/marketing/${campaign.id}`}
              className={cn("min-w-0 flex-1", !campaign.active && "text-muted-foreground")}
              visual={<IconVisual icon={Megaphone} />}
              title={campaign.name}
              subtitle={parts.subtitle}
              status={<StatusPill tone={campaign.active ? "success" : "neutral"} label={parts.statusLabel} />}
              meta={
                <>
                  {parts.facts.map((fact) => (
                    <MetaChip
                      key={fact.key}
                      icon={fact.key === "channel" ? channelIcon : FACT_ICON[fact.key]}
                    >
                      {fact.text}
                    </MetaChip>
                  ))}
                </>
              }
            />
            <CampaignActiveStrip
              campaignId={campaign.id}
              active={campaign.active}
              campaignName={campaign.name}
            />
          </li>
        );
      })}
    </RecordGrid>
  );
}
