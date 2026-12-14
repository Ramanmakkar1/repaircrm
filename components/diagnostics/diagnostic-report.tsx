import * as React from "react";

import type { DiagnosticFact } from "@/lib/diagnostics/evaluate";
import type { CheckStatus, DiagnosticCheck, StaffCheck } from "@/lib/diagnostics/types";
import {
  Masthead,
  MetaTable,
  PartyBlock,
  SectionHead,
  SheetFooter,
  type PrintMetaRow,
  type PrintParty,
} from "@/components/billing/print-chrome";
import { PrintToolbar } from "@/components/billing/print-toolbar";
import { CHECK_WORD, OVERALL_WORD, STAFF_WORD } from "./diagnostic-meta";

/**
 * The customer device-health report behind /print/diagnostics/[id]: the
 * shop's masthead, who and what was checked, the one-line verdict, every
 * automatic check with its plain-language meaning, the staff's manual checks,
 * and what could not be read. Built from the shared print chrome so it reads
 * like the work order and invoice; the few rules it adds are scoped under
 * `.rf-dx` (DIAGNOSTIC_PRINT_CSS) so no other sheet changes.
 *
 * On screen this is also the "full report" staff open from the ticket.
 */
export function DiagnosticReportSheet({
  shop,
  logoUrl,
  shopContact,
  customer,
  meta,
  overall,
  counts,
  checks,
  staffChecks,
  facts,
  couldNotRead,
  notes,
  backHref,
  backLabel,
  docNumber,
}: {
  shop: PrintParty;
  logoUrl?: string | null;
  shopContact?: string | null;
  customer: PrintParty | null;
  meta: PrintMetaRow[];
  overall: CheckStatus;
  counts: { pass: number; warn: number; fail: number; unknown: number };
  checks: DiagnosticCheck[];
  staffChecks: StaffCheck[];
  facts: DiagnosticFact[];
  couldNotRead: string[];
  notes: string | null;
  backHref: string;
  backLabel: string;
  docNumber?: string;
}) {
  const tested = staffChecks.filter((s) => s.result !== "not_checked");
  return (
    <div className="rf-dx">
      <style>{DIAGNOSTIC_PRINT_CSS}</style>
      <PrintToolbar backHref={backHref} backLabel={backLabel} title="Device health report" />

      <article className="rf-sheet">
        <div className="rf-body">
          <Masthead shop={shop} logoUrl={logoUrl} docLabel="Health check" docNumber={docNumber} />

          <section className="rf-cols">
            {customer ? <PartyBlock label="Customer" party={customer} /> : <div className="rf-col" />}
            <MetaTable rows={meta} />
          </section>

          <section className={`rf-dx-verdict is-${overall}`} aria-label="Result">
            <div className="rf-dx-verdict-word">{OVERALL_WORD[overall]}</div>
            <div className="rf-dx-verdict-counts">
              {counts.fail} fail · {counts.warn} to check · {counts.pass} pass · {counts.unknown} not read
            </div>
          </section>

          <section className="rf-section">
            <SectionHead title="Checked over USB" aside={`${checks.length} checks`} />
            <ul className="rf-dx-list">
              {checks.map((check) => (
                <li key={check.id} className="rf-dx-row rf-avoid">
                  <div className="rf-dx-row-head">
                    <span className="rf-dx-label">{check.label}</span>
                    <span className="rf-dx-value">{check.value ?? "—"}</span>
                    <span className={`rf-dx-pill is-${check.status}`}>{CHECK_WORD[check.status]}</span>
                  </div>
                  <p className="rf-dx-detail">{check.detail}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className="rf-section">
            <SectionHead
              title="Checked by hand"
              aside={tested.length === 0 ? "Not done" : `${tested.length} of ${staffChecks.length}`}
            />
            {staffChecks.length === 0 ? (
              <p className="rf-note">No manual checks were recorded.</p>
            ) : (
              <ul className="rf-dx-list rf-dx-staff">
                {staffChecks.map((item) => (
                  <li key={item.id} className="rf-dx-row rf-avoid">
                    <div className="rf-dx-row-head">
                      <span className="rf-dx-label">{item.label}</span>
                      <span className="rf-dx-value">{item.note ?? ""}</span>
                      <span className={`rf-dx-pill is-${item.result === "not_checked" ? "unknown" : item.result}`}>
                        {STAFF_WORD[item.result]}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {facts.length > 0 ? (
            <section className="rf-section rf-avoid">
              <SectionHead title="Phone details" />
              <dl className="rf-dx-facts">
                {facts.map((fact) => (
                  <div key={fact.label}>
                    <dt className="rf-field-label">{fact.label}</dt>
                    <dd className="rf-field-value">{fact.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}

          {notes ? (
            <section className="rf-section rf-avoid">
              <SectionHead title="Notes" />
              <p className="rf-note" style={{ marginTop: 0, whiteSpace: "pre-wrap" }}>{notes}</p>
            </section>
          ) : null}

          {couldNotRead.length > 0 ? (
            <section className="rf-section rf-avoid">
              <SectionHead title="What could not be read" />
              <ul className="rf-dx-plain">
                {couldNotRead.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </section>
          ) : null}

          <p className="rf-note rf-dx-disclaimer">
            This report shows the phone&apos;s condition when it was checked. &quot;Not read&quot; means the phone does not
            share that reading over USB; it is not a fault.
          </p>

          <SheetFooter message="Thank you for choosing us." contact={shopContact} />
        </div>
      </article>
    </div>
  );
}

/**
 * Rules for this sheet only, scoped under `.rf-dx`. Same palette variables as
 * PRINT_BASE_CSS; every status is a word, and colour only repeats it.
 */
export const DIAGNOSTIC_PRINT_CSS = `
.rf-dx { --dx-pass: #1d5c36; --dx-pass-bg: #e7f3ec; --dx-warn: #6b4500; --dx-warn-bg: #fbf0d9;
  --dx-fail: var(--rf-alarm); --dx-fail-bg: #f9e7e4; --dx-unknown: var(--rf-ink-faint); --dx-unknown-bg: var(--rf-tint); }
.rf-dx-verdict { margin-top: 0.22in; padding: 0.12in 0.16in; border-radius: 6px; border-left: 4px solid var(--dx-unknown);
  background: var(--dx-unknown-bg); display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.04in 0.25in; }
.rf-dx-verdict.is-pass { border-color: var(--dx-pass); background: var(--dx-pass-bg); }
.rf-dx-verdict.is-warn { border-color: var(--dx-warn); background: var(--dx-warn-bg); }
.rf-dx-verdict.is-fail { border-color: var(--dx-fail); background: var(--dx-fail-bg); }
.rf-dx-verdict-word { font-size: 14pt; font-weight: 700; }
.rf-dx-verdict-counts { font-size: 9pt; color: var(--rf-ink-soft); }
.rf-dx-list { list-style: none; margin: 0.06in 0 0; padding: 0; border-top: 1px solid var(--rf-rule); }
.rf-dx-row { padding: 0.07in 0; border-bottom: 1px solid var(--rf-rule); }
.rf-dx-row-head { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr) auto; gap: 0.15in; align-items: baseline; }
.rf-dx-label { font-weight: 600; overflow-wrap: anywhere; }
.rf-dx-value { color: var(--rf-ink-soft); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.rf-dx-pill { justify-self: end; font-size: 7.5pt; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase;
  padding: 0.02in 0.08in; border-radius: 4px; white-space: nowrap; color: var(--dx-unknown); background: var(--dx-unknown-bg); }
.rf-dx-pill.is-pass { color: var(--dx-pass); background: var(--dx-pass-bg); }
.rf-dx-pill.is-warn { color: var(--dx-warn); background: var(--dx-warn-bg); }
.rf-dx-pill.is-fail { color: var(--dx-fail); background: var(--dx-fail-bg); }
.rf-dx-detail { margin: 0.03in 0 0; font-size: 8.5pt; color: var(--rf-ink-soft); overflow-wrap: anywhere; }
.rf-dx-facts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.1in 0.25in; margin: 0.08in 0 0; }
.rf-dx-facts dd { margin: 0; overflow-wrap: anywhere; }
.rf-dx-plain { margin: 0.06in 0 0; padding-left: 0.2in; font-size: 8.5pt; color: var(--rf-ink-soft); }
.rf-dx-disclaimer { margin-top: 0.2in; font-size: 8pt; }

/* Touch screens: the toolbar's Back and Print are finger-sized. */
@media (pointer: coarse) {
  .rf-dx .rf-toolbar-back, .rf-dx .rf-toolbar-print { min-height: 44px; }
}

/* Phones and small tablets: the masthead and the customer/meta pair stack,
   and the doctype wordmark shrinks, so nothing runs off a 360px screen. */
@media screen and (max-width: 640px) {
  .rf-dx .rf-sheet { padding: 0.3in 0.2in; margin: 16px auto 32px; }
  .rf-dx .rf-band, .rf-dx .rf-cols { flex-direction: column; gap: 0.15in; }
  .rf-dx .rf-doc { text-align: left; }
  .rf-dx .rf-doctype { font-size: 16pt; letter-spacing: 0.12em; margin-right: 0; }
  .rf-dx .rf-meta { max-width: 100%; min-width: 0; width: 100%; }
  .rf-dx .rf-dx-row-head { grid-template-columns: minmax(0, 1fr) auto; }
  .rf-dx .rf-dx-value { grid-column: 1 / -1; grid-row: 2; }
  .rf-dx .rf-dx-facts { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .rf-dx .rf-toolbar { flex-wrap: wrap; }
  .rf-dx .rf-toolbar-title { display: none; }
  .rf-dx .rf-toolbar-back, .rf-dx .rf-toolbar-print { min-height: 44px; }
}
`;
