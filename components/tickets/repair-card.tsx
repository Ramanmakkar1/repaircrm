import * as React from "react";
import { Clock, MessageCircle, Package } from "lucide-react";

import { cn } from "@/components/ui/cn";
import { MetaChip, RecordCard } from "@/components/ui/record-card";
import { STATUS_TONE, StatusPill, normalizeStatus } from "@/components/ui/badge";
import { DeviceVisual } from "@/components/dashboard/device-visual";
import { initials } from "@/components/customers/format";
import type { ChecklistProgress } from "@/lib/checklist";
import { customerLabel } from "./ticket-meta";
import {
  deviceName,
  pickIntakePhotoId,
  repairChips,
  repairSubtitle,
  type RepairFactKind,
} from "./repair-card-facts";

/**
 * One repair as one tappable row: the same row on the Repairs list and on
 * the dashboard, so a job looks the same wherever you meet it.
 *
 *   [ device ]  #1008 · Owen Fitzgerald          ● In Progress   Overdue 2d   (MW)
 *               ThinkPad T14 - pop-ups and ads
 *
 * On a phone the status and facts drop under the title. The word is always
 * shown (colour only backs it up), and there is no coloured stripe on the edge.
 */
export type RepairCardData = {
  id: string;
  number: number;
  subject: string;
  status: string;
  priority?: string | null;
  dueDate?: Date | null;
  customer: { firstName: string; lastName: string; businessName?: string | null };
  assignedTo?: { name: string } | null;
  asset?: { type: string; make?: string | null; model?: string | null } | null;
  /** Image attachments, oldest first; the intake photo is picked from these. */
  attachments?: { id: string; fileName: string }[];
  /** Only the part orders still outstanding. */
  partOrders?: { status: string }[];
  checklist?: ChecklistProgress | null;
  depositCents?: number | null;
  needsReply?: boolean;
};

const FACT_ICON: Partial<Record<RepairFactKind, typeof Package>> = {
  parts: Package,
  reply: MessageCircle,
};

export function RepairCard({
  repair,
  now,
  timeZone,
  className,
}: {
  repair: RepairCardData;
  /** One request-time clock, so every card in a render agrees on "now". */
  now: number;
  /** The shop's time zone (Shop.timezone): "Due Oct 12" is the shop's date, not the server's. */
  timeZone?: string | null;
  className?: string;
}) {
  const device = deviceName(repair.asset);
  const chips = repairChips(repair, now, timeZone);
  const tech = repair.assignedTo?.name ?? null;
  const customer = customerLabel(repair.customer);

  return (
    <RecordCard
      href={`/tickets/${repair.id}`}
      className={className}
      visual={<DeviceVisual label={device ?? repair.subject} type={repair.asset?.type ?? ""} photoId={pickIntakePhotoId(repair.attachments)} />}
      title={`#${repair.number} · ${customer}`}
      subtitle={repairSubtitle(repair.subject, device)}
      status={<StatusPill tone={STATUS_TONE[normalizeStatus(repair.status)]} label={repair.status} />}
      meta={
        <>
          {chips.due ? (
            <MetaChip icon={Clock} tone={chips.due.alert ? "alert" : "neutral"}>
              {chips.due.label}
            </MetaChip>
          ) : null}
          {chips.shown.map((fact) => (
            <MetaChip key={fact.kind} icon={FACT_ICON[fact.kind]} tone={fact.alert ? "alert" : "neutral"}>
              {fact.label}
            </MetaChip>
          ))}
          {chips.more ? (
            <span title={chips.more.detail}>
              <MetaChip>{chips.more.label}</MetaChip>
            </span>
          ) : null}
        </>
      }
      trailing={<TechMark tech={tech} className="size-8 text-xs" />}
      trailingClassName="@3xl:w-8"
    />
  );
}

/** The assigned person as small initials in a soft circle; a dashed "?" when nobody has it. */
function TechMark({ tech, className }: { tech: string | null; className?: string }) {
  return tech ? (
    <span title={tech} className={cn("flex shrink-0 items-center justify-center rounded-full bg-avatar font-semibold text-muted-foreground", className)}>
      <span aria-hidden>{initials(tech)}</span>
      <span className="sr-only">Assigned to {tech}</span>
    </span>
  ) : (
    <span title="Unassigned" className={cn("flex shrink-0 items-center justify-center rounded-full border border-dashed border-border-strong font-semibold text-muted-foreground", className)}>
      <span aria-hidden>?</span>
      <span className="sr-only">Unassigned</span>
    </span>
  );
}
