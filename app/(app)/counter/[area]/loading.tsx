import { Skeleton } from "@/components/ui/skeleton";

/** A hub (Money, More tools...) in grey: its icon chip and title, then the compact row cards. */
export default function HubLoading() {
  return (
    <div role="status" aria-label="Loading" className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <div className="flex items-center gap-3">
        <Skeleton className="size-10 shrink-0 rounded-lg" />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-4 w-full max-w-sm" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            className="flex min-h-28 flex-col items-start gap-3 rounded-xl border border-border bg-surface p-3.5 sm:min-h-[72px] sm:flex-row sm:items-center sm:px-4 sm:py-3.5"
          >
            <Skeleton className="size-10 shrink-0 rounded-lg" />
            <div className="flex w-full min-w-0 flex-1 flex-col gap-1.5">
              <Skeleton className="h-4 w-3/5" />
              <Skeleton className="h-3.5 w-4/5" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
