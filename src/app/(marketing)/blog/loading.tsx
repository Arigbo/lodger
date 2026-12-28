import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading articles">
      <div className="border-b bg-[#0d0f08]">
        <div className="mx-auto max-w-7xl space-y-4 px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
          <Skeleton className="h-4 w-32 bg-white/10" />
          <Skeleton className="h-14 w-3/4 bg-white/10" />
          <Skeleton className="h-6 w-1/2 bg-white/10" />
        </div>
      </div>
      <div className="mx-auto grid max-w-7xl gap-x-6 gap-y-12 px-4 py-16 sm:grid-cols-2 sm:px-6 lg:grid-cols-3 lg:px-8">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="space-y-3">
            <Skeleton className="aspect-[16/10] rounded-2xl" />
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-6 w-5/6" />
            <Skeleton className="h-4 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
