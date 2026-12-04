"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Clock,
  CreditCard,
  FileWarning,
  Plus,
  Stethoscope,
  TrendingUp,
  UserPlus,
  Users,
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
import { format } from "date-fns";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatMoneyMinor } from "@/lib/money";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AppointmentStatusBadge, Badge } from "@/components/ui/badge";
import { Avatar, EmptyState, ErrorState, Skeleton } from "@/components/ui/states";

interface DashboardData {
  kpis: {
    todayAppointments: number;
    completedToday: number;
    newPatientsThisMonth: number;
    totalPatients: number;
    activePatients: number;
    returningPatients: number;
    chairUtilizationPct: number;
    dentistUtilizationPct: number;
    completionRatePct: number;
    monthRevenueMinor: number | null;
    monthPaidMinor: number | null;
    outstandingMinor: number | null;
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
    patientId: string;
    patientName: string;
    patientNumber: string;
    startTime: string;
    status: string;
    serviceNameBs: string;
    serviceNameEn: string;
    dentistName: string;
    chairName: string;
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
  const currency = user?.clinicCurrency || "BAM";

  const chartData = (data?.analytics.revenueTrend ?? []).map((m, idx, arr) => ({
    label: m.month.slice(5),
    revenue: Math.round(m.revenueMinor / 100),
    paid: Math.round(m.paidMinor / 100),
    isLatest: idx === arr.length - 1,
  }));

  const treatedPct =
    data && data.kpis.totalPatients > 0
      ? Math.round((data.kpis.returningPatients / data.kpis.totalPatients) * 100)
      : 70;
  const newPct = Math.max(8, 100 - treatedPct);

  return (
    <AppShell>
      <div className="mx-auto max-w-[1440px] space-y-5">
        {/* Bdentist Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-text-primary">
              {t.dashboard.welcomeBack} {user?.fullName}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-text-secondary">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-ink text-[10px] font-bold text-white">
                  {format(todayDate, "d")}
                </span>
                <span>{format(todayDate, "EEEE, MMM d")}</span>
              </div>
              {user?.clinicName && (
                <Badge tone="primary">{user.clinicName}</Badge>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {can("patients:write") && (
              <Link href="/patients?new=1">
                <Button variant="secondary" size="pill">
                  <UserPlus className="h-4 w-4" />
                  {t.topbar.newPatient}
                </Button>
              </Link>
            )}
            {can("appointments:write") && (
              <Link href="/calendar?new=1">
                <Button variant="primary" size="pill">
                  <Plus className="h-4 w-4" />
                  {t.topbar.newAppointment}
                </Button>
              </Link>
            )}
          </div>
        </div>

        {error && <ErrorState title={error} onRetry={loadDashboard} retryLabel={t.common.retry} />}

        {loading || !data ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <Skeleton key={idx} className="h-28" />
            ))}
          </div>
        ) : (
          <>
            {/* 6 Compact KPI Cards (Bdentist Style) */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-start justify-between">
                    <span className="text-xs font-medium text-text-muted">{t.dashboard.todayAppointments}</span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-elevated border border-border text-text-secondary">
                      <Calendar className="h-4 w-4" />
                    </div>
                  </div>
                  <p className="mt-3 font-display text-2xl font-bold tabular-nums text-text-primary">
                    {data.kpis.todayAppointments}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-start justify-between">
                    <span className="text-xs font-medium text-text-muted">{t.dashboard.completedAppointments}</span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-elevated border border-border text-success">
                      <CalendarCheck className="h-4 w-4" />
                    </div>
                  </div>
                  <p className="mt-3 font-display text-2xl font-bold tabular-nums text-text-primary">
                    {data.kpis.completedToday}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-start justify-between">
                    <span className="text-xs font-medium text-text-muted">{t.dashboard.newPatients}</span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-elevated border border-border text-primary">
                      <Users className="h-4 w-4" />
                    </div>
                  </div>
                  <div className="mt-3 flex items-baseline gap-2">
                    <p className="font-display text-2xl font-bold tabular-nums text-text-primary">
                      {data.kpis.newPatientsThisMonth}
                    </p>
                    <Badge tone="lime">{data.kpis.totalPatients} tot.</Badge>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-start justify-between">
                    <span className="text-xs font-medium text-text-muted">{t.dashboard.clinicUtilization}</span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-elevated border border-border text-primary">
                      <TrendingUp className="h-4 w-4" />
                    </div>
                  </div>
                  <p className="mt-3 font-display text-2xl font-bold tabular-nums text-text-primary">
                    {data.kpis.chairUtilizationPct}%
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-start justify-between">
                    <span className="text-xs font-medium text-text-muted">{t.dashboard.monthRevenue}</span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-elevated border border-border text-primary">
                      <CreditCard className="h-4 w-4" />
                    </div>
                  </div>
                  <p className="mt-3 font-display text-lg font-bold tabular-nums text-text-primary">
                    {data.kpis.monthRevenueMinor !== null
                      ? formatMoneyMinor(data.kpis.monthRevenueMinor, currency, locale)
                      : "—"}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-start justify-between">
                    <span className="text-xs font-medium text-text-muted">{t.dashboard.outstandingPayments}</span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-elevated border border-border text-warning">
                      <FileWarning className="h-4 w-4" />
                    </div>
                  </div>
                  <p className="mt-3 font-display text-lg font-bold tabular-nums text-text-primary">
                    {data.kpis.outstandingMinor !== null
                      ? formatMoneyMinor(data.kpis.outstandingMinor, currency, locale)
                      : "—"}
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Row 2: Financial Snapshot + Next Patient + Utilization */}
            <div className="grid gap-5 lg:grid-cols-12">
              <Card className="lg:col-span-7">
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <CardTitle>{t.dashboard.financialSnapshot}</CardTitle>
                    <Badge tone="lime">{data.kpis.completionRatePct}% {t.dashboard.completionRate}</Badge>
                  </div>
                  {can("reports:read") && (
                    <Link href="/reports" className="text-xs font-medium text-primary hover:underline">
                      {t.nav.reports} →
                    </Link>
                  )}
                </CardHeader>
                <CardContent>
                  <div className="grid gap-6 sm:grid-cols-12 items-center">
                    <div className="sm:col-span-4 space-y-4">
                      <div>
                        <p className="font-display text-xl font-bold tabular-nums text-text-primary">
                          {data.kpis.monthRevenueMinor !== null
                            ? formatMoneyMinor(data.kpis.monthRevenueMinor, currency, locale)
                            : "—"}
                        </p>
                        <p className="text-xs text-text-muted">{t.dashboard.billedTotal}</p>
                      </div>
                      <div>
                        <p className="font-display text-lg font-bold tabular-nums text-success">
                          {data.kpis.monthPaidMinor !== null
                            ? formatMoneyMinor(data.kpis.monthPaidMinor, currency, locale)
                            : "—"}
                        </p>
                        <p className="text-xs text-text-muted">{t.dashboard.collectedTotal}</p>
                      </div>
                      <div>
                        <p className="font-display text-lg font-bold tabular-nums text-warning">
                          {data.kpis.outstandingMinor !== null
                            ? formatMoneyMinor(data.kpis.outstandingMinor, currency, locale)
                            : "—"}
                        </p>
                        <p className="text-xs text-text-muted">{t.dashboard.outstandingTotal}</p>
                      </div>
                    </div>

                    <div className="sm:col-span-8 h-48">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData} barSize={32}>
                          <XAxis dataKey="label" axisLine={false} tickLine={false} fontSize={11} />
                          <YAxis axisLine={false} tickLine={false} fontSize={11} width={40} />
                          <RechartsTooltip />
                          <Bar dataKey="revenue" radius={[8, 8, 8, 8]} isAnimationActive={false}>
                            {chartData.map((entry, idx) => (
                              <Cell
                                key={`cell-${idx}`}
                                fill={entry.isLatest ? "#1570EF" : "#B8D4FE"}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="lg:col-span-5 grid gap-5">
                {/* Next Patient Spotlight */}
                <Card>
                  <CardHeader>
                    <CardTitle>{t.dashboard.nextPatient}</CardTitle>
                    {data.nextPatient && (
                      <AppointmentStatusBadge
                        status={data.nextPatient.status}
                        label={
                          t.appointmentStatuses[
                            data.nextPatient.status as keyof typeof t.appointmentStatuses
                          ] || data.nextPatient.status
                        }
                      />
                    )}
                  </CardHeader>
                  <CardContent>
                    {!data.nextPatient ? (
                      <p className="text-xs text-text-muted py-3">{t.dashboard.noNextPatient}</p>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <Avatar name={data.nextPatient.patientName} />
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-sm text-text-primary">
                                {data.nextPatient.patientName}
                              </p>
                              <p className="truncate text-xs text-text-muted">
                                {format(new Date(data.nextPatient.startTime), "HH:mm")} ·{" "}
                                {locale === "bs"
                                  ? data.nextPatient.serviceNameBs
                                  : data.nextPatient.serviceNameEn}
                              </p>
                            </div>
                          </div>
                          <Link href={`/patients/${data.nextPatient.patientId}`}>
                            <Button size="sm" variant="subtle" className="rounded-full">
                              {t.dashboard.openChart}
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </Button>
                          </Link>
                        </div>
                        <div className="flex items-center justify-between text-xs text-text-secondary">
                          <span>{data.nextPatient.dentistName}</span>
                          <span>{data.nextPatient.chairName}</span>
                        </div>
                        {data.nextPatient.clinicalAlertBanner && (
                          <div className="flex items-center gap-2 rounded-control border border-danger/25 bg-danger-subtle px-3 py-2 text-xs font-medium text-danger">
                            <AlertTriangle className="h-4 w-4 shrink-0" />
                            <span>{data.nextPatient.clinicalAlertBanner}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Today's Utilization Rings */}
                <Card>
                  <CardHeader>
                    <CardTitle>{t.dashboard.utilizationTitle}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="flex items-center gap-3 rounded-panel bg-surface-elevated p-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full border-4 border-primary text-xs font-bold tabular-nums text-primary">
                          {data.kpis.dentistUtilizationPct}%
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-text-primary">
                            {t.dashboard.dentistsLabel}
                          </p>
                          <p className="text-[11px] text-text-muted">Active today</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 rounded-panel bg-surface-elevated p-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full border-4 border-primary text-xs font-bold tabular-nums text-primary">
                          {data.kpis.chairUtilizationPct}%
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-text-primary">
                            {t.dashboard.chairsLabel}
                          </p>
                          <p className="text-[11px] text-text-muted">Chair capacity</p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* Row 3: Patients Overview + Today's Schedule + Pending Actions */}
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="lg:col-span-4 space-y-5">
                {/* Patients Overview (Bdentist segmented bar) */}
                <Card>
                  <CardHeader>
                    <CardTitle>{t.dashboard.patientsOverview}</CardTitle>
                    <Link href="/patients" className="text-xs font-medium text-primary hover:underline">
                      {t.nav.patients} →
                    </Link>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex h-5 w-full overflow-hidden rounded-full bg-surface-elevated p-0.5 border border-border">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${Math.max(15, treatedPct)}%` }}
                      />
                      <div
                        className="ml-1 h-full rounded-full bg-[#B8D4FE]"
                        style={{ width: `${Math.max(10, newPct)}%` }}
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-control bg-surface-elevated p-2.5">
                        <p className="font-display text-lg font-bold tabular-nums text-text-primary">
                          {data.kpis.totalPatients}
                        </p>
                        <p className="text-[11px] text-text-muted">{t.dashboard.totalPatients}</p>
                      </div>
                      <div className="rounded-control bg-surface-elevated p-2.5">
                        <p className="font-display text-lg font-bold tabular-nums text-text-primary">
                          {data.kpis.returningPatients}
                        </p>
                        <p className="text-[11px] text-text-muted">{t.dashboard.returningPatients}</p>
                      </div>
                      <div className="rounded-control bg-surface-elevated p-2.5">
                        <p className="font-display text-lg font-bold tabular-nums text-primary">
                          {data.kpis.newPatientsThisMonth}
                        </p>
                        <p className="text-[11px] text-text-muted">{t.dashboard.newThisMonth}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Pending Actions */}
                <Card>
                  <CardHeader>
                    <CardTitle>{t.dashboard.pendingActions}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center justify-between rounded-control bg-surface-elevated px-3 py-2 text-xs">
                      <span className="text-text-secondary">{t.dashboard.draftClinicalNotes}</span>
                      <Badge tone={data.pendingActions.draftNotesCount > 0 ? "warning" : "neutral"}>
                        {data.pendingActions.draftNotesCount}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between rounded-control bg-surface-elevated px-3 py-2 text-xs">
                      <span className="text-text-secondary">{t.dashboard.pendingPlans}</span>
                      <Link href="/treatments">
                        <Badge tone="primary">{data.pendingActions.pendingPlansCount}</Badge>
                      </Link>
                    </div>

                    {data.pendingActions.unconfirmedAppointments.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <p className="text-[11px] font-semibold text-text-muted">
                          {t.dashboard.unconfirmedAppointments}
                        </p>
                        {data.pendingActions.unconfirmedAppointments.slice(0, 3).map((a) => (
                          <div
                            key={a.id}
                            className="flex items-center justify-between rounded-control border border-border px-2.5 py-1.5 text-xs"
                          >
                            <span className="truncate font-medium">
                              {format(new Date(a.startTime), "HH:mm")} · {a.patientName}
                            </span>
                            {can("appointments:write") && (
                              <button
                                type="button"
                                onClick={() => void handleQuickStatus(a.id, "CONFIRMED")}
                                className="text-[11px] font-semibold text-primary hover:underline"
                              >
                                {t.dashboard.confirmAction}
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {data.pendingActions.unpaidInvoices.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <p className="text-[11px] font-semibold text-text-muted">
                          {t.dashboard.unpaidInvoices}
                        </p>
                        {data.pendingActions.unpaidInvoices.slice(0, 3).map((inv) => (
                          <Link
                            key={inv.id}
                            href={`/patients/${inv.patientId}?tab=billing`}
                            className="flex items-center justify-between rounded-control border border-border px-2.5 py-1.5 text-xs hover:bg-surface-elevated"
                          >
                            <span className="truncate font-medium">{inv.patientName}</span>
                            <span className="font-semibold tabular-nums text-warning">
                              {formatMoneyMinor(inv.balanceMinor, inv.currency, locale)}
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Today's Operational Schedule */}
              <Card className="lg:col-span-8">
                <CardHeader>
                  <CardTitle>{t.dashboard.todaySchedule}</CardTitle>
                  <Link href="/calendar" className="text-xs font-medium text-primary hover:underline">
                    {t.dashboard.viewCalendar} →
                  </Link>
                </CardHeader>
                <CardContent>
                  {data.todaySchedule.length === 0 ? (
                    <EmptyState icon={Clock} title={t.common.noData} />
                  ) : (
                    <div className="divide-y divide-border">
                      {data.todaySchedule.map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-16 shrink-0 text-xs font-semibold tabular-nums text-text-primary">
                              {format(new Date(item.startTime), "HH:mm")}
                              <span className="block text-[11px] font-normal text-text-muted">
                                {item.durationMinutes} min
                              </span>
                            </div>
                            <span
                              className="h-8 w-1 rounded-full shrink-0"
                              style={{ backgroundColor: item.serviceColor }}
                            />
                            <div className="min-w-0">
                              <Link
                                href={`/patients/${item.patientId}`}
                                className="font-semibold text-sm text-text-primary hover:text-primary truncate block"
                              >
                                {item.patientName}
                              </Link>
                              <p className="text-xs text-text-muted truncate">
                                {locale === "bs" ? item.serviceNameBs : item.serviceNameEn} ·{" "}
                                {item.dentistName} · {item.chairName}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <AppointmentStatusBadge
                              status={item.status}
                              label={
                                t.appointmentStatuses[
                                  item.status as keyof typeof t.appointmentStatuses
                                ] || item.status
                              }
                            />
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
                                    <Stethoscope className="h-3.5 w-3.5" />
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
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
