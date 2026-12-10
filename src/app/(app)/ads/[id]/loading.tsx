import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="flex flex-col lg:h-[calc(100vh-3.5rem)]" aria-busy="true">
      <div className="flex h-12 shrink-0 items-center gap-3 border-b px-4 lg:px-6">
        <Skeleton className="h-5 w-64" />
        <Skeleton className="h-7 w-20" />
        <Skeleton className="h-7 w-32" />
      </div>
      <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div>
          <Skeleton className="aspect-video max-h-[70vh] w-full rounded-none" />
          <div className="flex h-[53px] items-center border-b px-4">
            <Skeleton className="h-2 w-full" />
          </div>
        </div>
        <div className="border-t lg:border-t-0 lg:border-l">
          <div className="flex h-12 items-center border-b px-4">
            <Skeleton className="h-4 w-24" />
          </div>
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex gap-2 border-b px-4 py-3">
              <Skeleton className="size-6 shrink-0 rounded-full" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="aspect-video w-24" />
                <Skeleton className="h-4 w-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
