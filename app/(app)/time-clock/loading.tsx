import { PageHeaderSkeleton, Skeleton } from "@/components/ui/skeleton";

/** The time clock in grey: title, your clock, the team's week. */
export default function TimeClockLoading() {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-6">
      <PageHeaderSkeleton description={false} />
      <Skeleton className="h-[188px] rounded-xl sm:h-[116px]" />
      <Skeleton className="h-12 rounded-xl" />
      <Skeleton className="h-64 rounded-xl" />
    </div>
  );
}
