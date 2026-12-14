/**
 * A purchase order as a supplier receives it: a PDF to print, a CSV their
 * order desk can paste into their system, and the email that carries both.
 *
 * Pure: built from a `PurchaseOrderDoc`, so the email fallback, the download
 * links on the order page and the tests all produce the same bytes.
 */

import { neutralizeFormula, toCsv } from "@/lib/csv";
import { formatDay } from "@/lib/inventory/dates";
import { formatCents } from "@/lib/money";

import { PAGE_HEIGHT, PAGE_WIDTH, PdfDocument, fitText, wrapText } from "./pdf";
import type { OrderEmail, PurchaseOrderDoc } from "./types";

export function poTotalsOf(doc: PurchaseOrderDoc): { subtotalCents: number; shippingCents: number; totalCents: number } {
  const subtotalCents = doc.lines.reduce((sum, line) => sum + line.quantity * line.unitCostCents, 0);
  const shippingCents = Math.max(0, doc.shippingCents);
  return { subtotalCents, shippingCents, totalCents: subtotalCents + shippingCents };
}

export function poFileName(doc: PurchaseOrderDoc, extension: "pdf" | "csv"): string {
  return `PO-${doc.number}.${extension}`;
}

/** One row per line, SKU first: the column a supplier's order desk keys on. */
export function purchaseOrderCsv(doc: PurchaseOrderDoc): string {
  const rows: (string | number)[][] = [
    ["SKU", "Description", "Quantity", "Unit cost", "Line total"],
    ...doc.lines.map((line) => [
      neutralizeFormula(line.sku),
      neutralizeFormula(line.description),
      line.quantity,
      (line.unitCostCents / 100).toFixed(2),
      ((line.quantity * line.unitCostCents) / 100).toFixed(2),
    ]),
  ];
  return `${toCsv(rows)}\r\n`;
}

const MARGIN = 48;
const RIGHT = PAGE_WIDTH - MARGIN;
const COL = { qty: MARGIN, sku: MARGIN + 44, desc: MARGIN + 170, unit: RIGHT - 80, amount: RIGHT };

