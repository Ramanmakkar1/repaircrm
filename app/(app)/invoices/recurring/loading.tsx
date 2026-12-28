import { ListPageSkeleton } from "@/components/ui/skeleton";

/** Recurring invoices in grey: title and New, search, the views, rows. */
export default function RecurringLoading() {
  return <ListPageSkeleton views={4} rows={3} />;
}
