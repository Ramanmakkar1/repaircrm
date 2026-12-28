import { ListPageSkeleton, Skeleton } from "@/components/ui/skeleton";

/** Reports in grey: title and Export, the period, the panel of figures, the first chart. */
export default function ReportsLoading() {
  return (
    <ListPageSkeleton description search={false} views={5}>
      <Skeleton className="h-[430px] rounded-xl sm:h-[300px]" />
      <Skeleton className="h-80 rounded-xl" />
    </ListPageSkeleton>
  );
}
