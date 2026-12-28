import { ListPageSkeleton } from "@/components/ui/skeleton";

/** Quotes in grey: title and New, search, the views, rows. */
export default function EstimatesLoading() {
  return <ListPageSkeleton views={5} />;
}
