import { ListPageSkeleton } from "@/components/ui/skeleton";

/** Customers in grey: title and Add, search, rows. */
export default function CustomersLoading() {
  return <ListPageSkeleton rows={9} />;
}
