import * as React from "react";
import { cn } from "@/lib/utils";

type BadgeTone =
  | "neutral"
  | "primary"
  | "olive"
  | "oak"
  | "success"
  | "lime"
  | "coral"
  | "warning"
  | "danger"
  | "info"
  | "ink";

const TONE_MAP: Record<BadgeTone, string> = {
  neutral: "bg-surface-elevated text-text-secondary border-border",
  primary: "bg-olive-soft text-text-primary border-primary/25",
  olive: "bg-olive-soft text-text-primary border-primary/25",
  oak: "bg-oak-subtle text-[#5C4529] border-oak/35",
  success: "bg-success-subtle text-success border-success/25",
  lime: "bg-olive-soft text-text-primary border-primary/20",
  coral: "bg-danger-subtle text-danger border-danger/25",
  warning: "bg-warning-subtle text-warning border-warning/25",
  danger: "bg-danger-subtle text-danger border-danger/25",
  info: "bg-info-subtle text-info border-info/25",
  ink: "bg-ink text-ink-foreground border-ink",
};

const DOT_COLOR_MAP: Record<BadgeTone, string> = {
  neutral: "bg-text-muted",
  primary: "bg-primary",
  olive: "bg-primary",
  oak: "bg-oak",
  success: "bg-success",
  lime: "bg-success",
  coral: "bg-danger",
  warning: "bg-warning",
  danger: "bg-danger",
  info: "bg-info",
  ink: "bg-white",
};

export function Badge({
  tone = "neutral",
  dot = false,
  className,
  children,
}: {
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap",
        TONE_MAP[tone],
        className,
      )}
    >
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", DOT_COLOR_MAP[tone])} aria-hidden="true" />}
      {children}
    </span>
  );
}

const APPOINTMENT_TONE: Record<string, BadgeTone> = {
  SCHEDULED: "neutral",
  CONFIRMED: "info",
  ARRIVED: "oak",
  IN_PROGRESS: "primary",
  COMPLETED: "success",
  CANCELLED: "danger",
  NO_SHOW: "warning",
};

export function AppointmentStatusBadge({
  status,
  label,
}: {
  status: string;
  label: string;
}) {
  return (
    <Badge tone={APPOINTMENT_TONE[status] ?? "neutral"} dot>
      {label}
    </Badge>
  );
}

const GENERIC_STATUS_TONE: Record<string, BadgeTone> = {
  PROPOSED: "neutral",
  DRAFT: "neutral",
  ACCEPTED: "oak",
  ISSUED: "info",
  SCHEDULED: "info",
  IN_PROGRESS: "primary",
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
  SUSPENDED: "danger",
  TRIAL: "oak",
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return (
    <Badge tone={GENERIC_STATUS_TONE[status] ?? "neutral"} dot>
      {label ?? status}
    </Badge>
  );
}
