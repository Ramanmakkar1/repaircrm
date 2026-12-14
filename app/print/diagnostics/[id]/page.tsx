import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireUser } from "@/lib/auth";
import { overallStatus, readingFacts } from "@/lib/diagnostics/evaluate";
import { loadDiagnostic, readChecks, readStaffChecks } from "@/lib/diagnostics/store";
import type { DeviceReadings } from "@/lib/diagnostics/types";
import { formatInZone } from "@/lib/shop-time";
import { addressLines, loadPrintShop } from "@/components/billing/print-queries";
import { DiagnosticReportSheet } from "@/components/diagnostics/diagnostic-report";
import { deviceTitle } from "@/components/diagnostics/diagnostic-meta";

export const metadata: Metadata = { title: "Device health report · Repairs helper" };

/**
 * The full USB health report for staff, and its printable copy for the
 * customer. Under /print like the work order: the shared print layout runs
 * `requireUser()`, and the row is read with the session's shopId so another
 * shop's id is a 404. Staff see the serial and IMEI in full; the customer
 * portal shows them masked (components/diagnostics/portal-diagnostics.tsx).
 */
export default async function DiagnosticPrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { shopId } = await requireUser();
  const { id } = await params;
  const [report, shop] = await Promise.all([loadDiagnostic(shopId, id), loadPrintShop(shopId)]);
  if (!report || !shop) notFound();

  const zone = shop.timezone;
  const checks = readChecks(report.checks);
  const staffChecks = readStaffChecks(report.staffChecks);
  const readings = (report.readings ?? null) as DeviceReadings | null;
  const facts = readings && typeof readings === "object" && readings.identity ? readingFacts(readings) : [];
  const couldNotRead = readings && Array.isArray(readings.notes) ? readings.notes.filter((n) => typeof n === "string") : [];
  const counts = {
    pass: report.passCount,
    warn: report.warnCount,
    fail: report.failCount,
    unknown: report.unknownCount,
  };

  const c = report.customer;
  const customer = c
    ? {
        name: [`${c.firstName} ${c.lastName}`.trim(), c.businessName].filter(Boolean).join(" · "),
        lines: [c.mobile ?? c.phone, c.email].filter((v): v is string => Boolean(v)),
      }
    : null;

  const meta = [
    { label: "Checked", value: formatInZone(report.createdAt, "MMM d, yyyy h:mm a", zone) },
    ...(report.createdBy ? [{ label: "Checked by", value: report.createdBy.name }] : []),
    ...(report.ticket ? [{ label: "Repair", value: `#${report.ticket.number}` }] : []),
    { label: "Device", value: deviceTitle(report) },
    ...(report.modelCode ? [{ label: "Model number", value: report.modelCode }] : []),
    ...(report.osVersion ? [{ label: report.platform === "ios" ? "iOS" : "Android", value: report.osVersion }] : []),
    { label: "Serial", value: report.serial ?? "Not read" },
    { label: "IMEI", value: report.imei ?? "Not read" },
  ];

  const contact = [shop.phone, shop.email].filter(Boolean).join(" · ") || null;

  return (
    <DiagnosticReportSheet
      shop={{ name: shop.name, lines: addressLines(shop) }}
      logoUrl={shop.logoUrl}
      shopContact={contact}
      customer={customer}
      meta={meta}
      overall={overallStatus(counts)}
      counts={counts}
      checks={checks}
      staffChecks={staffChecks}
      facts={facts}
      couldNotRead={couldNotRead}
      notes={report.notes}
      backHref={report.ticket ? `/tickets/${report.ticket.id}` : "/tickets"}
      backLabel={report.ticket ? `Repair #${report.ticket.number}` : "Repairs"}
      docNumber={report.ticket ? `Repair ${report.ticket.number}` : undefined}
    />
  );
}
