import { ListPageSkeleton } from "@/components/ui/skeleton";

/** Invoices in grey: title and New, search, the views, rows. */
export default function InvoicesLoading() {
  return <ListPageSkeleton views={6} />;
}
