import Link from "next/link";
import { ChevronRight, Smartphone, Usb } from "lucide-react";

import { overallStatus } from "@/lib/diagnostics/evaluate";
import { StatusPill } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { CHECK_TONE, OVERALL_WORD, deviceTitle } from "./diagnostic-meta";
import { RunDiagnostics } from "./run-diagnostics";

export type DiagnosticRow = {
  id: string;
  platform: string;
  make: string | null;
  model: string | null;
  batteryHealthPct: number | null;
  passCount: number;
  warnCount: number;
  failCount: number;
  unknownCount: number;
  /** Already formatted on the shop's clock. */
  when: string;
  by: string | null;
};

/**
 * The ticket's Diagnostics panel: every USB health check run on this repair's
 * phone from the counter PC app, newest first. Each row opens the full
 * report (/print/diagnostics/[id]), which is also the printable copy.
 *
 * Server component, no client state: the rows are links.
 */
export function DiagnosticsCard({
  rows,
  ticketId,
  ticketNumber,
  pcReady,
}: {
  rows: DiagnosticRow[];
  ticketId: string;
  ticketNumber: number;
  /** At least one PC is connected to this shop, so the steps can say "press Diagnose". */
  pcReady: boolean;
}) {
  return (
    <Card data-diagnostics-card="">
      <CardHeader
        icon={Usb}
        title="Phone diagnostics"
        description="Battery health, storage and more, read over USB."
        action={
          pcReady ? (
            <Link
              href="/settings/desktop"
              className="inline-flex min-h-10 items-center rounded-md px-2 text-label font-semibold text-accent-soft-foreground hover:underline pointer-coarse:min-h-11"
            >
              PC app
            </Link>
          ) : undefined
        }
      />
      <RunDiagnostics ticketId={ticketId} ticketNumber={ticketNumber} pcReady={pcReady} hasReports={rows.length > 0} />
      {rows.length === 0 ? null : (
        <ul className="divide-y divide-border border-t border-border">
          {rows.map((row) => {
            const overall = overallStatus({
              pass: row.passCount,
              warn: row.warnCount,
              fail: row.failCount,
              unknown: row.unknownCount,
            });
            return (
              <li key={row.id}>
                <Link
                  href={`/print/diagnostics/${row.id}`}
                  className="flex min-h-14 items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:outline-none"
                >
                  <Smartphone aria-hidden className="size-5 shrink-0 text-faint-foreground" />
                  <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="truncate text-[14px] font-semibold text-foreground">{deviceTitle(row)}</span>
                      <StatusPill tone={CHECK_TONE[overall]} label={OVERALL_WORD[overall]} size="sm" />
                    </span>
                    <span className="flex flex-wrap items-center gap-1.5">
                      {row.failCount > 0 ? <StatusPill tone="danger" label={`${row.failCount} fail`} size="sm" dot={false} /> : null}
                      {row.warnCount > 0 ? <StatusPill tone="active" label={`${row.warnCount} to check`} size="sm" dot={false} /> : null}
                      <StatusPill tone="success" label={`${row.passCount} pass`} size="sm" dot={false} />
                      {row.unknownCount > 0 ? <StatusPill tone="neutral" label={`${row.unknownCount} not read`} size="sm" dot={false} /> : null}
                      {row.batteryHealthPct !== null ? (
                        <span className="text-label text-muted-foreground">Battery {row.batteryHealthPct}%</span>
                      ) : null}
                    </span>
                    <span className="text-label text-muted-foreground">
                      {row.when}
                      {row.by ? ` · ${row.by}` : ""}
                    </span>
                  </span>
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-faint-foreground" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
