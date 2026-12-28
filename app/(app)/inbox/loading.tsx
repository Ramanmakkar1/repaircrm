import { ListPageSkeleton, RecordCardsSkeleton, Skeleton } from "@/components/ui/skeleton";

/** The inbox in grey: title, search, the two views, the conversations (and the open one beside them from a laptop up). */
export default function InboxLoading() {
  return (
    <div className="grid gap-4 lg:grid-cols-[22rem_minmax(0,1fr)] xl:grid-cols-[25rem_minmax(0,1fr)]">
      <ListPageSkeleton action={false} views={2}>
        <RecordCardsSkeleton count={5} />
      </ListPageSkeleton>
      <Skeleton className="hidden h-[28rem] rounded-xl lg:block" />
    </div>
  );
}
