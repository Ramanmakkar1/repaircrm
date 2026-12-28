import { ListPageSkeleton, PictureTileGridSkeleton, Skeleton } from "@/components/ui/skeleton";

/** Stock in grey: title and Add, search, the views, the restock row, then the picture boxes. */
export default function InventoryLoading() {
  return (
    <ListPageSkeleton views={4}>
      <Skeleton className="h-[74px] rounded-xl" />
      <PictureTileGridSkeleton count={8} />
    </ListPageSkeleton>
  );
}
