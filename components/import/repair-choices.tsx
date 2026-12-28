"use client";

import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { DateOrder, RepairImportOptions } from "./repairs";
import type { RepairPreview } from "./repairs-commit";

const NOT_CHOSEN = "__none__";

/**
 * What only the owner can settle before old repairs are saved: how their dates
 * are written, and which of this shop's statuses each old status becomes. Every
 * change checks the file again, so the counts and rows below always follow it.
 */
export function RepairChoices({
  preview,
  options,
  busy,
  listProblems,
  onChange,
}: {
  preview: RepairPreview;
  options: RepairImportOptions;
  busy: boolean;
  /** Off when every row is already on screen with its own problem. */
  listProblems: boolean;
  onChange: (options: RepairImportOptions) => void;
}) {
  const facts = [
    preview.newCustomers > 0
      ? `${preview.newCustomers.toLocaleString()} new ${preview.newCustomers === 1 ? "customer" : "customers"} will be added. Customers you already have are matched by phone, then email, and are not changed.`
      : null,
    preview.undated > 0
      ? `${preview.undated.toLocaleString()} ${preview.undated === 1 ? "repair has" : "repairs have"} no date, so today's date is used.`
      : null,
  ].filter(Boolean);

  return (
    <>
      {facts.length > 0 ? <p className="text-[14px] pointer-coarse:text-base text-muted-foreground">{facts.join(" ")}</p> : null}

      {preview.askDateOrder ? (
        <div className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4">
          <Label htmlFor="import-date-order" className="text-[15px] font-semibold">In this file, what does 03/04/2024 mean?</Label>
          <Select
            value={preview.dateOrder || NOT_CHOSEN}
            disabled={busy}
            onValueChange={(next) => onChange({ ...options, dateOrder: (next === NOT_CHOSEN ? "" : next) as DateOrder })}
          >
            <SelectTrigger id="import-date-order" className="h-10 pointer-coarse:h-12 text-[14px] pointer-coarse:text-base sm:max-w-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NOT_CHOSEN}>Not sure: leave those rows out</SelectItem>
              <SelectItem value="mdy">March 4 (month first)</SelectItem>
              <SelectItem value="dmy">3 April (day first)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      ) : null}

      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4">
        <div>
          <h3 className="text-[15px] font-semibold">What each old status becomes here</h3>
          <p className="text-[14px] text-muted-foreground">Finished work goes in as Resolved. Change any that look wrong.</p>
        </div>
        <ul className="grid gap-x-6 gap-y-3 lg:grid-cols-2">
          {preview.statuses.map((status, index) => (
            <li key={status.key} className="flex items-center justify-between gap-3">
              <Label htmlFor={`old-status-${index}`} className="min-w-0 text-body [overflow-wrap:anywhere]">
                <span className="font-semibold">{status.label || "No status"}</span>
                <span className="font-normal text-muted-foreground"> · {status.count.toLocaleString()} {status.count === 1 ? "row" : "rows"}</span>
              </Label>
              <Select
                value={status.to || NOT_CHOSEN}
                disabled={busy}
                onValueChange={(next) => onChange({ ...options, statuses: { ...options.statuses, [status.key]: next === NOT_CHOSEN ? "" : next } })}
              >
                <SelectTrigger id={`old-status-${index}`} className="h-10 pointer-coarse:h-12 w-44 shrink-0 sm:w-48 text-[14px] pointer-coarse:text-base">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-64">
                  <SelectItem value={NOT_CHOSEN}>Choose…</SelectItem>
                  {preview.statusChoices.map((choice) => <SelectItem key={choice} value={choice}>{choice}</SelectItem>)}
                </SelectContent>
              </Select>
            </li>
          ))}
        </ul>
      </div>

      {listProblems && preview.problems.length > 0 ? (
        <details className="rounded-xl border border-border bg-surface" open={preview.problems.length <= 10}>
          <summary className="flex min-h-10 pointer-coarse:min-h-12 cursor-pointer list-none items-center px-4 text-[14px] pointer-coarse:text-base font-semibold [&::-webkit-details-marker]:hidden">
            Rows that need fixing
          </summary>
          <ul className="flex flex-col gap-1 border-t border-border p-4 text-body">
            {preview.problems.map((problem) => (
              <li key={problem.row} className="[overflow-wrap:anywhere]">
                <span className="font-semibold tabular-nums">Row {problem.row}</span>: {problem.message}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </>
  );
}
