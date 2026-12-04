import { Skeleton } from "@/components/ui/states";

export default function PatientChartLoading() {
  return (
    <div className="min-h-screen bg-canvas">
      <div className="mx-auto max-w-[1440px] px-4 py-6 lg:px-7 space-y-5">
        <div className="h-14 rounded-full bg-surface border border-border animate-pulse" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-11 w-2/3" />
        <Skeleton className="h-[460px] w-full" />
      </div>
    </div>
  );
}
