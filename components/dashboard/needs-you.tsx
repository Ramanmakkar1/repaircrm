import Link from "next/link";
import { CircleCheck, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ShortLabel } from "@/components/ui/page-header";
import { MetaChip } from "@/components/ui/record-card";
import type { NeedsYouRow } from "@/lib/dashboard/logic";
import { SectionTitle } from "./panel";
import { RowVisual } from "./thumbs";

/**
 * "Needs you now": the few things most worth doing right now, ranked, each one
 * a picture, one plain sentence and ONE button (outline: a list of these is
 * not a wall of blue, and Collect payments stays the one filled button). When there is nothing, a
 * calm "all caught up" with the next sensible action. `candidates` is every
 * different thing that needs you (a repair counts once), so "N more can wait"
 * is the true number left off the list.
 */
export function NeedsYouSection({ rows, candidates }: { rows: readonly NeedsYouRow[]; candidates: number }) {
  const hidden = Math.max(0, candidates - rows.length);
  return (
    // id="needs-you": other screens (a notification, a bookmark) can link straight to /dashboard#needs-you.
    <section id="needs-you" aria-labelledby="needs-title" className="scroll-mt-24">
      <SectionTitle
        id="needs-title"
        title="Needs you now"
        hint={rows.length === 0 ? undefined : hidden > 0 ? `The ${rows.length} that matter most. ${hidden} more can wait.` : "In the order to do them."}
      />
      {rows.length === 0 ? <AllCaughtUp /> : <NeedsYouList rows={rows} />}
    </section>
  );
}

export function NeedsYouList({ rows }: { rows: readonly NeedsYouRow[] }) {
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
      {rows.map((row) => (
        <li key={row.key} className="grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3 sm:grid-cols-[2.75rem_minmax(0,1fr)_auto]">
          <RowVisual visual={row.visual} className="size-11" />
          <div className="flex min-w-0 flex-col items-start gap-0.5">
            <MetaChip>{row.tag}</MetaChip>
            <p className="text-sm font-medium leading-snug">{row.sentence}</p>
          </div>
          <Button asChild size="xl" variant="outline" className="max-sm:px-3.5 sm:min-w-20">
            {row.action.call ? <a href={row.action.href}>{row.action.label}</a> : <Link href={row.action.href}>{row.action.label === "Take payment" ? <ShortLabel short="Payment">Take payment</ShortLabel> : row.action.label}</Link>}
          </Button>
        </li>
      ))}
    </ul>
  );
}

export function AllCaughtUp() {
  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-border bg-surface px-5 py-5 text-center sm:flex-row sm:text-left">
      <CircleCheck aria-hidden className="size-7 shrink-0 text-status-resolved-fg" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-body font-semibold">You are all caught up</p>
        <p className="text-sm text-muted-foreground">Nothing is late, waiting for a reply, unpaid or running out. A good moment to check in the next device.</p>
      </div>
      <Button asChild size="xl" variant="outline">
        <Link href="/tickets/new">
          <Plus aria-hidden />
          New repair
        </Link>
      </Button>
    </div>
  );
}
