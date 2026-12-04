import { Skeleton } from "@/components/ui/states";

export default function DashboardLoading() {
  return (
    <div className="min-h-screen bg-canvas">
      <div className="mx-auto max-w-[1440px] px-4 py-6 lg:px-7 space-y-6">
        <div className="h-14 rounded-full bg-surface border border-border animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-3">
            <Skeleton className="h-11 w-3/4" />
            <Skeleton className="h-10 w-full" />
          </div>
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Skeleton className="lg:col-span-3 h-72 w-full" />
          <Skeleton className="lg:col-span-6 h-72 w-full" />
          <Skeleton className="lg:col-span-3 h-72 w-full" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Skeleton className="lg:col-span-4 h-64 w-full" />
          <Skeleton className="lg:col-span-5 h-64 w-full" />
          <Skeleton className="lg:col-span-3 h-64 w-full" />
        </div>
      </div>
    </div>
  );
}
