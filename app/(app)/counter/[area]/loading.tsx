import { PageHeaderSkeleton, Skeleton } from "@/components/ui/skeleton";

/** A hub (Money, More tools...) in grey: its title, then groups of rows. */
export default function HubLoading() {
  return (
    <div role="status" aria-label="Loading" className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <PageHeaderSkeleton description={false} />
      {[4, 4, 3].map((rows, group) => (
        <div key={group} className="grid gap-2.5 lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-6">
          <Skeleton className="h-5 w-24 lg:mt-4" />
          <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
            {Array.from({ length: rows }, (_, index) => (
              <div key={index} className="flex min-h-16 items-center gap-3.5 px-4">
                <Skeleton className="size-6 shrink-0" />
                <Skeleton className="h-4 w-40" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
