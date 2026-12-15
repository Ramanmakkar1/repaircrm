import type { Metadata } from "next";
import Link from "next/link";

import { SupplierConnect } from "@/components/suppliers/supplier-connect";
import { CONNECTION_META, agoWords } from "@/components/suppliers/supplier-ui";
import { StatusPill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ACTIONS, ICONS } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/page-header";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { requestNow } from "@/lib/now";
import { SUPPLIER_PRESETS, presetFor } from "@/lib/suppliers/registry";
import { readSupplierSettings } from "@/lib/suppliers/service";

export const metadata: Metadata = { title: "Parts suppliers · Repairs helper" };
export const dynamic = "force-dynamic";

/**
 * Settings → Integrations → Suppliers.
 *
 * Connected suppliers first (status, parts, last sync, one way in to manage
 * each), then the three ways to connect one. Owner only: a supplier account is
 * buying prices and the power to order.
 */
export default async function SuppliersSettingsPage() {
  const { shopId } = await requireRole("OWNER");
  const [connections, vendors] = await Promise.all([
    db.supplierConnection.findMany({
      where: { shopId, status: { not: "disconnected" } },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        driver: true,
        status: true,
        lastSyncAt: true,
        lastError: true,
        partCount: true,
        settings: true,
        vendor: { select: { name: true, email: true } },
      },
    }),
    db.vendor.findMany({
      where: { shopId, active: true, OR: [{ supplierConnection: { is: null } }, { supplierConnection: { is: { status: "disconnected" } } }] },
      orderBy: { name: "asc" },
      select: { id: true, name: true, email: true },
    }),
  ]);
  const now = requestNow();

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        title="Parts suppliers"
        description="Look up parts with your suppliers' prices and stock, and send them purchase orders."
        breadcrumbs={[
          { label: "Settings", href: "/settings" },
          { label: "Integrations", href: "/settings?tab=integrations" },
          { label: "Suppliers" },
        ]}
        actions={
          connections.length > 0 ? (
            <Button variant="outline" asChild>
              <Link href="/inventory/find-part">
                <ACTIONS.search />
                Find a part
              </Link>
            </Button>
          ) : null
        }
      />

      {connections.length > 0 ? (
        <section className="flex flex-col gap-3" aria-labelledby="connected-heading">
          <h2 id="connected-heading" className="text-lead font-semibold text-foreground">
            Connected
          </h2>
          <Card>
            <ul className="divide-y divide-border">
              {connections.map((connection) => {
                const meta = CONNECTION_META[connection.status] ?? CONNECTION_META.connected;
                const settings = readSupplierSettings(connection.settings);
                const orderTo = settings.orderEmail || connection.vendor.email;
                return (
                  <li key={connection.id}>
                    <Link
                      href={`/settings/integrations/suppliers/${connection.id}`}
                      className="flex min-h-14 flex-col gap-1.5 px-4 py-3 transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                    >
                      <span className="flex min-w-0 flex-col gap-1">
                        <span className="flex flex-wrap items-center gap-2 text-[15px] font-semibold text-foreground">
                          {connection.vendor.name}
                          <StatusPill size="sm" tone={meta.tone} label={meta.label} />
                        </span>
                        <span className="text-[13px] text-muted-foreground">
                          {presetFor(connection.driver).label === connection.vendor.name
                            ? null
                            : `${presetFor(connection.driver).label} · `}
                          {connection.partCount.toLocaleString("en-US")} parts · synced {agoWords(connection.lastSyncAt?.toISOString() ?? null, now)}
                          {orderTo ? ` · orders to ${orderTo}` : " · no order email yet"}
                        </span>
                        {connection.lastError ? (
                          <span className="text-[13px] font-medium text-destructive">{connection.lastError}</span>
                        ) : null}
                      </span>
                      <span className="flex shrink-0 items-center gap-1 text-[14px] font-semibold text-foreground">
                        Manage
                        <ACTIONS.next aria-hidden className="size-4" />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
        </section>
      ) : null}

      <section className="flex flex-col gap-3" aria-labelledby="connect-heading">
        <div className="flex flex-col gap-0.5">
          <h2 id="connect-heading" className="text-lead font-semibold text-foreground">
            {connections.length > 0 ? "Connect another supplier" : "Connect a supplier"}
          </h2>
          <p className="text-[14px] text-muted-foreground">
            What each supplier offers today. Where there is no live connection, a price list and emailed orders work with any supplier.
          </p>
        </div>
        <SupplierConnect
          presets={SUPPLIER_PRESETS}
          vendors={vendors}
          connectedNames={connections.map((connection) => connection.vendor.name.toLowerCase())}
        />
      </section>

      <p className="flex items-start gap-2 text-[13px] leading-relaxed text-muted-foreground">
        <ICONS.security aria-hidden className="mt-0.5 size-4 shrink-0" />
        Supplier keys and price list links are stored encrypted and never shown again after you save them.
      </p>
    </div>
  );
}
