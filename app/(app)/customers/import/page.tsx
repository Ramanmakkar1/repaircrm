import type { Metadata } from "next";

import Link from "next/link";

import { ImportWizard } from "@/components/import/import-wizard";
import { PageHeader } from "@/components/ui/page-header";
import { requireRole } from "@/lib/auth";
import {
  commitCustomerImportAction,
  previewCustomerImportAction,
} from "./actions";

export const metadata: Metadata = { title: "Import customers · Repairs helper" };

export default async function ImportCustomersPage() {
  // Front desk keeps the customer book, so they can bring one in too.
  const { role } = await requireRole("OWNER", "FRONT_DESK");

  return (
    // Same header as the product import: the top bar carries Back, so no breadcrumb trail here.
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <PageHeader
        title="Import customers"
        description="Bring your customer list over from a spreadsheet or another system."
      />

      <ImportWizard
        kind="customers"
        uploadUrl="/customers/import/upload"
        sampleUrl="/customers/import/sample"
        doneHref="/customers"
        doneLabel="Open the customer list"
        onPreview={previewCustomerImportAction}
        onCommit={commitCustomerImportAction}
      />

      {role === "OWNER" ? (
        <p className="text-[14px] pointer-coarse:text-base text-muted-foreground">
          Moving from another system?{" "}
          <Link href="/tickets/import" data-touch-control className="inline-flex min-h-10 items-center font-semibold text-foreground underline underline-offset-4">
            Import your old repairs too
          </Link>
        </p>
      ) : null}
    </div>
  );
}
