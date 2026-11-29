import { Skeleton } from "@/components/ui/skeleton";

/**
 * Home, in grey: the greeting and its line, the two start buttons, the numbers
 * strip, Up next, and the Today column, each at the size and place the real
 * Home draws them, so nothing jumps when it lands.
 */
export default function HomeLoading() {
  return (
    <div role="status" aria-label="Loading Home" className="@container/home mx-auto flex w-full max-w-7xl flex-col gap-5 pb-4">
      <div className="flex flex-col gap-4 @2xl/home:flex-row @2xl/home:items-end @2xl/home:justify-between">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-5 w-72 max-w-full" />
        </div>
        <div className="grid grid-cols-2 gap-3 @2xl/home:flex">
          <Skeleton className="h-12 rounded-md @2xl/home:w-40" />
          <Skeleton className="h-12 rounded-md @2xl/home:w-36" />
        </div>
      </div>
      <Skeleton className="h-[164px] rounded-lg @xl/home:h-20" />
      <div className="grid items-start gap-5 @3xl/home:grid-cols-[minmax(0,1fr)_18rem] @5xl/home:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-5">
          <Skeleton className="h-36 rounded-lg" />
          <Skeleton className="h-64 rounded-lg" />
        </div>
        <Skeleton className="h-44 rounded-lg" />
      </div>
    </div>
  );
}
