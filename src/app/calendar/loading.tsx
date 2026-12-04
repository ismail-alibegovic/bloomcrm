import { Skeleton } from "@/components/ui/states";

export default function CalendarLoading() {
  return (
    <div className="min-h-screen bg-canvas">
      <div className="mx-auto max-w-[1440px] px-4 py-6 lg:px-7 space-y-4">
        <div className="h-14 rounded-full bg-surface border border-border animate-pulse" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Skeleton className="h-9 w-48" />
          <Skeleton className="h-10 w-64" />
        </div>
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-[580px] w-full" />
      </div>
    </div>
  );
}
