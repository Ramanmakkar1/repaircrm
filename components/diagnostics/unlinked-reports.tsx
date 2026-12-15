"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { attachDiagnosticAction, deleteDiagnosticAction } from "@/app/(app)/settings/desktop-actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type UnlinkedReport = {
  id: string;
  /** "Apple iPhone 13", or "Android phone" when the app could not tell. */
  device: string;
  /** "Dec 14, 3:05 PM · Sam" */
  when: string;
  /** "12 passed · 1 to check · 0 failed" */
  result: string;
  canDelete: boolean;
};

export type AttachOption = { number: number; label: string };

/**
 * Settings → PC app → "Reports not on a repair": what the PC app saved when
 * Diagnose was pressed before a repair was picked. Each can be put on a
 * repair (by its number, with the recent ones suggested) or deleted, which
 * asks first.
 */
export function UnlinkedReports({ reports, repairs }: { reports: UnlinkedReport[]; repairs: AttachOption[] }) {
  const router = useRouter();
  const [attaching, setAttaching] = React.useState<UnlinkedReport | null>(null);
  const [deleting, setDeleting] = React.useState<UnlinkedReport | null>(null);
  const [number, setNumber] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();
  const inputId = React.useId();
  const listId = React.useId();

  const attach = (event: React.FormEvent) => {
    event.preventDefault();
    if (!attaching) return;
    startTransition(async () => {
      const result = await attachDiagnosticAction({ id: attaching.id, ticketNumber: number });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      toast.success(result.message);
      setAttaching(null);
      router.refresh();
    });
  };

  const remove = () => {
    if (!deleting) return;
    startTransition(async () => {
      const result = await deleteDiagnosticAction(deleting.id);
      if (!result.ok) toast.error(result.error);
      else toast.success(result.message);
      setDeleting(null);
      router.refresh();
    });
  };

  return (
    <>
      <ul className="divide-y divide-border">
        {reports.map((report) => (
          <li key={report.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
            <div className="flex min-w-0 flex-col gap-0.5">
              <Link href={`/print/diagnostics/${report.id}`} className="truncate text-[14px] font-semibold text-foreground hover:underline">
                {report.device}
              </Link>
              <span className="text-label text-muted-foreground">
                {report.when} · {report.result}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                className="pointer-coarse:h-11"
                onClick={() => {
                  setNumber("");
                  setError(null);
                  setAttaching(report);
                }}
              >
                Attach to a repair
              </Button>
              {report.canDelete ? (
                <Button type="button" variant="ghost" className="text-destructive pointer-coarse:h-11" onClick={() => setDeleting(report)}>
                  Delete
                </Button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>

      <Dialog open={attaching !== null} onOpenChange={(open) => (open ? null : setAttaching(null))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Attach to a repair</DialogTitle>
            <DialogDescription>
              {attaching ? `${attaching.device}, ${attaching.when}.` : null} It goes on the repair and its customer, the same as a report saved from the repair.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={attach} className="flex flex-col gap-4">
            {error ? (
              <p role="alert" className="rounded-md border border-destructive/40 bg-destructive-soft px-4 py-3 text-sm font-medium text-destructive">
                {error}
              </p>
            ) : null}
            <div className="flex flex-col gap-2">
              <Label htmlFor={inputId}>Repair number</Label>
              <Input
                id={inputId}
                list={listId}
                value={number}
                onChange={(event) => setNumber(event.target.value)}
                inputMode="numeric"
                placeholder="1017"
                className="h-12 text-lg tabular-nums"
                autoFocus
              />
              <datalist id={listId}>
                {repairs.map((repair) => (
                  <option key={repair.number} value={String(repair.number)} label={repair.label} />
                ))}
              </datalist>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAttaching(null)} disabled={pending}>
                Cancel
              </Button>
              <Button type="submit" disabled={pending || number.trim() === ""}>
                {pending ? "Attaching…" : "Attach"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={deleting !== null} onOpenChange={(open) => (open ? null : setDeleting(null))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this report?</DialogTitle>
            <DialogDescription>
              {deleting ? `${deleting.device}, ${deleting.when}.` : null} It is removed for good. To keep it, attach it to a repair instead.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleting(null)} disabled={pending}>
              Keep it
            </Button>
            <Button type="button" variant="destructive" onClick={remove} disabled={pending}>
              {pending ? "Deleting…" : "Delete report"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
