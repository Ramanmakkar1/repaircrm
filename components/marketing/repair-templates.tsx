import * as React from "react";

import { CutLine, SectionHead, SignatureBlock } from "@/components/billing/print-chrome";
import type { TemplateKind } from "@/components/marketing/content/guides";

/**
 * The blank, printable repair work order and repair invoice offered free on
 * /guides/repair-work-order-template and /guides/repair-invoice-template, and
 * served bare for printing at /templates/<kind>.
 *
 * Built from the same print house style as the app's own sheets
 * (components/billing/print-styles.ts, print-chrome.tsx), so a shop that moves
 * from paper to Repairs helper sees the same document. Everything is a blank
 * to write on: no shop data, no prices, no barcode.
 */

/** Where the blank sheets are served for printing. */
export function templatePath(kind: TemplateKind): string {
  return `/templates/${kind}`;
}

/** The guide each blank sheet belongs to. */
export const TEMPLATE_GUIDE: Record<TemplateKind, { slug: string; title: string }> = {
  "repair-work-order": { slug: "repair-work-order-template", title: "Repair work order template" },
  "repair-invoice": { slug: "repair-invoice-template", title: "Repair invoice template" },
};

const LINE = "0.32in";

/** A blank line to write on, with its label above. */
function Blank({ label, span = 1 }: { label: string; span?: number }) {
  return (
    <div style={span > 1 ? { gridColumn: `span ${span}` } : undefined}>
      <div className="rf-field-label">{label}</div>
      <div style={{ height: LINE, borderBottom: "1px solid var(--rf-rule-mid)" }} />
    </div>
  );
}

/** Tick boxes drawn as text, so they print on any printer. */
function Ticks({ label, options }: { label: string; options: string[] }) {
  return (
    <div>
      <div className="rf-field-label">{label}</div>
      <div className="rf-field-value" style={{ marginTop: "0.08in" }}>
        {options.map((option) => (
          <span key={option} style={{ marginRight: "0.18in", whiteSpace: "nowrap" }}>
            ☐ {option}
          </span>
        ))}
      </div>
    </div>
  );
}

/** The masthead with a box for the shop to write or stamp its details. */
function BlankMasthead({ docLabel }: { docLabel: string }) {
  return (
    <header className="rf-band">
      <div className="rf-ident" style={{ flex: 1 }}>
        <div style={{ width: "100%", maxWidth: "3.4in" }}>
          <div className="rf-field-label">Shop name, address and phone</div>
          <div className="rf-ruled" style={{ height: "0.75in", marginTop: "0.04in" }} />
        </div>
      </div>
      <div className="rf-doc">
        <div className="rf-doctype">{docLabel}</div>
        <div className="rf-docnum">No. ____________</div>
      </div>
    </header>
  );
}

