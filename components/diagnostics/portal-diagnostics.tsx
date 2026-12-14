import { StatusPill } from "@/components/ui/badge";
import type { CheckStatus, DiagnosticCheck, StaffCheck } from "@/lib/diagnostics/types";
import { CHECK_TONE, CHECK_WORD, OVERALL_WORD, STAFF_TONE, STAFF_WORD } from "./diagnostic-meta";

export type PortalReport = {
  id: string;
  title: string;
  when: string;
  overall: CheckStatus;
  /** Already masked ("•••• 5678"); the full values never reach the customer's page. */
  serialMasked: string | null;
  imeiMasked: string | null;
  osLabel: string | null;
  checks: DiagnosticCheck[];
  staffChecks: StaffCheck[];
  counts: { pass: number; warn: number; fail: number; unknown: number };
};

/**
 * One USB health report as the customer sees it in the portal: read-only,
 * the serial and IMEI masked, no staff notes and no raw readings. The latest
 * report is open; older ones are folded behind their summary line.
 */
export function PortalDiagnosticReport({ report, open }: { report: PortalReport; open: boolean }) {
  const identity = [
    report.osLabel,
    report.serialMasked ? `Serial ${report.serialMasked}` : null,
    report.imeiMasked ? `IMEI ${report.imeiMasked}` : null,
  ].filter(Boolean);
  const tested = report.staffChecks.filter((s) => s.result !== "not_checked");

  return (
    <details open={open} className="group">
      <summary className="flex min-h-14 cursor-pointer list-none flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-6 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-col gap-1">
          <span className="text-body font-semibold [overflow-wrap:anywhere]">{report.title}</span>
          <span className="text-label text-muted-foreground">
            Checked {report.when} · {report.counts.fail} fail · {report.counts.warn} to check · {report.counts.pass} pass
          </span>
        </span>
        <StatusPill tone={CHECK_TONE[report.overall]} label={OVERALL_WORD[report.overall]} />
      </summary>

      <div className="flex flex-col gap-4 border-t border-border px-4 py-4 sm:px-6">
        {identity.length > 0 ? <p className="text-label text-muted-foreground [overflow-wrap:anywhere]">{identity.join(" · ")}</p> : null}

        <ul className="flex flex-col divide-y divide-border">
          {report.checks.map((check) => (
            <li key={check.id} className="flex flex-col gap-1 py-3 first:pt-0">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <span className="text-body font-medium">
                  {check.label}
                  {check.value ? <span className="font-normal text-muted-foreground"> · {check.value}</span> : null}
                </span>
                <StatusPill tone={CHECK_TONE[check.status]} label={CHECK_WORD[check.status]} size="sm" />
              </div>
              <p className="text-label leading-relaxed text-muted-foreground">{check.detail}</p>
            </li>
          ))}
        </ul>

        {tested.length > 0 ? (
          <div className="flex flex-col gap-2">
            <h3 className="text-body font-semibold">Checked by hand</h3>
            <ul className="flex flex-col divide-y divide-border">
              {tested.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2.5">
                  <span className="text-body">{item.label}</span>
                  <StatusPill tone={STAFF_TONE[item.result]} label={STAFF_WORD[item.result]} size="sm" />
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <p className="text-label text-muted-foreground">
          &quot;Not read&quot; means the phone does not share that reading over USB; it is not a fault.
        </p>
      </div>
    </details>
  );
}
