import * as React from "react";
import { cn } from "@/lib/utils";

type BadgeTone = "neutral" | "primary" | "success" | "lime" | "coral" | "warning" | "danger" | "ink";

const TONE_MAP: Record<BadgeTone, string> = {
  neutral: "bg-surface-elevated text-text-secondary border-border",
  primary: "bg-primary-subtle text-primary border-primary/20",
  success: "bg-success-subtle text-success border-success/20",
  lime: "bg-success-lime text-success-lime-text border-transparent",
  coral: "bg-[#EF5350] text-white border-transparent",
  warning: "bg-warning-subtle text-warning border-warning/20",
  danger: "bg-danger-subtle text-danger border-danger/20",
  ink: "bg-ink text-ink-foreground border-ink",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap",
        TONE_MAP[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const APPOINTMENT_TONE: Record<string, BadgeTone> = {
  SCHEDULED: "neutral",
  CONFIRMED: "primary",
  ARRIVED: "warning",
  IN_PROGRESS: "ink",
  COMPLETED: "success",
  CANCELLED: "danger",
  NO_SHOW: "danger",
};

export function AppointmentStatusBadge({
  status,
  label,
}: {
  status: string;
  label: string;
}) {
  return <Badge tone={APPOINTMENT_TONE[status] ?? "neutral"}>{label}</Badge>;
}

const GENERIC_STATUS_TONE: Record<string, BadgeTone> = {
  PROPOSED: "neutral",
  DRAFT: "neutral",
  ACCEPTED: "primary",
  ISSUED: "primary",
  SCHEDULED: "primary",
  IN_PROGRESS: "warning",
  PARTIALLY_PAID: "warning",
  COMPLETED: "success",
  PAID: "success",
  ACTIVE: "success",
  FINALIZED: "success",
  CANCELLED: "danger",
  DECLINED: "danger",
  VOID: "danger",
  ARCHIVED: "neutral",
  INACTIVE: "warning",
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return <Badge tone={GENERIC_STATUS_TONE[status] ?? "neutral"}>{label ?? status}</Badge>;
}
