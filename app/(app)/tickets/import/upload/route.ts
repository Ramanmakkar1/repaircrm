import { handleImportUpload } from "@/components/import/upload";

/** POST /tickets/import/upload — step 1 of the repair history importer. Owner only. */
export async function POST(request: Request) {
  return handleImportUpload(request, "repairs", ["OWNER"]);
}
