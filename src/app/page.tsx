"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BarChart3,
  Calendar,
  CalendarX2,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Plus,
  Stethoscope,
  UserPlus,
} from "lucide-react";
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatMoneyMinor } from "@/lib/money";
import {
  formatAppointmentCount,
  formatClinicTime,
  formatClinicWeekdayDate,
  formatDurationMinutes,
  formatShortMonth,
} from "@/lib/i18n/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AppointmentStatusBadge, Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import type { DeltaTone, NextPatientRelation } from "@/lib/analytics/dashboard-metrics";

interface DashboardData {
  clinicTimezone?: string;
  kpis: {
    todayAppointments: number;
    appointmentsThisWeek: number;
    canceledAppointments: number;
    canceledDeltaPct?: number | null;
    canceledTone?: DeltaTone;
    proceduresCompleted: number;
    completedToday: number;
    totalVisits30d: number;
    totalCompleted30d?: number;
    totalNonCancelled30d?: number;
    newPatientsThisMonth: number;
    newPatients30d?: number;
    totalPatients: number;
    activePatients: number;
    treatedPatients: number;
    returningPatients: number;
    singleVisitPatients?: number;
    noCompletedVisitPatients?: number;
    chairUtilizationPct: number;
    dentistUtilizationPct: number;
    completionRatePct: number;
    monthGrowthPct: number;
    monthRevenueMinor: number | null;
    monthPaidMinor: number | null;
    outstandingMinor: number | null;
  };
  utilization?: {
    chair: { pct: number; bookedMinutes: number; capacityMinutes: number; activeCount: number };
    dentist: { pct: number; bookedMinutes: number; capacityMinutes: number; scheduledToday: number; totalCount: number };
  };
  financialComparison?: {
    currentMtdMinor: number;
    prevMtdMinor: number;
    pct: number | null;
    tone: DeltaTone;
    hasBaseline: boolean;
  };
  todaySchedule: Array<{
    id: string;
    startTime: string;
    endTime: string;
    durationMinutes: number;
    status: string;
    patientId: string;
    patientName: string;
    patientNumber: string;
    dentistName: string;
    chairName: string;
    chairColor: string;
    serviceNameBs: string;
    serviceNameEn: string;
    serviceColor: string;
  }>;
  nextPatient: {
    appointmentId: string;
    relation?: NextPatientRelation;
    patientId: string;
    patientName: string;
    patientNumber: string;
    startTime: string;
    endTime?: string;
    status: string;
    serviceNameBs: string;
    serviceNameEn: string;
    dentistName: string;
    chairName: string;
    chairColor?: string;
    clinicalAlertBanner: string | null;
  } | null;
  analytics: {
    revenueTrend: Array<{ month: string; revenueMinor: number; paidMinor: number }>;
    appointmentTrend: Array<{ date: string; scheduled: number; completed: number; cancelled: number }>;
    treatmentDistribution: Array<{ serviceId: string | null; nameBs: string; nameEn: string; color: string; count: number }>;
  };
  pendingActions: {
    unconfirmedAppointments: Array<{ id: string; patientId: string; patientName: string; startTime: string }>;
    unpaidInvoices: Array<{ id: string; invoiceNumber: string; patientId: string; patientName: string; balanceMinor: number; currency: string }>;
    draftNotesCount: number;
    pendingPlansCount: number;
  };
}

function deltaToneToBadge(tone: DeltaTone | undefined) {
  if (tone === "positive") return "success" as const;
  if (tone === "negative") return "danger" as const;
  return "neutral" as const;
}

