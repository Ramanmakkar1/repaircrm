import { ListPageSkeleton } from "@/components/ui/skeleton";

/** Enquiries in grey: title and New, search, the views, rows. */
export default function LeadsLoading() {
  return <ListPageSkeleton views={5} rows={6} />;
}
