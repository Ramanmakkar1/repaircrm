import { ListPageSkeleton } from "@/components/ui/skeleton";

/** Suppliers in grey: title and Add, search, rows. */
export default function VendorsLoading() {
  return <ListPageSkeleton rows={6} />;
}
