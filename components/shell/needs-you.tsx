"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, ChevronRight } from "lucide-react";
import { countLabel, needsYouLabel, waitingItems, type AttentionItem } from "@/components/counter/attention";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/components/ui/cn";
import { useAttention } from "./attention-provider";
import { ArtIcon } from "@/components/ui/art";

/**
 * The bell in the controls row: one number for everything waiting on a
 * person, and one tap to a sheet that says what it is. The number is a word
 * on the button (never only a red dot), and the bell itself never moves, so a
 * person learns where to look.
 */
export function NeedsYouButton({ showOverview = true }: { showOverview?: boolean }) {
  const attention = useAttention();
  const [open, setOpen] = React.useState(false);
  const total = attention?.total ?? 0;
  const refresh = attention?.refresh;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          refresh?.();
        }}
        aria-label={needsYouLabel(total)}
        aria-haspopup="dialog"
        className="relative flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <Bell className="size-5" aria-hidden />
        {/* The number sits on the bell, so the button stays one 48px square on a 320px phone. */}
        {total > 0 ? <CountPill count={total} className="absolute -right-1.5 -top-1.5 ring-2 ring-surface" /> : null}
      </button>
      <NeedsYouSheet open={open} onOpenChange={setOpen} items={attention?.items ?? []} loaded={attention?.loaded ?? false} showOverview={showOverview} />
    </>
  );
}

/**
 * The bell's number: small, calm blue, never alarm-red. Red is kept for things
 * that are actually late, and it says so in words where it shows.
 */
export function CountPill({ count, className }: { count: number; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex min-w-5 items-center justify-center rounded-full bg-accent px-1.5 py-0.5 text-caption font-semibold leading-none tabular-nums text-accent-foreground",
        className,
      )}
    >
      {countLabel(count)}
    </span>
  );
}

export function NeedsYouSheet({
  open,
  onOpenChange,
  items,
  loaded,
  showOverview = true,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: readonly AttentionItem[];
  loaded: boolean;
  showOverview?: boolean;
}) {
  const waiting = waitingItems(items);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(88dvh,720px)] max-w-lg flex-col gap-4 p-5 sm:p-6">
        <div className="flex flex-col gap-1 pr-12">
          <DialogTitle className="text-heading font-semibold">Needs you</DialogTitle>
          <DialogDescription className="text-body">
            {waiting.length > 0 ? "Tap one to open the list." : loaded ? "Nothing is waiting. Nice work." : "Checking the shop…"}
          </DialogDescription>
        </div>
        {waiting.length > 0 ? (
          <ul className="-mx-1 flex min-h-0 flex-col gap-2 overflow-y-auto px-1">
            {waiting.map((item) => (
              <li key={item.key}>
                <Link
                  href={item.href}
                  onClick={() => onOpenChange(false)}
                  className="flex min-h-[4.5rem] items-center gap-4 rounded-2xl border border-border bg-surface p-3 transition-colors hover:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <ArtIcon art={item.photo} size="xl" className="size-14 rounded-2xl [&>svg]:size-7" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-lead font-semibold leading-tight text-foreground">{item.label}</span>
                    <span className="text-[14px] leading-snug text-muted-foreground">{item.hint}</span>
                  </span>
                  <span className="text-lead font-semibold tabular-nums text-foreground">{countLabel(item.count)}</span>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        ) : loaded ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-8 text-center">
            <ArtIcon art="toolbox" size="2xl" />
            <p className="text-lead font-semibold">All clear</p>
            <p className="text-body text-muted-foreground">Nothing ready, late or unanswered right now.</p>
          </div>
        ) : null}
        {showOverview ? (
          <Link
            href="/dashboard"
            onClick={() => onOpenChange(false)}
            className="flex min-h-12 items-center justify-center rounded-md border border-border-strong bg-surface px-4 text-body font-semibold text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Open Shop overview
          </Link>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
