"use client";

import * as React from "react";
import { WifiOff } from "lucide-react";

import { holdSavesWhileOffline } from "@/lib/hold-offline";

function subscribe(changed: () => void) {
  window.addEventListener("online", changed);
  window.addEventListener("offline", changed);
  return () => {
    window.removeEventListener("online", changed);
    window.removeEventListener("offline", changed);
  };
}

/**
 * Under the top bar while the device has no connection. A screen opened before
 * the connection dropped still looks normal, so without this nobody could tell
 * that it is old, or why a save is still waiting (lib/hold-offline.ts).
 *
 * The live region is always in the page, so a screen reader announces the words
 * when they arrive.
 */
export function OfflineBar() {
  const online = React.useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  React.useEffect(() => holdSavesWhileOffline(), []);
  return (
    <div role="status" className="shrink-0 print:hidden">
      {online ? null : (
        <p data-offline-bar="" className="flex items-center justify-center gap-2 border-b border-border bg-status-in-progress-bg px-4 py-2.5 text-label font-semibold text-status-in-progress-fg">
          <WifiOff aria-hidden className="size-4 shrink-0" />
          No internet. Keep this open to save.
        </p>
      )}
    </div>
  );
}