export function purchaseOrderPdf(doc: PurchaseOrderDoc): Uint8Array {
  const pdf = new PdfDocument();
  const totals = poTotalsOf(doc);
  let y = 0;

  const header = (first: boolean) => {
    pdf.addPage();
    y = PAGE_HEIGHT - MARGIN - 10;
    pdf.text(MARGIN, y, fitText(doc.shop.name, 300, 16, "bold"), { size: 16, font: "bold" });
    pdf.text(RIGHT, y, "PURCHASE ORDER", { size: 16, font: "bold", align: "right" });
    y -= 18;
    pdf.text(RIGHT, y, `PO #${doc.number}`, { size: 11, align: "right" });
    if (first) {
      let left = y;
      for (const line of [...doc.shop.lines, [doc.shop.phone, doc.shop.email].filter(Boolean).join("  |  ")].filter(Boolean)) {
        pdf.text(MARGIN, left, fitText(line, 300, 9), { size: 9, gray: true });
        left -= 12;
      }
      let right = y - 14;
      pdf.text(RIGHT, right, `Date: ${formatDay(doc.createdAt)}`, { size: 9, align: "right" });
      if (doc.expectedAt) {
        right -= 12;
        pdf.text(RIGHT, right, `Needed by: ${formatDay(doc.expectedAt)}`, { size: 9, align: "right" });
      }
      y = Math.min(left, right) - 16;
      pdf.text(MARGIN, y, "SUPPLIER", { size: 8, font: "bold", gray: true });
      y -= 14;
      pdf.text(MARGIN, y, fitText(doc.vendor.name, 300, 11, "bold"), { size: 11, font: "bold" });
      if (doc.vendor.accountNumber) {
        y -= 13;
        pdf.text(MARGIN, y, `Account ${doc.vendor.accountNumber}`, { size: 9 });
      }
      y -= 26;
    } else {
      y -= 24;
    }
    pdf.text(COL.qty, y, "QTY", { size: 8, font: "bold", gray: true });
    pdf.text(COL.sku, y, "SKU", { size: 8, font: "bold", gray: true });
    pdf.text(COL.desc, y, "DESCRIPTION", { size: 8, font: "bold", gray: true });
    pdf.text(COL.unit, y, "UNIT", { size: 8, font: "bold", gray: true, align: "right" });
    pdf.text(COL.amount, y, "AMOUNT", { size: 8, font: "bold", gray: true, align: "right" });
    y -= 6;
    pdf.line(MARGIN, y, RIGHT, y);
    y -= 14;
  };

  header(true);
  for (const line of doc.lines) {
    if (y < MARGIN + 40) header(false);
    pdf.text(COL.qty, y, String(line.quantity), { size: 9 });
    pdf.text(COL.sku, y, fitText(line.sku || "-", COL.desc - COL.sku - 8, 9), { size: 9 });
    pdf.text(COL.desc, y, fitText(line.description, COL.unit - COL.desc - 60, 9), { size: 9 });
    pdf.text(COL.unit, y, formatCents(line.unitCostCents), { size: 9, align: "right" });
    pdf.text(COL.amount, y, formatCents(line.quantity * line.unitCostCents), { size: 9, align: "right" });
    y -= 6;
    pdf.line(MARGIN, y, RIGHT, y, 0.25);
    y -= 13;
  }

  if (y < MARGIN + 90) header(false);
  y -= 4;
  for (const [label, value, bold] of [
    ["Subtotal", totals.subtotalCents, false],
    ["Shipping", totals.shippingCents, false],
    ["Total", totals.totalCents, true],
  ] as const) {
    pdf.text(COL.unit, y, label, { size: bold ? 11 : 9, font: bold ? "bold" : "regular", align: "right" });
    pdf.text(COL.amount, y, formatCents(value), { size: bold ? 11 : 9, font: bold ? "bold" : "regular", align: "right" });
    y -= bold ? 18 : 14;
  }

  if (doc.notes) {
    y -= 8;
    pdf.text(MARGIN, y, "NOTES", { size: 8, font: "bold", gray: true });
    y -= 13;
    for (const noteLine of wrapText(doc.notes, RIGHT - MARGIN, 9)) {
      if (y < MARGIN + 20) {
        header(false);
      }
      pdf.text(MARGIN, y, noteLine, { size: 9 });
      y -= 12;
    }
  }

  pdf.onEveryPage((page, total) => {
    pdf.text(MARGIN, MARGIN - 20, `${doc.shop.name} - PO #${doc.number}`, { size: 8, gray: true });
    pdf.text(RIGHT, MARGIN - 20, `Page ${page} of ${total}`, { size: 8, gray: true, align: "right" });
  });

  return pdf.toBytes();
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** The order email, with the PDF and CSV attached. The caller picks the address. */
export function purchaseOrderEmail(doc: PurchaseOrderDoc): Omit<OrderEmail, "to"> {
  const totals = poTotalsOf(doc);
  const subject = `Purchase Order #${doc.number} - ${doc.shop.name}`;
  const contact = [doc.shop.name, doc.shop.phone, doc.shop.email].filter(Boolean).join(" · ");

  const text = [
    subject,
    doc.vendor.accountNumber ? `Account: ${doc.vendor.accountNumber}` : null,
    doc.expectedAt ? `Needed by: ${formatDay(doc.expectedAt)}` : null,
    "",
    ...doc.lines.map(
      (line) =>
        `${line.quantity} x ${line.description}${line.sku ? ` [${line.sku}]` : ""} @ ${formatCents(line.unitCostCents)} = ${formatCents(line.quantity * line.unitCostCents)}`,
    ),
    "",
    `Subtotal: ${formatCents(totals.subtotalCents)}`,
    `Shipping: ${formatCents(totals.shippingCents)}`,
    `Total: ${formatCents(totals.totalCents)}`,
    doc.notes ? `\nNotes: ${doc.notes}` : null,
    "",
    "The order is attached as a PDF and as a CSV. Please reply to confirm.",
    contact,
  ]
    .filter((line) => line !== null)
    .join("\n");

  const cell = "padding:6px 8px;border-top:1px solid #e2e8f0";
  const html = [
    `<h2 style="font:600 18px system-ui,sans-serif;margin:0 0 12px">${escapeHtml(subject)}</h2>`,
    doc.vendor.accountNumber
      ? `<p style="font:14px system-ui,sans-serif;margin:0 0 4px">Account ${escapeHtml(doc.vendor.accountNumber)}</p>`
      : "",
    doc.expectedAt
      ? `<p style="font:14px system-ui,sans-serif;margin:0 0 12px">Needed by ${escapeHtml(formatDay(doc.expectedAt))}</p>`
      : "",
    '<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;font:14px system-ui,sans-serif">',
    '<tr style="background:#f1f5f9"><th align="left" style="padding:6px 8px">Item</th><th align="left" style="padding:6px 8px">SKU</th><th align="right" style="padding:6px 8px">Qty</th><th align="right" style="padding:6px 8px">Unit</th><th align="right" style="padding:6px 8px">Amount</th></tr>',
    ...doc.lines.map(
      (line) =>
        `<tr><td style="${cell}">${escapeHtml(line.description)}</td><td style="${cell}">${escapeHtml(line.sku)}</td><td align="right" style="${cell}">${line.quantity}</td><td align="right" style="${cell}">${formatCents(line.unitCostCents)}</td><td align="right" style="${cell}">${formatCents(line.quantity * line.unitCostCents)}</td></tr>`,
    ),
    `<tr><td colspan="4" align="right" style="${cell}">Shipping</td><td align="right" style="${cell}">${formatCents(totals.shippingCents)}</td></tr>`,
    `<tr><td colspan="4" align="right" style="${cell}"><strong>Total</strong></td><td align="right" style="${cell}"><strong>${formatCents(totals.totalCents)}</strong></td></tr>`,
    "</table>",
    doc.notes ? `<p style="font:14px system-ui,sans-serif;margin:16px 0 0">${escapeHtml(doc.notes)}</p>` : "",
    `<p style="font:14px system-ui,sans-serif;margin:16px 0 0;color:#565a60">The order is attached as a PDF and as a CSV. Please reply to confirm.<br>${escapeHtml(contact)}</p>`,
  ].join("");

  return {
    subject,
    text,
    html,
    attachments: [
      { filename: poFileName(doc, "pdf"), contentType: "application/pdf", content: purchaseOrderPdf(doc) },
      { filename: poFileName(doc, "csv"), contentType: "text/csv", content: purchaseOrderCsv(doc) },
    ],
  };
}