function WorkOrderSheet() {
  return (
    <article className="rf-sheet rf-wo" aria-label="Blank repair work order">
      <div className="rf-body">
        <BlankMasthead docLabel="Work order" />

        <section className="rf-section">
          <SectionHead title="Customer" />
          <div className="rf-fields">
            <Blank label="Name" span={2} />
            <Blank label="Phone" />
            <Blank label="Email" />
            <Blank label="Date in" />
            <Blank label="Promised by" />
            <Blank label="Taken in by" />
            <Blank label="Deposit taken" />
          </div>
        </section>

        <section className="rf-section rf-avoid">
          <SectionHead title="Device" />
          <div className="rf-fields">
            <Blank label="Type" />
            <Blank label="Make and model" />
            <Blank label="Serial / IMEI" />
            <Blank label="Passcode (or declined)" />
            <Blank label="Condition at drop-off" span={2} />
            <Blank label="Left with it (SIM, case, charger)" span={2} />
          </div>
        </section>

        <section className="rf-section-tight rf-avoid">
          <SectionHead title="What the customer says is wrong" />
          <div className="rf-ruled" style={{ height: "0.64in" }} />
        </section>

        <section className="rf-section-tight rf-avoid">
          <div className="rf-fields is-3">
            <Blank label="May spend without calling" />
            <Blank label="Diagnostic fee" />
            <Ticks label="Data backed up" options={["Yes", "No", "Not needed"]} />
          </div>
        </section>

        <section className="rf-section-tight rf-avoid">
          <SectionHead title="Technician notes" aside="Found / done / parts used" />
          <div className="rf-ruled" style={{ height: "0.96in" }} />
        </section>

        <section className="rf-avoid">
          <div className="rf-signs">
            <SignatureBlock caption="Customer signature at drop-off / date" />
            <SignatureBlock caption="Released to / date" width="2.4in" />
          </div>
          <p className="rf-note rf-wo-terms">
            I authorise the repair described above, up to the amount I may be charged without a call. The shop is not
            responsible for loss of data; please back up your device. Existing damage is recorded above. Devices not
            collected after the shop&apos;s final notice may be recycled or sold to cover charges, where local law
            allows.
          </p>
        </section>

        <CutLine />
        <div className="rf-stub">
          <div className="rf-stub-main">
            <div className="rf-stub-title">Claim check</div>
            <div className="rf-stub-number">No. ____________</div>
            <div className="rf-stub-lines">
              <div>Customer: ______________________ Device: ______________________</div>
              <div>Shop phone: ______________________ Bring this slip to collect your device.</div>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

const ITEM_ROWS = 7;

function InvoiceSheet() {
  return (
    <article className="rf-sheet rf-wo" aria-label="Blank repair invoice">
      <div className="rf-body">
        <BlankMasthead docLabel="Invoice" />

        <section className="rf-section">
          <div className="rf-fields">
            <Blank label="Bill to" span={2} />
            <Blank label="Invoice date" />
            <Blank label="Work order no." />
            <Blank label="Phone / email" span={2} />
            <Blank label="Device" />
            <Blank label="Serial / IMEI" />
          </div>
        </section>

        <section className="rf-section">
          <table className="rf-items">
            <thead>
              <tr>
                <th scope="col">Description</th>
                <th scope="col" style={{ width: "0.9in" }}>
                  Part / labour
                </th>
                <th scope="col" style={{ width: "0.6in", textAlign: "right" }}>
                  Qty
                </th>
                <th scope="col" style={{ width: "1in", textAlign: "right" }}>
                  Rate
                </th>
                <th scope="col" style={{ width: "1.1in", textAlign: "right" }}>
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: ITEM_ROWS }, (_, i) => (
                <tr key={i}>
                  <td style={{ height: "0.2in" }}>&nbsp;</td>
                  <td />
                  <td />
                  <td />
                  <td />
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="rf-totals-wrap rf-avoid">
          <div className="rf-totals-panel">
            <table className="rf-totals">
              <tbody>
                {["Subtotal", "Tax (____ %)", "Total", "Deposit paid", "Balance due"].map((label) => (
                  <tr key={label} className={label === "Balance due" ? "is-strong" : undefined}>
                    <td className="rf-t-label">{label}</td>
                    <td className="rf-t-value" style={{ borderBottom: "1px solid var(--rf-rule-mid)", width: "1.3in" }}>
                      &nbsp;
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rf-section rf-avoid">
          <SectionHead title="Payment" />
          <div className="rf-fields is-3">
            <Ticks label="Paid by" options={["Cash", "Card", "Other"]} />
            <Blank label="Date paid" />
            <Blank label="Received by" />
          </div>
        </section>

        <section className="rf-section-tight rf-avoid">
          <SectionHead title="Warranty" aside="Days, from the invoice date" />
          <div className="rf-ruled" style={{ height: "0.45in" }} />
        </section>

        <section className="rf-avoid">
          <div className="rf-signs">
            <SignatureBlock caption="Customer signature / date" />
          </div>
          <p className="rf-note rf-wo-terms">
            The warranty covers the parts and work listed above, not other faults, accidental damage, liquid damage or
            repairs by anyone else. Keep this invoice as your proof of purchase.
          </p>
        </section>
      </div>
    </article>
  );
}

export function RepairTemplateSheet({ kind }: { kind: TemplateKind }) {
  return kind === "repair-work-order" ? <WorkOrderSheet /> : <InvoiceSheet />;
}

/**
 * The house print styles' palette lives on `.print-root`; on a marketing page
 * the sheet sits in a plain frame instead of the grey print backdrop.
 */
export const TEMPLATE_PREVIEW_CSS = `
.rh-template-preview.print-root { min-height: 0; background: transparent; padding: 0; }
.rh-template-preview .rf-sheet { margin: 0 auto; }
`;