export default function DashboardPage() {
  const { user, can } = useAuth();
  const { locale, t } = useI18n();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed");
      setData(await res.json());
    } catch {
      setError(t.common.errorLoad);
    } finally {
      setLoading(false);
    }
  }, [t.common.errorLoad]);

  useEffect(() => {
    if (user?.clinicId) {
      void loadDashboard();
    }
  }, [user?.clinicId, loadDashboard]);

  const handleQuickStatus = async (appointmentId: string, status: string) => {
    const res = await fetch(`/api/appointments/${appointmentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      toast.success(t.appointmentStatuses[status as keyof typeof t.appointmentStatuses] || status);
      void loadDashboard();
    } else {
      toast.error(t.common.errorLoad);
    }
  };

  const todayDate = new Date();
  const clinicTz = data?.clinicTimezone || user?.clinicTimezone || "Europe/Sarajevo";
  const currency = user?.clinicCurrency || "BAM";
  const firstNameShort = user?.fullName?.split(" ").slice(0, 2).join(" ") || "";

  const rawTrend = data?.analytics.revenueTrend ?? [];
  const chartData = rawTrend.map((m, idx) => {
    const monthNum = Number(m.month.slice(5)) - 1;
    return {
      label: formatShortMonth(monthNum, locale),
      billedMinor: m.revenueMinor,
      paidMinor: m.paidMinor,
      billedMajor: Math.round(m.revenueMinor / 100),
      paidMajor: Math.round(m.paidMinor / 100),
      isCurrent: idx === rawTrend.length - 1,
    };
  });

  const totalP = data?.kpis.totalPatients ?? 0;
  const returningP = data?.kpis.returningPatients ?? 0;
  const singleVisitP = data?.kpis.singleVisitPatients ?? 0;
  const noCompletedP =
    data?.kpis.noCompletedVisitPatients ?? Math.max(0, totalP - returningP - singleVisitP);
  const safeDenom = Math.max(1, totalP);
  const returningPct = Math.round((returningP / safeDenom) * 100);
  const singlePct = Math.round((singleVisitP / safeDenom) * 100);
  const noCompletedPct = Math.max(0, 100 - returningPct - singlePct);

  const nextRelationLabel =
    data?.nextPatient?.relation === "in_progress"
      ? t.dashboard.inProgressNow
      : data?.nextPatient?.relation === "arrived"
        ? t.dashboard.patientWaiting
        : t.dashboard.nextScheduled;

  const finComp = data?.financialComparison;

  return (
    <AppShell>
      <div className="mx-auto max-w-[1440px] space-y-5">
        {/* Compact Operational Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-text-primary">
              {t.dashboard.welcomeBack} {firstNameShort}
            </h1>
            <p className="mt-0.5 text-xs text-text-muted">
              {formatClinicWeekdayDate(todayDate, locale, clinicTz)}
              {user?.clinicName ? ` · ${user.clinicName}` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {can("appointments:write") && (
              <Link href="/calendar?new=1">
                <Button variant="primary" size="md">
                  <Plus className="h-4 w-4" />
                  {t.topbar.newAppointment}
                </Button>
              </Link>
            )}
            {can("patients:write") && (
              <Link href="/patients?new=1">
                <Button variant="secondary" size="md">
                  <UserPlus className="h-4 w-4" />
                  {t.topbar.newPatient}
                </Button>
              </Link>
            )}
            {can("reports:read") && (
              <Link href="/reports">
                <Button variant="ghost" size="md">
                  <BarChart3 className="h-4 w-4" />
                  {t.nav.reports}
                </Button>
              </Link>
            )}
          </div>
        </div>

        {error && <ErrorState title={error} onRetry={loadDashboard} retryLabel={t.common.retry} />}

        {loading || !data ? (
          <div className="space-y-5">
            <div className="grid gap-5 lg:grid-cols-12">
              <Skeleton className="h-80 lg:col-span-8 rounded-card" />
              <Skeleton className="h-80 lg:col-span-4 rounded-card" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Skeleton className="h-24 rounded-card" />
              <Skeleton className="h-24 rounded-card" />
              <Skeleton className="h-24 rounded-card" />
              <Skeleton className="h-24 rounded-card" />
            </div>
          </div>
        ) : (
          <>
            {/* PRIORITY 1–3: Today's Schedule (Left 8) + Next Patient & Pending Actions (Right 4) */}
            <div className="grid gap-5 lg:grid-cols-12 items-start">
              {/* 1. Today's Schedule */}
              <Card className="lg:col-span-8 min-w-0">
                <CardHeader className="border-b border-border-subtle">
                  <div className="flex items-center gap-2.5">
                    <CardTitle>{t.dashboard.todaySchedule}</CardTitle>
                    <Badge tone="neutral">
                      {formatAppointmentCount(data.todaySchedule.length, locale)}
                    </Badge>
                  </div>
                  <Link
                    href="/calendar"
                    className="text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded"
                  >
                    {t.dashboard.viewCalendar} →
                  </Link>
                </CardHeader>
                <CardContent className="pt-2">
                  {data.todaySchedule.length === 0 ? (
                    <div className="py-4">
                      <EmptyState
                        icon={Calendar}
                        title={t.calendar.emptyDayTitle}
                        description={t.calendar.emptyDayHint}
                        action={
                          can("appointments:write") ? (
                            <Link href="/calendar?new=1">
                              <Button size="sm" variant="primary">
                                <Plus className="h-3.5 w-3.5" />
                                {t.topbar.newAppointment}
                              </Button>
                            </Link>
                          ) : undefined
                        }
                      />
                    </div>
                  ) : (
                    <div className="divide-y divide-border-subtle">
                      {data.todaySchedule.map((item) => {
                        const statusLabel =
                          t.appointmentStatuses[item.status as keyof typeof t.appointmentStatuses] ||
                          item.status;
                        return (
                          <div
                            key={item.id}
                            className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-16 shrink-0 tabular-nums">
                                <p className="text-xs font-semibold text-text-primary">
                                  {formatClinicTime(item.startTime, clinicTz)}
                                </p>
                                <p className="text-[11px] text-text-muted">
                                  {formatDurationMinutes(item.durationMinutes)}
                                </p>
                              </div>
                              <span
                                className="h-7 w-1 rounded-full shrink-0"
                                style={{ backgroundColor: item.chairColor }}
                                title={item.chairName}
                                aria-hidden="true"
                              />
                              <div className="min-w-0">
                                <Link
                                  href={`/patients/${item.patientId}`}
                                  className="block truncate text-sm font-medium text-text-primary hover:text-primary"
                                >
                                  {item.patientName}
                                </Link>
                                <p className="truncate text-xs text-text-muted">
                                  {locale === "bs" ? item.serviceNameBs : item.serviceNameEn} ·{" "}
                                  {item.dentistName} · {item.chairName}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <AppointmentStatusBadge status={item.status} label={statusLabel} />
                              {can("appointments:write") && item.status === "SCHEDULED" && (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => void handleQuickStatus(item.id, "CONFIRMED")}
                                >
                                  {t.dashboard.confirmAction}
                                </Button>
                              )}
                              {can("appointments:write") && item.status === "CONFIRMED" && (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => void handleQuickStatus(item.id, "ARRIVED")}
                                >
                                  {t.calendar.markArrived}
                                </Button>
                              )}
                              {can("clinical_notes:write") &&
                                (item.status === "ARRIVED" || item.status === "IN_PROGRESS") && (
                                  <Link href={`/patients/${item.patientId}?tab=clinical`}>
                                    <Button size="sm" variant="subtle">
                                      {t.dashboard.openChart}
                                    </Button>
                                  </Link>
                                )}
                              {can("appointments:write") && item.status === "IN_PROGRESS" && (
                                <Button
                                  size="sm"
                                  variant="primary"
                                  onClick={() => void handleQuickStatus(item.id, "COMPLETED")}
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  {t.calendar.markCompleted}
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Right Column: 2. Next Relevant Patient + 3. Pending Actions */}
              <div className="lg:col-span-4 min-w-0 space-y-5">
                {/* 2. Next Patient Card — Solid Pale Olive Surface, No Gradients/Orbs */}
                <div className="rounded-card border border-primary/25 bg-olive-soft p-5 shadow-card">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-[15px] font-semibold text-text-primary">
                      {t.dashboard.nextPatient}
                    </h2>
                    {data.nextPatient && (
                      <Badge
                        tone={data.nextPatient.relation === "in_progress" ? "ink" : "oak"}
                        dot
                      >
                        {nextRelationLabel} · {formatClinicTime(data.nextPatient.startTime, clinicTz)}
                      </Badge>
                    )}
                  </div>

                  <div className="mt-3 rounded-panel border border-border bg-surface p-3.5">
                    {!data.nextPatient ? (
                      <div className="space-y-2 py-1">
                        <p className="text-xs text-text-muted">{t.dashboard.noNextPatient}</p>
                        <Link
                          href="/calendar"
                          className="inline-flex text-xs font-medium text-primary hover:underline"
                        >
                          {t.dashboard.viewCalendar} →
                        </Link>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-display text-sm font-semibold text-text-primary truncate">
                            {data.nextPatient.patientName}
                          </p>
                          <span className="text-[11px] font-medium tabular-nums text-text-muted shrink-0">
                            {data.nextPatient.patientNumber}
                          </span>
                        </div>
                        <p className="text-xs text-text-secondary">
                          {locale === "bs"
                            ? data.nextPatient.serviceNameBs
                            : data.nextPatient.serviceNameEn}
                        </p>
                        <p className="flex items-center gap-1.5 text-[11px] text-text-muted">
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                          <span className="tabular-nums">
                            {formatClinicTime(data.nextPatient.startTime, clinicTz)}
                            {data.nextPatient.endTime
                              ? `–${formatClinicTime(data.nextPatient.endTime, clinicTz)}`
                              : ""}
                          </span>
                          <span>· {data.nextPatient.chairName} · {data.nextPatient.dentistName}</span>
                        </p>
                        {data.nextPatient.clinicalAlertBanner && (
                          <div className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-danger/25 bg-danger-subtle px-2.5 py-0.5 text-[11px] font-semibold text-danger">
                            <AlertTriangle className="h-3 w-3 shrink-0" />
                            <span>{data.nextPatient.clinicalAlertBanner}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {data.nextPatient && (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <Link href={`/patients/${data.nextPatient.patientId}`} className="flex-1 min-w-[120px]">
                        <Button variant="primary" size="sm" className="w-full">
                          <FileText className="h-3.5 w-3.5" />
                          {t.dashboard.openChart}
                        </Button>
                      </Link>
                      <Link href={`/patients/${data.nextPatient.patientId}?tab=odontogram`}>
                        <Button variant="secondary" size="sm">
                          <Stethoscope className="h-3.5 w-3.5" />
                          {t.dashboard.openOdontogram}
                        </Button>
                      </Link>
                    </div>
                  )}
                </div>

                {/* 3. Pending Actions */}
                <Card>
                  <CardHeader>
                    <CardTitle>{t.dashboard.pendingActions}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2.5">
                    <Link
                      href="/patients"
                      className="flex items-center justify-between rounded-control border border-border-subtle bg-surface-elevated/60 px-3 py-2 text-xs hover:bg-surface-elevated transition-colors"
                    >
                      <span className="text-text-secondary font-medium">
                        {t.dashboard.draftClinicalNotes}
                      </span>
                      <Badge tone={data.pendingActions.draftNotesCount > 0 ? "warning" : "neutral"}>
                        <span className="tabular-nums">{data.pendingActions.draftNotesCount}</span>
                      </Badge>
                    </Link>

                    <Link
                      href="/treatments"
                      className="flex items-center justify-between rounded-control border border-border-subtle bg-surface-elevated/60 px-3 py-2 text-xs hover:bg-surface-elevated transition-colors"
                    >
                      <span className="text-text-secondary font-medium">
                        {t.dashboard.pendingPlans}
                      </span>
                      <Badge tone={data.pendingActions.pendingPlansCount > 0 ? "oak" : "neutral"}>
                        <span className="tabular-nums">{data.pendingActions.pendingPlansCount}</span>
                      </Badge>
                    </Link>

                    {data.pendingActions.unconfirmedAppointments.length > 0 && (
                      <div className="space-y-1.5 pt-1.5 border-t border-border-subtle">
                        <div className="flex items-center justify-between">
                          <p className="text-[11px] font-semibold text-text-muted">
                            {t.dashboard.unconfirmedAppointments}
                          </p>
                          <span className="text-[11px] font-semibold tabular-nums text-text-secondary">
                            {data.pendingActions.unconfirmedAppointments.length}
                          </span>
                        </div>
                        {data.pendingActions.unconfirmedAppointments.slice(0, 3).map((a) => (
                          <div
                            key={a.id}
                            className="flex items-center justify-between gap-2 rounded-control border border-border px-2.5 py-1.5 text-xs"
                          >
                            <Link
                              href={`/patients/${a.patientId}`}
                              className="truncate font-medium text-text-primary hover:text-primary"
                            >
                              <span className="tabular-nums">{formatClinicTime(a.startTime, clinicTz)}</span> · {a.patientName}
                            </Link>
                            {can("appointments:write") && (
                              <button
                                type="button"
                                onClick={() => void handleQuickStatus(a.id, "CONFIRMED")}
                                className="shrink-0 text-[11px] font-semibold text-primary hover:underline"
                              >
                                {t.dashboard.confirmAction}
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {data.pendingActions.unpaidInvoices.length > 0 && (
                      <div className="space-y-1.5 pt-1.5 border-t border-border-subtle">
                        <div className="flex items-center justify-between">
                          <p className="text-[11px] font-semibold text-text-muted">
                            {t.dashboard.unpaidInvoices}
                          </p>
                          <Link href="/billing" className="text-[11px] font-medium text-primary hover:underline">
                            {t.dashboard.openAction} →
                          </Link>
                        </div>
                        {data.pendingActions.unpaidInvoices.slice(0, 3).map((inv) => (
                          <Link
                            key={inv.id}
                            href={`/patients/${inv.patientId}?tab=billing`}
                            className="flex items-center justify-between rounded-control border border-border px-2.5 py-1.5 text-xs hover:bg-surface-elevated"
                          >
                            <span className="truncate font-medium text-text-primary">{inv.patientName}</span>
                            <span className="font-semibold tabular-nums text-warning shrink-0 ml-2">
                              {formatMoneyMinor(inv.balanceMinor, inv.currency, locale)}
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* PRIORITY 4: Compact Summary KPIs (Explicit Periods & Semantic Delta Colors) */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-text-secondary">{t.dashboard.todayAppointments}</p>
                  <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-text-primary">
                    {data.kpis.completedToday}
                    <span className="text-sm font-normal text-text-muted"> / {data.kpis.todayAppointments}</span>
                  </p>
                  <p className="mt-1 text-[11px] text-text-muted">{t.dashboard.periodToday}</p>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-olive-soft text-primary">
                  <Calendar className="h-4 w-4" />
                </div>
              </Card>

              <Card className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-text-secondary">{t.dashboard.appointmentsThisWeek}</p>
                  <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-text-primary">
                    {data.kpis.appointmentsThisWeek}
                  </p>
                  <p className="mt-1 text-[11px] text-text-muted">{t.dashboard.periodThisWeek}</p>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-surface-elevated text-text-secondary">
                  <Clock className="h-4 w-4" />
                </div>
              </Card>

              <Card className="p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-medium text-text-secondary">{t.dashboard.canceledAppointments}</p>
                    {data.kpis.canceledDeltaPct !== null && data.kpis.canceledDeltaPct !== undefined && (
                      <Badge tone={deltaToneToBadge(data.kpis.canceledTone)}>
                        {data.kpis.canceledDeltaPct > 0 ? "+" : ""}
                        {data.kpis.canceledDeltaPct}%
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-text-primary">
                    {data.kpis.canceledAppointments}
                  </p>
                  <p className="mt-1 text-[11px] text-text-muted">{t.dashboard.periodLast30Days}</p>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-oak-subtle text-[#5C4529]">
                  <CalendarX2 className="h-4 w-4" />
                </div>
              </Card>

              <Card className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-text-secondary">{t.dashboard.proceduresCompleted}</p>
                  <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-text-primary">
                    {data.kpis.proceduresCompleted}
                  </p>
                  <p className="mt-1 text-[11px] text-text-muted">{t.dashboard.periodLast30Days}</p>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-olive-soft text-primary">
                  <ClipboardCheck className="h-4 w-4" />
                </div>
              </Card>
            </div>

            {/* PRIORITY 5: Financial Snapshot + Utilization & Mutually Exclusive Patient Breakdown */}
            <div className="grid gap-5 lg:grid-cols-12">
              {/* Financial Snapshot */}
              <Card className="lg:col-span-7 min-w-0">
                <CardHeader className="flex-wrap">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle>{t.dashboard.financialSnapshot}</CardTitle>
                    {finComp?.hasBaseline && finComp.pct !== null ? (
                      <Badge tone={deltaToneToBadge(finComp.tone)}>
                        {finComp.pct >= 0 ? "↑" : "↓"} {Math.abs(finComp.pct)}%{" "}
                        {t.dashboard.mtdVsPrevMtd}
                      </Badge>
                    ) : (
                      <Badge tone="neutral">{t.dashboard.noComparisonBaseline}</Badge>
                    )}
                  </div>
                  <Badge tone="oak">
                    {chartData[0]?.label || ""} – {chartData[chartData.length - 1]?.label || ""} · {t.dashboard.periodLast6Months}
                  </Badge>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-5 sm:grid-cols-12 items-end">
                    <div className="sm:col-span-4 space-y-3 border-b sm:border-b-0 sm:border-r border-border-subtle pb-3 sm:pb-0 sm:pr-4">
                      <div>
                        <p className="text-xs text-text-muted">{t.dashboard.billedTotal}</p>
                        <p className="mt-0.5 font-display text-xl font-semibold tabular-nums text-text-primary">
                          {data.kpis.monthRevenueMinor !== null
                            ? formatMoneyMinor(data.kpis.monthRevenueMinor, currency, locale)
                            : "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-text-muted">{t.dashboard.collectedTotal}</p>
                        <p className="mt-0.5 font-display text-xl font-semibold tabular-nums text-success">
                          {data.kpis.monthPaidMinor !== null
                            ? formatMoneyMinor(data.kpis.monthPaidMinor, currency, locale)
                            : "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-text-muted">{t.dashboard.outstandingTotal}</p>
                        <p className="mt-0.5 font-display text-xl font-semibold tabular-nums text-warning">
                          {data.kpis.outstandingMinor !== null
                            ? formatMoneyMinor(data.kpis.outstandingMinor, currency, locale)
                            : "—"}
                        </p>
                      </div>
                    </div>

                    <div className="sm:col-span-8 h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData} barGap={4} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}>
                          <XAxis dataKey="label" axisLine={false} tickLine={false} fontSize={12} stroke="#697064" />
                          <YAxis axisLine={false} tickLine={false} fontSize={11} width={44} stroke="#697064" />
                          <RechartsTooltip
                            contentStyle={{
                              backgroundColor: "#FFFFFF",
                              border: "1px solid #DFE3D8",
                              borderRadius: "10px",
                              fontSize: "12px",
                            }}
                            formatter={(val: unknown, name: string) => [
                              `${Number(val ?? 0).toLocaleString(locale === "bs" ? "de-DE" : "en-US")} ${currency}`,
                              name === "billedMajor" ? t.dashboard.billedTotal : t.dashboard.collectedTotal,
                            ]}
                          />
                          <Bar dataKey="billedMajor" name="billedMajor" radius={[8, 8, 2, 2]} barSize={20} isAnimationActive={false}>
                            {chartData.map((entry, idx) => (
                              <Cell
                                key={`billed-${idx}`}
                                fill={entry.isCurrent ? "#65744D" : "#DCE3CD"}
                              />
                            ))}
                          </Bar>
                          <Bar
                            dataKey="paidMajor"
                            name="paidMajor"
                            fill="#B99870"
                            radius={[8, 8, 2, 2]}
                            barSize={14}
                            isAnimationActive={false}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Utilization & Mutually Exclusive Patient Breakdown */}
              <div className="lg:col-span-5 min-w-0 space-y-5">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle>{t.dashboard.utilizationAndCompletion}</CardTitle>
                    <Badge tone="neutral">{t.dashboard.periodToday}</Badge>
                  </CardHeader>
                  <CardContent className="space-y-3.5">
                    <div>
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="font-medium text-text-primary">{t.dashboard.chairsLabel}</span>
                        <span className="tabular-nums font-semibold text-text-primary">
                          {data.utilization?.chair.pct ?? data.kpis.chairUtilizationPct}%
                          <span className="ml-1.5 font-normal text-text-muted">
                            ({data.utilization?.chair.bookedMinutes ?? 0} /{" "}
                            {data.utilization?.chair.capacityMinutes ?? 0} min)
                          </span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-surface-elevated">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${data.utilization?.chair.pct ?? data.kpis.chairUtilizationPct}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="font-medium text-text-primary">{t.dashboard.dentistsLabel}</span>
                        <span className="tabular-nums font-semibold text-text-primary">
                          {data.utilization?.dentist.pct ?? data.kpis.dentistUtilizationPct}%
                          <span className="ml-1.5 font-normal text-text-muted">
                            ({data.utilization?.dentist.bookedMinutes ?? 0} /{" "}
                            {data.utilization?.dentist.capacityMinutes ?? 0} min ·{" "}
                            {data.utilization?.dentist.scheduledToday ?? 0}/
                            {data.utilization?.dentist.totalCount ?? 0} {t.dashboard.activeDentistsShort})
                          </span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-surface-elevated">
                        <div
                          className="h-full rounded-full bg-oak"
                          style={{ width: `${data.utilization?.dentist.pct ?? data.kpis.dentistUtilizationPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="pt-1 border-t border-border-subtle">
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="font-medium text-text-primary">{t.dashboard.clinicCompletion} (30d)</span>
                        <span className="tabular-nums font-semibold text-text-primary">
                          {data.kpis.completionRatePct}%
                          <span className="ml-1.5 font-normal text-text-muted">
                            ({data.kpis.totalCompleted30d ?? 0}/{data.kpis.totalNonCancelled30d ?? data.kpis.totalVisits30d}{" "}
                            {t.dashboard.completionDenominator})
                          </span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-surface-elevated">
                        <div
                          className="h-full rounded-full bg-success"
                          style={{ width: `${data.kpis.completionRatePct}%` }}
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Non-overlapping Patient Breakdown */}
                <Card>
                  <CardHeader className="pb-2">
                    <div className="flex items-center gap-2">
                      <CardTitle>{t.dashboard.patientBreakdownTitle}</CardTitle>
                      <Badge tone="neutral">
                        <span className="tabular-nums">{totalP}</span> {t.dashboard.ofTotalPatients}
                      </Badge>
                    </div>
                    <Badge tone="olive">
                      +{data.kpis.newPatients30d ?? data.kpis.newPatientsThisMonth} {t.dashboard.newPatients30dLabel}
                    </Badge>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex h-3 w-full overflow-hidden rounded-full bg-surface-elevated">
                      <div
                        className="h-full bg-primary"
                        style={{ width: `${returningPct}%` }}
                        title={`${t.dashboard.returningTwoPlus}: ${returningP}`}
                      />
                      <div
                        className="h-full bg-oak"
                        style={{ width: `${singlePct}%` }}
                        title={`${t.dashboard.singleVisitPatients}: ${singleVisitP}`}
                      />
                      <div
                        className="h-full bg-olive-soft"
                        style={{ width: `${noCompletedPct}%` }}
                        title={`${t.dashboard.noCompletedVisits}: ${noCompletedP}`}
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div className="rounded-control border border-border-subtle p-2">
                        <div className="flex items-center gap-1.5 text-[11px] text-text-muted">
                          <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                          <span className="truncate">{t.dashboard.returningTwoPlus}</span>
                        </div>
                        <p className="mt-1 font-semibold tabular-nums text-text-primary">
                          {returningP} <span className="text-[11px] font-normal text-text-muted">({returningPct}%)</span>
                        </p>
                      </div>
                      <div className="rounded-control border border-border-subtle p-2">
                        <div className="flex items-center gap-1.5 text-[11px] text-text-muted">
                          <span className="h-2 w-2 rounded-full bg-oak shrink-0" />
                          <span className="truncate">{t.dashboard.singleVisitPatients}</span>
                        </div>
                        <p className="mt-1 font-semibold tabular-nums text-text-primary">
                          {singleVisitP} <span className="text-[11px] font-normal text-text-muted">({singlePct}%)</span>
                        </p>
                      </div>
                      <div className="rounded-control border border-border-subtle p-2">
                        <div className="flex items-center gap-1.5 text-[11px] text-text-muted">
                          <span className="h-2 w-2 rounded-full bg-olive-soft border border-primary/30 shrink-0" />
                          <span className="truncate">{t.dashboard.noCompletedVisits}</span>
                        </div>
                        <p className="mt-1 font-semibold tabular-nums text-text-primary">
                          {noCompletedP} <span className="text-[11px] font-normal text-text-muted">({noCompletedPct}%)</span>
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
