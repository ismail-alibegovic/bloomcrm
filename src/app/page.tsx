"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  Calendar,
  CalendarX2,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Plus,
  Stethoscope,
} from "lucide-react";
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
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
import { AppointmentStatusBadge, Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { cn } from "@/lib/utils";

interface DashboardData {
  kpis: {
    todayAppointments: number;
    appointmentsThisWeek: number;
    canceledAppointments: number;
    proceduresCompleted: number;
    completedToday: number;
    totalVisits30d: number;
    newPatientsThisMonth: number;
    totalPatients: number;
    activePatients: number;
    treatedPatients: number;
    returningPatients: number;
    chairUtilizationPct: number;
    dentistUtilizationPct: number;
    completionRatePct: number;
    monthGrowthPct: number;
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

const MONTH_LABELS_BS = ["Jan", "Feb", "Mar", "Apr", "Maj", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dec"];
const MONTH_LABELS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function UtilizationRing({
  percent,
  label,
  icon: Icon,
}: {
  percent: number;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = 34;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div className="flex flex-col items-center">
      <div className="relative h-24 w-24 flex items-center justify-center">
        <svg className="h-24 w-24 -rotate-90" viewBox="0 0 88 88">
          <circle
            cx="44"
            cy="44"
            r={r}
            fill="none"
            stroke="#ECEFF4"
            strokeWidth="8"
          />
          <circle
            cx="44"
            cy="44"
            r={r}
            fill="none"
            stroke="#0A66FF"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={offset}
          />
        </svg>
        <div className="absolute flex h-10 w-10 items-center justify-center rounded-full bg-surface-elevated text-text-secondary">
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <p className="mt-2 font-display text-2xl font-normal tabular-nums text-text-primary">
        {clamped}
        <span className="text-xs text-text-muted">/100%</span>
      </p>
      <p className="text-xs text-text-muted">{label}</p>
    </div>
  );
}

function CompletionGauge({
  percent,
  totalVisits,
  todayVisits,
  visitsLabel,
  todayLabel,
  deltaLabel,
  subtitle,
}: {
  percent: number;
  totalVisits: number;
  todayVisits: number;
  visitsLabel: string;
  todayLabel: string;
  deltaLabel: string;
  subtitle: string;
}) {
  const clamped = Math.max(10, Math.min(100, percent));
  const arcTotal = 251; // semicircle length for r=80
  const filled = (clamped / 100) * arcTotal;

  return (
    <div className="flex flex-col items-center">
      <div className="flex w-full items-start justify-between text-left mb-1">
        <div>
          <p className="font-display text-2xl font-normal tabular-nums text-text-primary">
            {totalVisits}
          </p>
          <p className="text-[11px] text-text-muted">{visitsLabel}</p>
        </div>
        <div className="text-right">
          <p className="font-display text-2xl font-normal tabular-nums text-text-primary">
            +{todayVisits}
          </p>
          <p className="text-[11px] text-text-muted">{todayLabel}</p>
        </div>
      </div>

      <div className="relative w-full max-w-[230px] pt-1">
        <svg viewBox="0 0 200 112" className="w-full overflow-visible">
          <defs>
            <linearGradient id="dentoraGaugeGrad" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#F97066" />
              <stop offset="50%" stopColor="#FBBF24" />
              <stop offset="100%" stopColor="#A3E635" />
            </linearGradient>
          </defs>
          <path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke="#EEF2F6"
            strokeWidth="22"
            strokeLinecap="round"
          />
          <path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke="url(#dentoraGaugeGrad)"
            strokeWidth="22"
            strokeLinecap="round"
            strokeDasharray={`${filled} ${arcTotal}`}
          />
        </svg>
        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">
          <p className="font-display text-3xl font-normal tabular-nums text-text-primary">
            {percent}
            <span className="text-base text-text-muted">%</span>
          </p>
          <Badge tone="lime" className="mt-1 text-[10px] px-2 py-0.5">
            ↑ {deltaLabel}
          </Badge>
          <p className="mt-1 text-[11px] text-text-muted">{subtitle}</p>
        </div>
      </div>
    </div>
  );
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
  const monthNames = locale === "bs" ? MONTH_LABELS_BS : MONTH_LABELS_EN;

  const rawTrend = data?.analytics.revenueTrend ?? [];
  const maxRevenue = Math.max(1, ...rawTrend.map((r) => Math.round(r.revenueMinor / 100)));
  const chartData = rawTrend.map((m, idx) => {
    const monthNum = Number(m.month.slice(5)) - 1;
    const revMajor = Math.round(m.revenueMinor / 100);
    return {
      label: monthNames[monthNum] || m.month.slice(5),
      revenue: revMajor,
      isHighlight: idx === rawTrend.length - 1 || (revMajor === maxRevenue && revMajor > 0),
      pillLabel: `${revMajor} ${currency}`,
    };
  });

  const totalP = Math.max(1, data?.kpis.totalPatients ?? 1);
  const treatedW = Math.max(25, Math.round(((data?.kpis.treatedPatients ?? 0) / totalP) * 100));
  const returningW = Math.max(15, Math.round(((data?.kpis.returningPatients ?? 0) / totalP) * 100));
  const newW = Math.max(8, 100 - treatedW - returningW);

  // Horizontal swimlane positioning (08:00 to 16:00)
  const timelineAppts = (data?.todaySchedule ?? []).filter((a) => a.status !== "CANCELLED").slice(0, 4);
  const timelineHours = ["08:00", "09:00", "10:00", "11:00", "12:00"];
  const activeHourLabel = "09:00";

  const firstNameShort = user?.fullName?.split(" ").slice(0, 2).join(" ") || "";

  return (
    <AppShell>
      <div className="mx-auto max-w-[1440px] space-y-5">
        {/* ROW 1: Greeting + Action Pills (Left) & 3 KPI Cards (Right) */}
        <div className="grid gap-5 lg:grid-cols-12 items-end">
          <div className="lg:col-span-7 space-y-4">
            <h1 className="font-display text-3xl sm:text-[38px] font-normal tracking-[-0.03em] text-text-primary leading-[1.15]">
              {t.dashboard.welcomeBack} {firstNameShort}!
            </h1>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Date + Clinic Pill (matching Bdentist Monday, June pill) */}
              <div className="inline-flex items-center gap-2.5 rounded-full bg-surface px-3 py-1.5 shadow-card">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-xs font-semibold text-white">
                  {format(todayDate, "d")}
                </span>
                <div className="leading-tight pr-1">
                  <p className="text-xs font-medium text-text-primary">
                    {format(todayDate, "EEEE, MMM")}
                  </p>
                  {user?.clinicName && (
                    <p className="text-[10px] text-text-muted">{user.clinicName}</p>
                  )}
                </div>
              </div>

              {can("patients:write") && (
                <Link href="/patients?new=1">
                  <Button variant="primary" size="pill" className="h-11 px-5 shadow-card">
                    <Plus className="h-4 w-4" />
                    {t.topbar.newPatient}
                  </Button>
                </Link>
              )}
              {can("appointments:write") && (
                <Link href="/calendar?new=1">
                  <Button variant="primary" size="pill" className="h-11 px-5 shadow-card">
                    <Calendar className="h-4 w-4" />
                    {t.topbar.newAppointment}
                  </Button>
                </Link>
              )}
              {can("reports:read") && (
                <Link href="/reports">
                  <Button variant="primary" size="pill" className="h-11 px-5 shadow-card">
                    <Download className="h-4 w-4" />
                    {t.dashboard.downloadReport}
                  </Button>
                </Link>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-3 gap-4">
            {loading || !data ? (
              <>
                <Skeleton className="h-36 rounded-card" />
                <Skeleton className="h-36 rounded-card" />
                <Skeleton className="h-36 rounded-card" />
              </>
            ) : (
              <>
                <Card className="p-5 flex flex-col justify-between min-h-[144px]">
                  <div className="flex justify-end">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-elevated text-text-secondary">
                      <Calendar className="h-4 w-4" />
                    </div>
                  </div>
                  <div>
                    <p className="font-display text-3xl font-normal tabular-nums text-text-primary">
                      {data.kpis.appointmentsThisWeek}
                    </p>
                    <p className="mt-1 text-xs text-text-muted leading-tight">
                      {t.dashboard.appointmentsThisWeek}
                    </p>
                  </div>
                </Card>

                <Card className="p-5 flex flex-col justify-between min-h-[144px]">
                  <div className="flex justify-end">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-elevated text-text-secondary">
                      <CalendarX2 className="h-4 w-4" />
                    </div>
                  </div>
                  <div>
                    <p className="font-display text-3xl font-normal tabular-nums text-text-primary">
                      {data.kpis.canceledAppointments}
                    </p>
                    <p className="mt-1 text-xs text-text-muted leading-tight">
                      {t.dashboard.canceledAppointments}
                    </p>
                  </div>
                </Card>

                <Card className="p-5 flex flex-col justify-between min-h-[144px]">
                  <div className="flex justify-end">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-elevated text-text-secondary">
                      <ClipboardCheck className="h-4 w-4" />
                    </div>
                  </div>
                  <div>
                    <p className="font-display text-3xl font-normal tabular-nums text-text-primary">
                      {data.kpis.proceduresCompleted}
                    </p>
                    <p className="mt-1 text-xs text-text-muted leading-tight">
                      {t.dashboard.proceduresCompleted}
                    </p>
                  </div>
                </Card>
              </>
            )}
          </div>
        </div>

        {error && <ErrorState title={error} onRetry={loadDashboard} retryLabel={t.common.retry} />}

        {loading || !data ? (
          <div className="grid gap-5 lg:grid-cols-12">
            <Skeleton className="h-72 lg:col-span-3 rounded-card" />
            <Skeleton className="h-72 lg:col-span-6 rounded-card" />
            <Skeleton className="h-72 lg:col-span-3 rounded-card" />
          </div>
        ) : (
          <>
            {/* ROW 2: Completion Gauge (3) | Financial Snapshot (6) | Vibrant Electric Cobalt Spotlight (3) */}
            <div className="grid gap-5 lg:grid-cols-12">
              <Card className="lg:col-span-3 flex flex-col justify-between">
                <CardHeader className="pb-1">
                  <CardTitle>{t.dashboard.clinicCompletion}</CardTitle>
                  {can("reports:read") && (
                    <Link href="/reports" className="text-xs font-medium text-primary hover:underline">
                      {t.nav.reports}
                    </Link>
                  )}
                </CardHeader>
                <CardContent>
                  <CompletionGauge
                    percent={data.kpis.completionRatePct}
                    totalVisits={data.kpis.totalVisits30d}
                    todayVisits={data.kpis.todayAppointments}
                    visitsLabel={t.dashboard.visitsLabel}
                    todayLabel={t.dashboard.todayLabel}
                    deltaLabel={`${data.kpis.chairUtilizationPct}% ${t.dashboard.chairsLabel.toLowerCase()}`}
                    subtitle={t.dashboard.avgCompletionWeek}
                  />
                </CardContent>
              </Card>

              <Card className="lg:col-span-6">
                <CardHeader>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle>{t.dashboard.financialSnapshot}</CardTitle>
                    <Badge tone="lime">
                      {data.kpis.monthGrowthPct >= 0 ? "↑" : "↓"} {Math.abs(data.kpis.monthGrowthPct)}%{" "}
                      {t.dashboard.completionRate}
                    </Badge>
                  </div>
                  <Badge tone="neutral" className="px-3 py-1">
                    {chartData[0]?.label || "Jul"} - {chartData[chartData.length - 1]?.label || "Dec"}
                  </Badge>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-4 sm:grid-cols-12 items-end">
                    <div className="sm:col-span-4 space-y-3.5">
                      <div>
                        <p className="font-display text-2xl font-normal tabular-nums text-text-primary">
                          {data.kpis.monthRevenueMinor !== null
                            ? formatMoneyMinor(data.kpis.monthRevenueMinor, currency, locale)
                            : "—"}
                        </p>
                        <p className="text-xs text-text-muted">{t.dashboard.billedTotal}</p>
                      </div>
                      <div>
                        <p className="font-display text-2xl font-normal tabular-nums text-text-primary">
                          {data.kpis.monthPaidMinor !== null
                            ? formatMoneyMinor(data.kpis.monthPaidMinor, currency, locale)
                            : "—"}
                        </p>
                        <p className="text-xs text-text-muted">{t.dashboard.collectedTotal}</p>
                      </div>
                      <div>
                        <p className="font-display text-2xl font-normal tabular-nums text-text-primary">
                          {data.kpis.outstandingMinor !== null
                            ? formatMoneyMinor(data.kpis.outstandingMinor, currency, locale)
                            : "—"}
                        </p>
                        <p className="text-xs text-text-muted">{t.dashboard.outstandingTotal}</p>
                      </div>
                    </div>

                    <div className="sm:col-span-8 h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData} barSize={36} margin={{ top: 24, right: 6, left: 0, bottom: 0 }}>
                          <XAxis dataKey="label" axisLine={false} tickLine={false} fontSize={12} stroke="#6B7280" />
                          <YAxis axisLine={false} tickLine={false} fontSize={11} width={38} stroke="#6B7280" />
                          <RechartsTooltip />
                          <Bar dataKey="revenue" radius={[12, 12, 12, 12]} isAnimationActive={false}>
                            {chartData.map((entry, idx) => (
                              <Cell
                                key={`cell-${idx}`}
                                fill={entry.isHighlight ? "#0A66FF" : "#B3D1FF"}
                              />
                            ))}
                            <LabelList
                              dataKey="pillLabel"
                              content={(props: { x?: unknown; y?: unknown; width?: unknown; index?: number }) => {
                                const idx = props.index ?? -1;
                                const entry = chartData[idx];
                                if (!entry?.isHighlight) return null;
                                const x = Number(props.x ?? 0);
                                const y = Number(props.y ?? 0);
                                const w = Number(props.width ?? 36);
                                return (
                                  <g transform={`translate(${x + w / 2}, ${Math.max(14, y - 10)})`}>
                                    <rect
                                      x={-36}
                                      y={-12}
                                      width={72}
                                      height={20}
                                      rx={10}
                                      fill="#0A66FF"
                                    />
                                    <text
                                      x={0}
                                      y={1}
                                      textAnchor="middle"
                                      fill="#FFFFFF"
                                      fontSize={10}
                                      fontWeight={600}
                                    >
                                      {entry.pillLabel}
                                    </text>
                                  </g>
                                );
                              }}
                            />
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Vibrant Electric Cobalt Card (Next Patient Spotlight, Bdentist Blue Card Style) */}
              <div className="lg:col-span-3 relative overflow-hidden rounded-card bg-gradient-to-br from-[#1A75FF] via-[#0A66FF] to-[#0050D6] p-6 text-white shadow-card flex flex-col justify-between min-h-[270px]">
                {/* Subtle glass orb decorative highlight */}
                <div className="pointer-events-none absolute -right-12 top-1/2 h-44 w-44 -translate-y-1/2 rounded-full bg-white/15 blur-xl" />
                <div className="pointer-events-none absolute -right-4 bottom-8 h-28 w-28 rounded-full border border-white/25 bg-white/10" />

                <div className="relative z-10 flex items-center justify-between">
                  <h3 className="font-display text-[15px] font-medium text-white">
                    {t.dashboard.nextPatient}
                  </h3>
                  {data.nextPatient && (
                    <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-medium text-white">
                      {format(new Date(data.nextPatient.startTime), "HH:mm")}
                    </span>
                  )}
                </div>

                {/* Speech-style white patient card */}
                <div className="relative z-10 my-4 rounded-2xl bg-white p-4 text-text-primary shadow-sm max-w-[92%]">
                  {!data.nextPatient ? (
                    <p className="text-xs text-text-muted">{t.dashboard.noNextPatient}</p>
                  ) : (
                    <div className="space-y-1.5">
                      <p className="text-xs text-text-muted">
                        {data.nextPatient.chairName} · {data.nextPatient.dentistName}
                      </p>
                      <p className="font-display text-sm font-semibold text-text-primary">
                        {data.nextPatient.patientName}
                      </p>
                      <p className="text-xs text-text-secondary">
                        {locale === "bs"
                          ? data.nextPatient.serviceNameBs
                          : data.nextPatient.serviceNameEn}
                      </p>
                      {data.nextPatient.clinicalAlertBanner && (
                        <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-danger-subtle px-2 py-0.5 text-[10px] font-semibold text-danger">
                          <AlertTriangle className="h-3 w-3" />
                          <span>{data.nextPatient.clinicalAlertBanner}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 3 Circular Action Icons (matching Bdentist bottom icon row) */}
                <div className="relative z-10 flex items-center justify-center gap-3">
                  {data.nextPatient ? (
                    <>
                      <Link
                        href={`/patients/${data.nextPatient.patientId}`}
                        title={t.dashboard.openChart}
                        className="flex h-11 w-11 items-center justify-center rounded-full bg-white/20 text-white hover:bg-white/30 transition-colors"
                      >
                        <ArrowUpRight className="h-4 w-4" />
                      </Link>
                      <Link
                        href={`/patients/${data.nextPatient.patientId}?tab=odontogram`}
                        title="Odontogram"
                        className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-primary shadow-sm hover:bg-white/90 transition-colors"
                      >
                        <Stethoscope className="h-4 w-4" />
                      </Link>
                      <Link
                        href="/calendar"
                        title={t.nav.calendar}
                        className="flex h-11 w-11 items-center justify-center rounded-full bg-white/20 text-white hover:bg-white/30 transition-colors"
                      >
                        <Calendar className="h-4 w-4" />
                      </Link>
                    </>
                  ) : (
                    <Link
                      href="/calendar"
                      className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-primary"
                    >
                      {t.dashboard.viewCalendar}
                    </Link>
                  )}
                </div>
              </div>
            </div>

            {/* ROW 3: Patients Overview (5) | Upcoming Appointments Horizontal Swimlane (4) | Today's Utilization (3) */}
            <div className="grid gap-5 lg:grid-cols-12">
              {/* Patients Overview */}
              <Card className="lg:col-span-5">
                <CardHeader>
                  <CardTitle>{t.dashboard.patientsOverview}</CardTitle>
                  <Link href="/patients" className="text-xs font-medium text-primary hover:underline">
                    {t.nav.patients}
                  </Link>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] text-text-muted">
                      <span className="truncate whitespace-nowrap" style={{ width: `${treatedW}%` }}>{t.dashboard.treatedPatients}</span>
                      <span className="truncate whitespace-nowrap" style={{ width: `${returningW}%` }}>{t.dashboard.returningPatients}</span>
                      <span className="ml-auto shrink-0 whitespace-nowrap text-right">{t.dashboard.newPatients}</span>
                    </div>
                    <div className="flex h-12 w-full gap-1.5">
                      <div
                        className="h-full rounded-2xl bg-primary"
                        style={{ width: `${treatedW}%` }}
                      />
                      <div
                        className="h-full rounded-2xl bg-[#B3D1FF]"
                        style={{ width: `${returningW}%` }}
                      />
                      <div
                        className="h-full rounded-2xl border border-border bg-surface-elevated"
                        style={{ width: `${newW}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <div className="flex items-center -space-x-2 mb-2">
                        <Avatar name="Adna Avdić" size="sm" color="#0A66FF" />
                        <Avatar name="Emir Begić" size="sm" color="#1E2024" />
                        <Link
                          href="/patients"
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-ink text-white text-[10px]"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                      <p className="font-display text-2xl font-normal tabular-nums">
                        {data.kpis.totalPatients}
                      </p>
                      <p className="text-[11px] text-text-muted truncate">{t.dashboard.totalPatients}</p>
                      <Badge tone="lime" className="mt-1.5 text-[10px] px-2">
                        +{data.kpis.newPatientsThisMonth}
                      </Badge>
                    </div>

                    <div>
                      <div className="flex items-center -space-x-2 mb-2">
                        <Avatar name="Tarik Kovačević" size="sm" color="#0D9488" />
                        <Avatar name="Hana Bašić" size="sm" color="#7C3AED" />
                        <Link
                          href="/patients"
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-ink text-white text-[10px]"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                      <p className="font-display text-2xl font-normal tabular-nums">
                        {data.kpis.treatedPatients}
                      </p>
                      <p className="text-[11px] text-text-muted truncate">{t.dashboard.treatedPatients}</p>
                      <Badge tone="lime" className="mt-1.5 text-[10px] px-2">
                        {data.kpis.completionRatePct}%
                      </Badge>
                    </div>

                    <div>
                      <div className="flex items-center -space-x-2 mb-2">
                        <Avatar name="Amina Delić" size="sm" color="#D97706" />
                        <Avatar name="Mirza Salihović" size="sm" color="#475569" />
                        <Link
                          href="/patients"
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-ink text-white text-[10px]"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                      <p className="font-display text-2xl font-normal tabular-nums">
                        {data.kpis.returningPatients}
                      </p>
                      <p className="text-[11px] text-text-muted truncate">{t.dashboard.returningPatients}</p>
                      <Badge tone="lime" className="mt-1.5 text-[10px] px-2">
                        Active
                      </Badge>
                    </div>

                    <div>
                      <div className="flex items-center -space-x-2 mb-2">
                        <Avatar name="Lejla Begić" size="sm" color="#EC4899" />
                        <Avatar name="Amar Delić" size="sm" color="#0A66FF" />
                        <Link
                          href="/patients?new=1"
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-ink text-white text-[10px]"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                      <p className="font-display text-2xl font-normal tabular-nums">
                        {data.kpis.newPatientsThisMonth}
                      </p>
                      <p className="text-[11px] text-text-muted truncate">{t.dashboard.newThisMonth}</p>
                      <Badge tone="lime" className="mt-1.5 text-[10px] px-2">
                        +{data.kpis.newPatientsThisMonth}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Upcoming Appointments Horizontal Swimlane Timeline */}
              <Card className="lg:col-span-4 flex flex-col justify-between overflow-hidden">
                <CardHeader className="pb-2">
                  <CardTitle>{t.dashboard.upcomingAppointments}</CardTitle>
                  <Link href="/calendar" className="text-xs font-medium text-primary hover:underline">
                    {t.dashboard.viewCalendar}
                  </Link>
                </CardHeader>
                <CardContent className="space-y-3">
                  {/* Horizontal Time Ruler */}
                  <div className="flex items-center justify-between border-b border-border pb-2 text-[11px] text-text-muted">
                    {timelineHours.map((h) => (
                      <span
                        key={h}
                        className={cn(
                          "tabular-nums",
                          h === activeHourLabel &&
                            "rounded-full bg-primary px-2.5 py-0.5 font-semibold text-white",
                        )}
                      >
                        {h}
                      </span>
                    ))}
                  </div>

                  {/* Swimlane Pills */}
                  {timelineAppts.length === 0 ? (
                    <EmptyState icon={Calendar} title={t.dashboard.noNextPatient} />
                  ) : (
                    <div className="relative space-y-2.5 py-1">
                      {/* Dashed active marker line */}
                      <div className="pointer-events-none absolute left-[24%] top-0 bottom-0 border-l border-dashed border-primary/50" />

                      {timelineAppts.map((appt, idx) => {
                        const dt = new Date(appt.startTime);
                        const offsetPct = Math.min(48, Math.max(4, idx * 14 + 6));
                        return (
                          <div key={appt.id} className="relative flex items-center">
                            <Link
                              href={`/patients/${appt.patientId}`}
                              style={{ marginLeft: `${offsetPct}%` }}
                              className="inline-flex items-center justify-between gap-3 rounded-full bg-primary px-3.5 py-1.5 text-white shadow-sm hover:bg-primary-hover transition-colors max-w-[88%]"
                            >
                              <div className="min-w-0 leading-tight">
                                <p className="truncate text-xs font-medium">{appt.patientName}</p>
                                <p className="text-[10px] text-white/80 tabular-nums">
                                  {format(dt, "HH:mm")} · {appt.durationMinutes}m
                                </p>
                              </div>
                              <Avatar name={appt.patientName} size="sm" color="#1E2024" />
                            </Link>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Today's Utilization Rings */}
              <Card className="lg:col-span-3 flex flex-col justify-between">
                <CardHeader>
                  <CardTitle>{t.dashboard.utilizationTitle}</CardTitle>
                </CardHeader>
                <CardContent className="flex items-center justify-around gap-3 py-4">
                  <UtilizationRing
                    percent={data.kpis.dentistUtilizationPct}
                    label={t.dashboard.dentistsLabel}
                    icon={Stethoscope}
                  />
                  <UtilizationRing
                    percent={data.kpis.chairUtilizationPct}
                    label={t.dashboard.chairsLabel}
                    icon={Building2}
                  />
                </CardContent>
              </Card>
            </div>

            {/* Operational Queue Below Fold (Today's Full Schedule + Pending Actions) */}
            <div className="grid gap-5 lg:grid-cols-12">
              <Card className="lg:col-span-8">
                <CardHeader>
                  <CardTitle>{t.dashboard.todaySchedule}</CardTitle>
                  <Link href="/calendar" className="text-xs font-medium text-primary hover:underline">
                    {t.dashboard.viewCalendar} →
                  </Link>
                </CardHeader>
                <CardContent>
                  {data.todaySchedule.length === 0 ? (
                    <EmptyState icon={Calendar} title={t.common.noData} />
                  ) : (
                    <div className="divide-y divide-border">
                      {data.todaySchedule.map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-14 shrink-0 text-xs font-semibold tabular-nums text-text-primary">
                              {format(new Date(item.startTime), "HH:mm")}
                              <span className="block text-[10px] font-normal text-text-muted">
                                {item.durationMinutes}m
                              </span>
                            </div>
                            <span
                              className="h-7 w-1 rounded-full shrink-0"
                              style={{ backgroundColor: item.serviceColor }}
                            />
                            <div className="min-w-0">
                              <Link
                                href={`/patients/${item.patientId}`}
                                className="font-medium text-sm text-text-primary hover:text-primary truncate block"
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

              <Card className="lg:col-span-4">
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
          </>
        )}
      </div>
    </AppShell>
  );
}
