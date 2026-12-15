"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { createPairCodeAction, revokeDesktopAction } from "@/app/(app)/settings/desktop-actions";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export type PairedPc = {
  id: string;
  name: string;
  personName: string;
  mine: boolean;
  lastUsed: string;
  revoked: boolean;
};

/** "Get a code" and the code itself, big enough to read across the counter. */
export function PairCodePanel() {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [code, setCode] = React.useState<{ code: string; expiresAt: string } | null>(null);

  function getCode() {
    startTransition(async () => {
      const result = await createPairCodeAction();
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setCode({ code: result.code, expiresAt: result.expiresAt });
      router.refresh();
    });
  }

  const until = code
    ? new Date(code.expiresAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
    : null;

  return (
    <div className="flex flex-col gap-4">
      {code ? (
        <div className="flex flex-col items-start gap-2 rounded-lg border border-border bg-surface-hover px-4 py-4">
          <span className="text-label text-muted-foreground">Type this into the PC app</span>
          <output
            aria-live="polite"
            className="font-mono text-[28px] font-bold tracking-[0.12em] text-foreground [overflow-wrap:anywhere] sm:text-[34px]"
          >
            {code.code}
          </output>
          <span className="text-label text-muted-foreground">Works once, until {until}.</span>
        </div>
      ) : null}
      <div>
        <Button type="button" size="xl" onClick={getCode} disabled={pending}>
          {pending ? "Making a code…" : code ? "Get another code" : "Get a code"}
        </Button>
      </div>
    </div>
  );
}

export function PairedPcList({ pcs }: { pcs: PairedPc[] }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState<string | null>(null);
  // Disconnecting cannot be undone from here (the PC needs a new code), so it asks first.
  const [confirming, setConfirming] = React.useState<string | null>(null);

  async function revoke(id: string) {
    setBusy(id);
    const result = await revokeDesktopAction(id);
    setBusy(null);
    setConfirming(null);
    if (!result.ok) {
      toast.error(result.error ?? "Could not disconnect that PC.");
      return;
    }
    toast.success("PC disconnected. It must be connected again before it can save reports.");
    router.refresh();
  }

  if (pcs.length === 0) {
    return <p className="px-4 py-6 text-[14px] text-muted-foreground">No PCs connected yet.</p>;
  }

  return (
    <ul className="divide-y divide-border">
      {pcs.map((pc) => (
        <li key={pc.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="truncate text-[14px] font-semibold text-foreground">{pc.name}</span>
            <span className="text-label text-muted-foreground">
              {pc.personName}
              {pc.mine ? " (you)" : ""} · {pc.lastUsed}
            </span>
          </div>
          {pc.revoked ? (
            <StatusPill tone="neutral" label="Disconnected" />
          ) : (
            <Dialog open={confirming === pc.id} onOpenChange={(open) => setConfirming(open ? pc.id : null)}>
              <DialogTrigger asChild>
                <Button type="button" variant="outline" disabled={busy === pc.id}>
                  {busy === pc.id ? "Disconnecting…" : "Disconnect"}
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Disconnect {pc.name}?</DialogTitle>
                  <DialogDescription>
                    It stops saving health reports straight away. To use it again, connect it with a new code.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setConfirming(null)} disabled={busy === pc.id}>
                    Keep it connected
                  </Button>
                  <Button type="button" variant="destructive" onClick={() => revoke(pc.id)} disabled={busy === pc.id}>
                    {busy === pc.id ? "Disconnecting…" : "Disconnect"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
        </li>
      ))}
    </ul>
  );
}
