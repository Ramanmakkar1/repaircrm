"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { StatusPill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InitialsVisual } from "@/components/ui/record-card";
import { NavGroup, NavRow } from "@/components/ui/nav-rows";
import type { HubLine } from "./hub-status";
import type { SettingsGroup, SettingsPage, SettingsPanel } from "./settings-panels";
import { IconChip } from "@/components/ui/chip";

/**
 * Settings in Easy mode: every area at once, as rows under five plain headings
 * (Shop, People, Money, Connections, System), each with how it is set now at
 * the end of its row. One tap opens an area; "All settings" comes back. Nothing
 * is hidden behind a second row that only appears after a first choice.
 *
 * Rows are links to `/settings?tab=…`, so a long-press opens one in a new tab
 * and every old `?tab=` bookmark still lands on its panel. The settings shell
 * takes a plain click and swaps the panel on the client (no server round trip).
 */
export function SettingsHub({
  groups,
  pages = [],
  lines,
  me,
}: {
  groups: SettingsGroup[];
  /** Settings on pages of their own (PC app, Parts suppliers), shown in their group. */
  pages?: SettingsPage[];
  lines: Record<string, HubLine>;
  /** The signed-in person's name: My profile shows their initials, not a stock photo. */
  me?: string;
}) {
  const last = groups.length - 1;
  const pagesFor = (group: SettingsGroup, index: number) =>
    pages.filter((page) =>
      // Unlabelled (staff) or a group this role does not have: the last group takes it.
      !group.label
        ? true
        : page.group === group.label || (index === last && !groups.some((g) => g.label === page.group)),
    );
  return (
    <nav aria-label="Settings areas" className="flex flex-col gap-6">
      {groups.map((group, index) => (
        <NavGroup key={group.label || "all"} id={`hub-${group.label}`} label={group.label || undefined}>
          {group.items.map((panel) => {
            const line = lines[panel.value];
            return (
              <NavRow
                key={panel.value}
                href={`/settings?tab=${panel.value}`}
                scroll={false}
                data-hub-tile={panel.value}
                icon={panel.icon}
                visual={panel.value === "profile" && me ? <InitialsVisual name={me} className="size-7 text-[11px]" /> : undefined}
                title={panel.label}
                detail={line?.detail ?? panel.blurb}
                trailing={line?.state ? <StatusPill tone={line.state.tone} label={line.state.label} /> : undefined}
              />
            );
          })}
          {pagesFor(group, index).map((page) => (
            <NavRow key={page.href} href={page.href} data-hub-tile={page.href} icon={page.icon} title={page.label} detail={page.blurb} />
          ))}
        </NavGroup>
      ))}
    </nav>
  );
}

/**
 * The top of an open area: an "All settings" button back to the hub, the area's
 * name and its one line. The shell's own Back still goes where it always did.
 */
export function PanelHeading({
  panel,
  onBack,
}: {
  panel: SettingsPanel;
  onBack: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
      <Button asChild variant="outline" className="w-fit shrink-0">
        <Link
          href="/settings"
          scroll={false}
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
            event.preventDefault();
            onBack();
          }}
        >
          <ArrowLeft aria-hidden /> All settings
        </Link>
      </Button>
      <div className="flex min-w-0 items-center gap-3">
        <IconChip icon={panel.icon} size="lg" tone="accent" />
        <div className="min-w-0">
          <h1 className="text-title font-semibold leading-tight tracking-tight text-foreground">{panel.label}</h1>
          <p className="text-[14px] leading-snug text-muted-foreground">{panel.blurb}</p>
        </div>
      </div>
    </div>
  );
}
