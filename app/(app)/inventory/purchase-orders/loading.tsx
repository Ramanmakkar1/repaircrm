import { ListPageSkeleton } from "@/components/ui/skeleton";

/** Purchase orders in grey: title and New, search, the views, rows. */
export default function PurchaseOrdersLoading() {
  return <ListPageSkeleton views={4} rows={5} />;
}
