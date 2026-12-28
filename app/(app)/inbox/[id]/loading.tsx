import { Skeleton } from "@/components/ui/skeleton";

/** One conversation in grey: who it is, then messages from both sides (the list beside it from a laptop up). */
export default function ConversationLoading() {
  return (
    <div role="status" aria-label="Loading" className="grid gap-4 lg:grid-cols-[22rem_minmax(0,1fr)] xl:grid-cols-[25rem_minmax(0,1fr)]">
      <Skeleton className="hidden h-[28rem] rounded-xl lg:block" />
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4">
        <Skeleton className="h-6 w-44" />
        <Skeleton className="h-12 w-full max-w-xs rounded-lg" />
        <Skeleton className="ml-auto h-20 w-4/5 rounded-xl" />
        <Skeleton className="h-24 w-4/5 rounded-xl" />
        <Skeleton className="ml-auto h-16 w-3/5 rounded-xl" />
        <Skeleton className="h-24 rounded-lg" />
      </div>
    </div>
  );
}
