import { ListPageSkeleton } from "@/components/ui/skeleton";

/** Marketing in grey: title and New, the views, the campaigns. */
export default function MarketingLoading() {
  return <ListPageSkeleton search={false} views={3} rows={4} />;
}
