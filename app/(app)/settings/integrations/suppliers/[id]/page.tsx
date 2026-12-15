import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SupplierManage } from "@/components/suppliers/supplier-manage";
import { Button } from "@/components/ui/button";
import { ACTIONS } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/page-header";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { requestNow } from "@/lib/now";
import { presetFor } from "@/lib/suppliers/registry";
import { credentialFlags, openCredentials } from "@/lib/suppliers/secrets";
import { readSupplierSettings } from "@/lib/suppliers/service";

export const metadata: Metadata = { title: "Supplier · Repairs helper" };
export const dynamic = "force-dynamic";

/** One connected supplier. Secrets are reduced to "saved / not saved" before anything renders. */
export default async function SupplierPage({ params }: { params: Promise<{ id: string }> }) {
  const { shopId } = await requireRole("OWNER");
  const { id } = await params;
  const connection = await db.supplierConnection.findFirst({
    where: { id, shopId, status: { not: "disconnected" } },
    select: {
      id: true,
      driver: true,
      status: true,
      credentials: true,
      settings: true,
      lastSyncAt: true,
      lastError: true,
      partCount: true,
      vendor: { select: { id: true, name: true, email: true, accountNumber: true } },
    },
  });
  if (!connection) notFound();

  const preset = presetFor(connection.driver);
  const settings = readSupplierSettings(connection.settings);
  const flags = credentialFlags(await openCredentials(connection.credentials));

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader
        title={connection.vendor.name}
        description="Price list, order email and connection for this supplier."
        breadcrumbs={[
          { label: "Settings", href: "/settings" },
          { label: "Suppliers", href: "/settings/integrations/suppliers" },
          { label: connection.vendor.name },
        ]}
        actions={
          <Button variant="outline" asChild>
            <Link href={`/inventory/find-part`}>
              <ACTIONS.search />
              Find a part
            </Link>
          </Button>
        }
      />
      <SupplierManage
        id={connection.id}
        vendorName={connection.vendor.name}
        driverLabel={preset.label}
        status={connection.status}
        partCount={connection.partCount}
        lastSyncAt={connection.lastSyncAt?.toISOString() ?? null}
        lastError={connection.lastError}
        lastImport={settings.lastImport ?? null}
        orderEmail={settings.orderEmail ?? connection.vendor.email ?? ""}
        accountNumber={connection.vendor.accountNumber ?? ""}
        region={settings.region === "ca" ? "ca" : "us"}
        hasApi={preset.hasApi}
        credentialsHelp={preset.credentialsHelp}
        saved={flags}
        nowMs={requestNow()}
      />
    </div>
  );
}
