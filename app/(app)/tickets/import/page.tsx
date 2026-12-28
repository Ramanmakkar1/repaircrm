import type { Metadata } from "next";

import { ImportWizard } from "@/components/import/import-wizard";
import { PageHeader } from "@/components/ui/page-header";
import { requireRole } from "@/lib/auth";
import { commitRepairImportAction, previewRepairImportAction } from "./actions";

export const metadata: Metadata = { title: "Import repairs · Repairs helper" };

export default async function ImportRepairsPage() {
  // Owner only: it can add thousands of repairs and customers in one go.
  await requireRole("OWNER");

  return (
    // Same header as the other imports: the top bar carries Back.
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <PageHeader
        title="Import repairs"
        description="Bring your repair history over from RepairDesk, RepairShopr, Orderry, MyGadgetRepairs or any spreadsheet. Customers are not messaged, and nothing is added to your takings."
      />

      <ImportWizard
        kind="repairs"
        uploadUrl="/tickets/import/upload"
        sampleUrl="/tickets/import/sample"
        doneHref="/tickets?status=all&view=list"
        doneLabel="Open the repairs list"
        onPreview={previewRepairImportAction}
        onCommit={commitRepairImportAction}
      />
    </div>
  );
}
