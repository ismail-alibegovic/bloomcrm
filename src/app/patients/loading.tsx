import { Skeleton } from "@/components/ui/states";

export default function PatientsLoading() {
  return (
    <div className="min-h-screen bg-canvas">
      <div className="mx-auto max-w-[1440px] px-4 py-6 lg:px-7 space-y-5">
        <div className="h-14 rounded-full bg-surface border border-border animate-pulse" />
        <div className="flex items-center justify-between gap-4">
          <Skeleton className="h-9 w-52" />
          <Skeleton className="h-10 w-36" />
        </div>
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-[460px] w-full" />
      </div>
    </div>
  );
}
