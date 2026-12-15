import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/tickets/t1",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/app/(app)/tickets/actions", () => ({
  addPartOrderAction: vi.fn(),
  makeInvoiceAction: vi.fn(),
}));

const { invoiceDoorway, jobActions } = await import("@/components/tickets/job-screen-logic");
const { JobBillLink } = await import("@/components/tickets/job-screen");
const { JobQuickActions } = await import("@/components/tickets/job-quick-actions");

const h = React.createElement;
const html = (node: React.ReactElement) => renderToStaticMarkup(node);
const PAID = { id: "inv1", number: 1010, status: "PAID" };

/**
 * QA round 3: a resolved, picked-up repair showed "View invoice #1010" (the big
 * button), an "Invoice #1010" quick-action tile and "On the bill: invoice #1010",
 * three ways to one invoice, so it read as two invoices. Exactly one opens it now.
 */
describe("one way to the invoice on the repair screen", () => {
  const picked = jobActions({ status: "Resolved", pickedUp: true, unbilled: false, invoice: PAID });

  it("is the big button when it opens the invoice (resolved, picked up, paid)", () => {
    expect(picked.primary).toBe("view-invoice");
    expect(invoiceDoorway({ pair: picked, hasInvoice: true, billNamesInvoice: true })).toBe("action");
    expect(invoiceDoorway({ pair: picked, hasInvoice: true, billNamesInvoice: false })).toBe("action");
  });

  it("counts Take payment and the quieter View invoice as opening it too", () => {
    const due = jobActions({ status: "Ready for Pickup", pickedUp: false, unbilled: false, invoice: { status: "SENT" }, money: { kind: "due", dueCents: 500 } });
    expect(due.primary).toBe("payment");
    expect(invoiceDoorway({ pair: due, hasInvoice: true, billNamesInvoice: true })).toBe("action");
    const paid = jobActions({ status: "Ready for Pickup", pickedUp: false, unbilled: false, invoice: PAID, money: { kind: "paid", dueCents: 0 } });
    expect(paid).toEqual({ primary: "handover", secondary: "view-invoice" });
    expect(invoiceDoorway({ pair: paid, hasInvoice: true, billNamesInvoice: false })).toBe("action");
  });

  it("falls to the bill line, then the tile, while the big button is about the work", () => {
    const working = jobActions({ status: "In Progress", pickedUp: false, unbilled: false, invoice: { status: "DRAFT" } });
    expect(working.primary).toBe("ready");
    expect(invoiceDoorway({ pair: working, hasInvoice: true, billNamesInvoice: true })).toBe("bill");
    expect(invoiceDoorway({ pair: working, hasInvoice: true, billNamesInvoice: false })).toBe("tile");
  });

  it("has none with no invoice, or for a technician", () => {
    expect(invoiceDoorway({ pair: picked, hasInvoice: false, billNamesInvoice: false })).toBeNull();
    expect(invoiceDoorway({ pair: { primary: null, secondary: null }, hasInvoice: true, billNamesInvoice: true, seesMoney: false })).toBeNull();
  });

  it("leaves the tile out when something else opens the invoice", () => {
    const props = {
      ticketId: "t1",
      products: [],
      vendors: [],
      invoice: PAID,
      invoiceProps: { ticketId: "t1", chargeCount: 0, unbilledTimeCount: 0, unbilledTimeLabel: "0:00", unbilledTimeValue: "$0.00" },
    };
    const without = html(h(JobQuickActions, { ...props, linkInvoice: false }));
    expect(without).not.toContain("/invoices/inv1");
    expect(without).not.toContain("Invoice #1010");
    // And it never turns into a second "Make invoice" for a repair that already has one.
    expect(without).not.toContain("Make invoice");
    expect(html(h(JobQuickActions, props))).toContain('href="/invoices/inv1"');
  });

  it("keeps the bill line's words but drops its link when the big button opens the invoice", () => {
    const billed = { href: "/invoices/inv1", number: 1010, state: "Paid in full", total: "$205.68" };
    const plain = html(h(JobBillLink, { href: "/x", lines: 0, total: null, billed, billedLinked: false }));
    expect(plain).toContain("On the bill: invoice");
    expect(plain).toContain("#1010");
    expect(plain).toContain("Paid in full");
    expect(plain).toContain("$205.68");
    expect(plain).not.toContain("href=");
    expect(html(h(JobBillLink, { href: "/x", lines: 0, total: null, billed }))).toContain('href="/invoices/inv1"');
  });
});
