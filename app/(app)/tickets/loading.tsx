import { ListPageSkeleton, Skeleton } from "@/components/ui/skeleton";

/** Repairs in grey: title and New, the count line, search, then the board's columns. */
export default function TicketsLoading() {
  return (
    <ListPageSkeleton description>
      <div className="flex gap-3 overflow-hidden">
        {[0, 1, 2, 3].map((column) => (
          <div key={column} className="flex w-[17.5rem] shrink-0 flex-col gap-2 rounded-xl bg-surface-hover p-2 lg:w-auto lg:flex-1">
            <Skeleton className="m-1 h-5 w-24 bg-surface" />
            {[0, 1, 2].map((card) => (
              <Skeleton key={card} className="h-40 rounded-lg bg-surface" />
            ))}
          </div>
        ))}
      </div>
    </ListPageSkeleton>
  );
}
