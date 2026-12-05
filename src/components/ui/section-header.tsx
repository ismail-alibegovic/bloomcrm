import * as React from "react";
import { cn } from "@/lib/utils";

type IconTone = "primary" | "oak" | "success" | "warning" | "danger" | "neutral";

const TONE_CLASSES: Record<IconTone, string> = {
  primary: "text-primary bg-olive-soft/75 border-primary/15",
  oak: "text-oak bg-oak-subtle border-oak/25",
  success: "text-success bg-success-subtle border-success/20",
  warning: "text-warning bg-warning-subtle border-warning/20",
  danger: "text-danger bg-danger-subtle border-danger/20",
  neutral: "text-text-secondary bg-canvas border-border",
};

export function SectionIconBadge({
  icon: Icon,
  tone = "neutral",
  className,
}: {
  icon: React.ComponentType<{ className?: string }>;
  tone?: IconTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border",
        TONE_CLASSES[tone],
        className,
      )}
      aria-hidden="true"
    >
      <Icon className="h-4 w-4" />
    </span>
  );
}

export function PageHeader({
  icon: Icon,
  title,
  subtitle,
  badge,
  actions,
  className,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3.5 lg:flex-row lg:items-end lg:justify-between",
        className,
      )}
    >
      <div className="flex items-start gap-3.5 min-w-0">
        {Icon && (
          <span
            className="hidden sm:inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-primary shadow-card mt-0.5"
            aria-hidden="true"
          >
            <Icon className="h-5 w-5" />
          </span>
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl sm:text-[30px] font-normal tracking-[-0.025em] leading-tight text-text-primary">
              {title}
            </h1>
            {badge}
          </div>
          {subtitle && (
            <p className="mt-1 text-xs sm:text-[13px] text-text-muted leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
      )}
    </div>
  );
}

export function StatCard({
  label,
  value,
  icon: Icon,
  tone = "neutral",
  valueClassName,
  sublabel,
  className,
}: {
  label: string;
  value: React.ReactNode;
  icon: React.ComponentType<{ className?: string }>;
  tone?: IconTone;
  valueClassName?: string;
  sublabel?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-card border border-border bg-surface p-5 shadow-card flex flex-col justify-between min-h-[112px]",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-text-muted">{label}</span>
        <SectionIconBadge icon={Icon} tone={tone} />
      </div>
      <div className="mt-3">
        <p
          className={cn(
            "font-display text-2xl sm:text-[28px] font-normal tracking-[-0.02em] tabular-nums leading-tight text-text-primary",
            valueClassName,
          )}
        >
          {value}
        </p>
        {sublabel && <p className="mt-0.5 text-[11px] text-text-muted">{sublabel}</p>}
      </div>
    </div>
  );
}
