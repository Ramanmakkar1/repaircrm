import { Skeleton } from "@/components/ui/skeleton";

/**
 * Home, in grey: the greeting, the two big start buttons, the Needs you list,
 * the Today strip, the three area tabs and the picture tiles, each at the size
 * and place the real Home draws them, so nothing jumps when it lands.
 */
export default function HomeLoading() {
  return (
    <div role="status" aria-label="Loading Home" className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <div className="grid gap-5 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-6 xl:grid-cols-[19rem_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Skeleton className="h-8 w-44" />
            <Skeleton className="h-5 w-40" />
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
            <Skeleton className="min-h-24 rounded-2xl sm:min-h-20" />
            <Skeleton className="min-h-24 rounded-2xl sm:min-h-20" />
          </div>
          <div className="flex flex-col gap-2">
            <Skeleton className="h-5 w-32" />
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-1 lg:gap-1.5">
              {Array.from({ length: 4 }, (_, index) => (
                <Skeleton key={index} className="h-12 rounded-xl" />
              ))}
            </div>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <Skeleton className="h-[76px] rounded-2xl" />
          <Skeleton className="h-[70px] rounded-2xl" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="flex flex-col overflow-hidden rounded-2xl border border-border bg-surface">
                <Skeleton className="aspect-[16/10] w-full rounded-none" />
                <div className="flex flex-col gap-1.5 px-3 pb-3 pt-2.5 sm:px-4">
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
