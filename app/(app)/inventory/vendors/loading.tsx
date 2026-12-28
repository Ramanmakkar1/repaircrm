import { RecordCardsSkeleton, PageHeaderSkeleton } from "@/components/ui/skeleton";

/** Vendors are a 3-up card grid behind one count query. */
export default function VendorsLoading() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeaderSkeleton description={false} />
      <RecordCardsSkeleton count={6} />
    </div>
  );
}
