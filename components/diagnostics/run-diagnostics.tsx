"use client";

import * as React from "react";
import Link from "next/link";
import { Cable, Settings2 } from "lucide-react";

import { Button } from "@/components/ui/button";

/** The one call of the desktop app's bridge this screen uses (desktop/src/shared/shell-ipc.ts). */
type DesktopBridge = { isDesktop?: boolean; diagnosePhone?: (ticketId?: string) => Promise<void> };

function desktopBridge(): DesktopBridge | null {
  if (typeof window === "undefined") return null;
  const bridge = (window as unknown as { repairsHelperDesktop?: DesktopBridge }).repairsHelperDesktop;
  return bridge?.isDesktop && typeof bridge.diagnosePhone === "function" ? bridge : null;
}

const noSubscribe = () => () => {};

/**
 * "Run phone diagnostics" on a repair. Three cases, one block:
 *
 * - Inside the Repairs helper PC app: one button that opens the PC app's
 *   diagnostics window straight on this repair.
 * - A PC is connected to the shop: the three steps at the counter PC.
 * - No PC yet: what diagnostics does, and one way to set it up.
 */
export function RunDiagnostics({
  ticketId,
  ticketNumber,
  pcReady,
  hasReports,
}: {
  ticketId: string;
  ticketNumber: number;
  /** At least one PC is connected to this shop (Settings → PC app). */
  pcReady: boolean;
  hasReports: boolean;
}) {
  // The bridge never appears or goes away while a page is open, so there is
  // nothing to subscribe to; the server render (and the first paint) is "not in the app".
  const inApp = React.useSyncExternalStore(noSubscribe, () => desktopBridge() !== null, () => false);
  const [opening, setOpening] = React.useState(false);

  if (inApp) {
    return (
      <div data-run-diagnostics="app" className="flex flex-col gap-2 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[14px] leading-relaxed text-muted-foreground">
          Plug the phone into this PC with its USB cable, then run the check.
        </p>
        <Button
          type="button"
          variant="outline"
          className="shrink-0"
          disabled={opening}
          onClick={async () => {
            setOpening(true);
            try {
              await desktopBridge()?.diagnosePhone?.(ticketId);
            } finally {
              setOpening(false);
            }
          }}
        >
          <Cable aria-hidden /> {hasReports ? "Run again" : "Run phone diagnostics"}
        </Button>
      </div>
    );
  }

  if (!pcReady) {
    return (
      <div data-run-diagnostics="setup" className="flex flex-col gap-3 px-4 py-4">
        <div className="flex flex-col gap-1">
          <p className="text-[15px] font-semibold text-foreground">Run phone diagnostics</p>
          <p className="text-[14px] leading-relaxed text-muted-foreground">
            Check battery health, storage and more by plugging the phone into a Windows PC with the Repairs helper PC app.
            The report is saved on this repair.
          </p>
        </div>
        <Button asChild variant="outline" className="w-full sm:w-fit">
          <Link href="/settings/desktop">
            <Settings2 aria-hidden /> Set up the PC app
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div data-run-diagnostics="steps" className="flex flex-col gap-2 px-4 py-4">
      <p className="text-[15px] font-semibold text-foreground">{hasReports ? "Run it again" : "Run phone diagnostics"}</p>
      <ol className="flex list-decimal flex-col gap-1 pl-5 text-[14px] leading-relaxed text-muted-foreground">
        <li>Plug the phone into the counter PC with its USB cable.</li>
        <li>In the Repairs helper PC app, press Diagnose.</li>
        <li>Pick repair #{ticketNumber}. The report shows up here.</li>
      </ol>
    </div>
  );
}
