import { PageHeaderSkeleton, Skeleton } from "@/components/ui/skeleton";

export default function InboxLoading() {
  return (
    <div className="flex flex-col gap-4">
      <PageHeaderSkeleton filters={2} />
      <div className="grid gap-4 lg:grid-cols-[22rem_minmax(0,1fr)] xl:grid-cols-[25rem_minmax(0,1fr)]">
        <Skeleton className="h-[28rem] rounded-xl" />
        <Skeleton className="hidden h-[28rem] rounded-xl lg:block" />
      </div>
    </div>
  );
}
