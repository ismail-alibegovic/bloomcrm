"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Building2,
  Calendar,
  CalendarX2,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Plus,
  Sparkles,
  Stethoscope,
  Users,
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
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatMoneyMinor } from "@/lib/money";
import {
  formatAppointmentCount,
  formatClinicTime,
  formatClinicWeekdayMonth,
  formatDayNumber,
  formatDurationMinutes,
  formatShortMonth,
} from "@/lib/i18n/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AppointmentStatusBadge, Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { cn } from "@/lib/utils";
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

function UtilizationRing({
  percent,
  label,
  sublabel,
  strokeColor,
  icon: Icon,
}: {
  percent: number;
  label: string;
  sublabel: string;
  strokeColor: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = 34;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div className="flex flex-col items-center text-center">
      <div className="relative h-24 w-24 flex items-center justify-center">
        <svg className="h-24 w-24 -rotate-90" viewBox="0 0 88 88" aria-hidden="true">
          <circle
            cx="44"
            cy="44"
            r={r}
            fill="none"
            stroke="#ECEEE5"
            strokeWidth="8"
          />
          <circle
            cx="44"
            cy="44"
            r={r}
            fill="none"
            stroke={strokeColor}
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
        {clamped}%
      </p>
      <p className="text-xs font-medium text-text-secondary">{label}</p>
      <p className="mt-0.5 text-[10px] tabular-nums text-text-muted">{sublabel}</p>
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
  const clamped = Math.max(8, Math.min(100, percent));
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
        <svg viewBox="0 0 200 112" className="w-full overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id="dentoraOliveGauge" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#B99870" />
              <stop offset="100%" stopColor="#65744D" />
            </linearGradient>
          </defs>
          <path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke="#ECEEE5"
            strokeWidth="22"
            strokeLinecap="round"
          />
          <path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke="url(#dentoraOliveGauge)"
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
          <Badge tone="olive" className="mt-1 text-[10px] px-2.5 py-0.5 tabular-nums">
            {deltaLabel}
          </Badge>
          <p className="mt-1 text-[11px] text-text-muted text-center">{subtitle}</p>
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
  const clinicTz = data?.clinicTimezone || user?.clinicTimezone || "Europe/Sarajevo";
  const currency = user?.clinicCurrency || "BAM";
  const firstNameShort = user?.fullName?.split(" ").slice(0, 2).join(" ") || "";

  const rawTrend = data?.analytics.revenueTrend ?? [];
  const maxRevenue = Math.max(1, ...rawTrend.map((r) => Math.round(r.revenueMinor / 100)));
  const chartData = rawTrend.map((m, idx) => {
    const monthNum = Number(m.month.slice(5)) - 1;
    const revMajor = Math.round(m.revenueMinor / 100);
    return {
      label: formatShortMonth(monthNum, locale),
      revenue: revMajor,
      paid: Math.round(m.paidMinor / 100),
      isHighlight: idx === rawTrend.length - 1 || (revMajor === maxRevenue && revMajor > 0),
      pillLabel: `${revMajor.toLocaleString(locale === "bs" ? "de-DE" : "en-US")} ${currency}`,
    };
  });

  // Mutually exclusive breakdown summing cleanly to 100% of totalPatients
  const totalP = data?.kpis.totalPatients ?? 0;
  const returningP = data?.kpis.returningPatients ?? 0;
  const singleVisitP = data?.kpis.singleVisitPatients ?? 0;
  const noCompletedP =
    data?.kpis.noCompletedVisitPatients ?? Math.max(0, totalP - returningP - singleVisitP);
  const safeDenom = Math.max(1, totalP);
  const returningPct = Math.round((returningP / safeDenom) * 100);
  const singlePct = Math.round((singleVisitP / safeDenom) * 100);
  const noCompletedPct = Math.max(0, 100 - returningPct - singlePct);
  const segRetW = returningP > 0 ? Math.max(20, returningPct) : 12;
  const segSingleW = Math.max(20, singlePct);
  const segNoneW = Math.max(16, 100 - segRetW - segSingleW);

  // Horizontal swimlane timeline appointments
  const timelineAppts = (data?.todaySchedule ?? []).filter((a) => a.status !== "CANCELLED").slice(0, 4);
  const timelineHours = ["08:00", "09:00", "10:00", "11:00", "12:00"];
  const activeHourLabel = "09:00";

  const finComp = data?.financialComparison;

  return (
    <AppShell>
      <div className="mx-auto max-w-[1440px] space-y-5 min-w-0">
        {/* ROW 1: Large Greeting + Date Pill + 3 Pill CTAs (Left) & 3 KPI Cards (Right) */}
        <div className="grid gap-5 lg:grid-cols-12 items-end min-w-0">
          <div className="lg:col-span-7 space-y-4 min-w-0">
            <h1 className="font-display text-3xl sm:text-[40px] font-normal tracking-[-0.03em] text-text-primary leading-[1.12]">
              {t.dashboard.welcomeBack} {firstNameShort}!
            </h1>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Floating White Date + Clinic Pill */}
              <div className="inline-flex items-center gap-2.5 rounded-full border border-border bg-surface px-3 py-1.5 shadow-card">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-semibold text-white tabular-nums">
                  {formatDayNumber(todayDate, clinicTz)}
                </span>
                <div className="leading-tight pr-1.5 min-w-0">
                  <p className="text-xs font-medium text-text-primary">
                    {formatClinicWeekdayMonth(todayDate, locale, clinicTz)}
                  </p>
                  {user?.clinicName && (
                    <p className="text-[10px] text-text-muted truncate max-w-[200px]">
                      {user.clinicName}
                    </p>
                  )}
                </div>
              </div>

              {can("patients:write") && (
                <Link href="/patients?new=1">
                  <Button variant="primary" size="pill" className="shadow-card">
                    <Plus className="h-4 w-4" />
                    {t.topbar.newPatient}
                  </Button>
                </Link>
              )}
              {can("appointments:write") && (
                <Link href="/calendar?new=1">
                  <Button variant="primary" size="pill" className="shadow-card">
                    <Calendar className="h-4 w-4" />
                    {t.topbar.newAppointment}
                  </Button>
                </Link>
              )}
              {can("reports:read") && (
                <Link href="/reports">
                  <Button variant="primary" size="pill" className="shadow-card">
                    <Download className="h-4 w-4" />
                    {t.dashboard.downloadReport}
                  </Button>
                </Link>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-3 gap-4 min-w-0">
            {loading || !data ? (
              <>
                <Skeleton className="h-36 rounded-card" />
                <Skeleton className="h-36 rounded-card" />
                <Skeleton className="h-36 rounded-card" />
              </>
            ) : (
              <>
                <Card className="p-5 flex flex-col justify-between min-h-[144px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-medium text-text-muted">
                      {t.dashboard.periodThisWeek}
                    </span>
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-surface-elevated text-text-secondary">
                      <Calendar className="h-4 w-4" />
                    </div>
                  </div>
                  <div>
                    <p className="font-display text-[32px] font-normal tabular-nums leading-none text-text-primary">
                      {data.kpis.appointmentsThisWeek}
                    </p>
                    <p className="mt-1.5 text-xs text-text-secondary leading-tight">
                      {t.dashboard.appointmentsThisWeek}
                    </p>
                  </div>
                </Card>

                <Card className="p-5 flex flex-col justify-between min-h-[144px]">
                  <div className="flex items-center justify-between gap-2">
                    {data.kpis.canceledDeltaPct !== null &&
                    data.kpis.canceledDeltaPct !== undefined ? (
                      <Badge tone={deltaToneToBadge(data.kpis.canceledTone)} className="text-[10px] px-2 py-0">
                        {data.kpis.canceledDeltaPct > 0 ? "+" : ""}
                        {data.kpis.canceledDeltaPct}%
                      </Badge>
                    ) : (
                      <span className="text-[10px] font-medium text-text-muted">
                        30d
                      </span>
                    )}
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-oak-subtle text-[#5C4529]">
                      <CalendarX2 className="h-4 w-4" />
                    </div>
                  </div>
                  <div>
                    <p className="font-display text-[32px] font-normal tabular-nums leading-none text-text-primary">
                      {data.kpis.canceledAppointments}
                    </p>
                    <p className="mt-1.5 text-xs text-text-secondary leading-tight">
                      {t.dashboard.canceledAppointments}
                    </p>
                  </div>
                </Card>

                <Card className="p-5 flex flex-col justify-between min-h-[144px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-medium text-text-muted">
                      30d
                    </span>
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-olive-soft text-primary">
                      <ClipboardCheck className="h-4 w-4" />
                    </div>
                  </div>
                  <div>
                    <p className="font-display text-[32px] font-normal tabular-nums leading-none text-text-primary">
                      {data.kpis.proceduresCompleted}
                    </p>
                    <p className="mt-1.5 text-xs text-text-secondary leading-tight">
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
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-12">
            <Skeleton className="h-72 lg:col-span-3 rounded-card" />
            <Skeleton className="h-72 lg:col-span-6 rounded-card" />
            <Skeleton className="h-72 lg:col-span-3 rounded-card" />
          </div>
        ) : (
          <>
            {/* ROW 2: Semi-Circular Gauge (3) | Financial Snapshot (6) | Vertical Assistant Card (3) */}
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-12 min-w-0">
              <Card className="md:col-span-1 lg:col-span-3 flex flex-col justify-between">
                <CardHeader className="pb-1">
                  <CardTitle className="font-medium">{t.dashboard.clinicCompletion}</CardTitle>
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
                    visitsLabel={`${t.dashboard.visitsLabel} (30d)`}
                    todayLabel={t.dashboard.todayLabel}
                    deltaLabel={`${data.kpis.totalCompleted30d ?? 0}/${data.kpis.totalNonCancelled30d ?? data.kpis.totalVisits30d}`}
                    subtitle={t.dashboard.avgCompletionWeek}
                  />
                </CardContent>
              </Card>

              <Card className="md:col-span-2 md:order-3 lg:order-none lg:col-span-6">
                <CardHeader className="flex-wrap">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="font-medium">{t.dashboard.financialSnapshot}</CardTitle>
                    {finComp?.hasBaseline && finComp.pct !== null ? (
                      <Badge tone={deltaToneToBadge(finComp.tone)}>
                        {finComp.pct >= 0 ? "↑" : "↓"} {Math.abs(finComp.pct)}%{" "}
                        {t.dashboard.mtdVsPrevMtd}
                      </Badge>
                    ) : (
                      <Badge tone="neutral">{t.dashboard.noComparisonBaseline}</Badge>
                    )}
                  </div>
                  <Badge tone="oak" className="px-3 py-1">
                    {chartData[0]?.label || ""} – {chartData[chartData.length - 1]?.label || ""}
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
                        <p className="font-display text-2xl font-normal tabular-nums text-warning">
                          {data.kpis.outstandingMinor !== null
                            ? formatMoneyMinor(data.kpis.outstandingMinor, currency, locale)
                            : "—"}
                        </p>
                        <p className="text-xs text-text-muted">{t.dashboard.outstandingTotal}</p>
                      </div>
                    </div>

                    <div className="sm:col-span-8 h-52 min-w-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData} barSize={32} margin={{ top: 26, right: 6, left: 0, bottom: 0 }}>
                          <XAxis dataKey="label" axisLine={false} tickLine={false} fontSize={12} stroke="#697064" />
                          <YAxis axisLine={false} tickLine={false} fontSize={11} width={40} stroke="#697064" />
                          <RechartsTooltip
                            contentStyle={{
                              backgroundColor: "#FFFFFF",
                              border: "1px solid #DFE3D8",
                              borderRadius: "12px",
                              fontSize: "12px",
                            }}
                            formatter={(val: unknown) => [
                              `${Number(val ?? 0).toLocaleString(locale === "bs" ? "de-DE" : "en-US")} ${currency}`,
                              t.dashboard.billedTotal,
                            ]}
                          />
                          <Bar dataKey="revenue" radius={[12, 12, 12, 12]} isAnimationActive={false}>
                            {chartData.map((entry, idx) => (
                              <Cell
                                key={`cell-${idx}`}
                                fill={entry.isHighlight ? "#65744D" : "#DCE3CD"}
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
                                const w = Number(props.width ?? 32);
                                return (
                                  <g transform={`translate(${x + w / 2}, ${Math.max(14, y - 10)})`}>
                                    <rect
                                      x={-36}
                                      y={-12}
                                      width={72}
                                      height={20}
                                      rx={10}
                                      fill="#65744D"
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

              {/* Featured Vertical Assistant Card — Honest "Asistent uskoro" + Working Shortcuts */}
              <div className="md:col-span-1 md:order-2 lg:order-none lg:col-span-3 min-w-0 rounded-card border border-primary-hover bg-primary p-6 text-white shadow-card flex flex-col justify-between min-h-[280px]">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-[15px] font-medium text-white flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-oak-subtle" />
                    {t.dashboard.assistantTitle}
                  </h2>
                  <span className="rounded-full bg-oak-subtle px-2.5 py-0.5 text-[11px] font-semibold text-[#5C4529] shrink-0">
                    {t.dashboard.assistantComingSoon}
                  </span>
                </div>

                {/* Nested Crisp White Speech Card */}
                <div className="my-4 rounded-[18px] border border-border bg-surface p-4 text-text-primary space-y-2">
                  <p className="text-xs leading-relaxed text-text-secondary">
                    {t.dashboard.assistantDescription}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <Badge tone="olive">
                      {t.dashboard.assistantPendingHint}: {data.pendingActions.draftNotesCount + data.pendingActions.pendingPlansCount}
                    </Badge>
                    {data.nextPatient && (
                      <Link
                        href={`/patients/${data.nextPatient.patientId}`}
                        className="inline-flex items-center gap-1 rounded-full bg-oak-subtle px-2.5 py-0.5 text-[11px] font-medium text-[#5C4529] hover:underline truncate max-w-full"
                      >
                        <span className="truncate">
                          {formatClinicTime(data.nextPatient.startTime, clinicTz)} · {data.nextPatient.patientName}
                        </span>
                      </Link>
                    )}
                  </div>
                </div>

                {/* Honest Functional Shortcuts (No Fake Mic/Chat/Upload Controls) */}
                <div className="space-y-1.5">
                  <Link
                    href="/calendar"
                    className="flex items-center justify-between rounded-full bg-white/15 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/25 transition-colors"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Calendar className="h-3.5 w-3.5 shrink-0" />
                      {t.dashboard.assistantShortcutCalendar}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                  </Link>
                  <Link
                    href="/patients"
                    className="flex items-center justify-between rounded-full bg-white/15 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/25 transition-colors"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Users className="h-3.5 w-3.5 shrink-0" />
                      {t.dashboard.assistantShortcutPatients}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                  </Link>
                  <Link
                    href="/treatments"
                    className="flex items-center justify-between rounded-full bg-white text-text-primary px-3.5 py-2 text-xs font-semibold hover:bg-olive-soft transition-colors"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Stethoscope className="h-3.5 w-3.5 shrink-0 text-primary" />
                      {t.dashboard.assistantShortcutPlans}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-primary" />
                  </Link>
                </div>
              </div>
            </div>

            {/* ROW 3: Patients Overview (5) | Upcoming Appointments Horizontal Ruler (4) | Today's Utilization Rings (3) */}
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-12 min-w-0">
              {/* Patients Overview */}
              <Card className="md:col-span-2 lg:col-span-5">
                <CardHeader>
                  <CardTitle className="font-medium">{t.dashboard.patientsOverview}</CardTitle>
                  <Link href="/patients" className="text-xs font-medium text-primary hover:underline">
                    {t.nav.patients}
                  </Link>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] text-text-muted">
                      <span className="truncate whitespace-nowrap" style={{ width: `${segRetW}%` }}>
                        {t.dashboard.returningTwoPlus}
                      </span>
                      <span className="truncate whitespace-nowrap" style={{ width: `${segSingleW}%` }}>
                        {t.dashboard.singleVisitPatients}
                      </span>
                      <span className="ml-auto shrink-0 whitespace-nowrap text-right">
                        {t.dashboard.noCompletedVisits}
                      </span>
                    </div>
                    <div className="flex h-12 w-full gap-1.5">
                      <div
                        className="h-full rounded-2xl bg-primary"
                        style={{ width: `${segRetW}%` }}
                        title={`${t.dashboard.returningTwoPlus}: ${returningP} (${returningPct}%)`}
                      />
                      <div
                        className="h-full rounded-2xl bg-oak"
                        style={{ width: `${segSingleW}%` }}
                        title={`${t.dashboard.singleVisitPatients}: ${singleVisitP} (${singlePct}%)`}
                      />
                      <div
                        className="h-full rounded-2xl border border-border bg-olive-soft"
                        style={{ width: `${segNoneW}%` }}
                        title={`${t.dashboard.noCompletedVisits}: ${noCompletedP} (${noCompletedPct}%)`}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center -space-x-2 mb-2">
                        <Avatar name="Adna Avdić" size="sm" color="#65744D" />
                        <Avatar name="Emir Begić" size="sm" color="#252A22" />
                        <Link
                          href="/patients"
                          aria-label={t.nav.patients}
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-ink text-white text-[10px]"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                      <p className="font-display text-2xl font-normal tabular-nums text-text-primary">
                        {totalP}
                      </p>
                      <p className="text-[11px] text-text-muted truncate">{t.dashboard.totalPatients}</p>
                      <Badge tone="neutral" className="mt-1.5 text-[10px] px-2 tabular-nums">
                        100%
                      </Badge>
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center -space-x-2 mb-2">
                        <Avatar name="Tarik Kovačević" size="sm" color="#65744D" />
                        <Avatar name="Hana Bašić" size="sm" color="#53613E" />
                        <Link
                          href="/patients"
                          aria-label={t.dashboard.returningTwoPlus}
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-ink text-white text-[10px]"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                      <p className="font-display text-2xl font-normal tabular-nums text-text-primary">
                        {returningP}
                      </p>
                      <p className="text-[11px] text-text-muted truncate">{t.dashboard.returningTwoPlus}</p>
                      <Badge tone="olive" className="mt-1.5 text-[10px] px-2 tabular-nums">
                        {returningPct}%
                      </Badge>
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center -space-x-2 mb-2">
                        <Avatar name="Amina Delić" size="sm" color="#B99870" />
                        <Avatar name="Mirza Salihović" size="sm" color="#8D714D" />
                        <Link
                          href="/patients"
                          aria-label={t.dashboard.singleVisitPatients}
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-ink text-white text-[10px]"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                      <p className="font-display text-2xl font-normal tabular-nums text-text-primary">
                        {singleVisitP}
                      </p>
                      <p className="text-[11px] text-text-muted truncate">{t.dashboard.singleVisitPatients}</p>
                      <Badge tone="oak" className="mt-1.5 text-[10px] px-2 tabular-nums">
                        {singlePct}%
                      </Badge>
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center -space-x-2 mb-2">
                        <Avatar name="Lejla Begić" size="sm" color="#484F43" />
                        <Avatar name="Amar Delić" size="sm" color="#65744D" />
                        <Link
                          href="/patients?new=1"
                          aria-label={t.topbar.newPatient}
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-ink text-white text-[10px]"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                      <p className="font-display text-2xl font-normal tabular-nums text-text-primary">
                        {data.kpis.newPatients30d ?? data.kpis.newPatientsThisMonth}
                      </p>
                      <p className="text-[11px] text-text-muted truncate">{t.dashboard.newPatients30dLabel}</p>
                      <Badge tone="olive" className="mt-1.5 text-[10px] px-2 tabular-nums">
                        +{data.kpis.newPatients30d ?? data.kpis.newPatientsThisMonth} · 30d
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Upcoming Appointments Horizontal Time-Ruler Swimlane */}
              <Card className="md:col-span-1 lg:col-span-4 flex flex-col justify-between overflow-hidden">
                <CardHeader className="pb-2">
                  <CardTitle className="font-medium">{t.dashboard.upcomingAppointments}</CardTitle>
                  <Link href="/calendar" className="text-xs font-medium text-primary hover:underline">
                    {t.dashboard.viewCalendar}
                  </Link>
                </CardHeader>
                <CardContent className="space-y-3">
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

                  {timelineAppts.length === 0 ? (
                    <EmptyState icon={Calendar} title={t.dashboard.noNextPatient} />
                  ) : (
                    <div className="relative space-y-2.5 py-1">
                      <div className="pointer-events-none absolute left-[24%] top-0 bottom-0 border-l border-dashed border-primary/40" />

                      {timelineAppts.map((appt, idx) => {
                        const offsetPct = Math.min(44, Math.max(4, idx * 12 + 6));
                        const isCompleted = appt.status === "COMPLETED";
                        return (
                          <div key={appt.id} className="relative flex items-center">
                            <Link
                              href={`/patients/${appt.patientId}`}
                              style={{ marginLeft: `${offsetPct}%` }}
                              className={cn(
                                "inline-flex items-center justify-between gap-3 rounded-full px-3.5 py-1.5 transition-colors max-w-[90%]",
                                isCompleted
                                  ? "border border-border bg-olive-soft text-text-primary hover:bg-surface-elevated"
                                  : "bg-primary text-white hover:bg-primary-hover shadow-card",
                              )}
                            >
                              <div className="min-w-0 leading-tight">
                                <p className="truncate text-xs font-medium">{appt.patientName}</p>
                                <p
                                  className={cn(
                                    "text-[10px] tabular-nums",
                                    isCompleted ? "text-text-secondary" : "text-white/85",
                                  )}
                                >
                                  {formatClinicTime(appt.startTime, clinicTz)} · {formatDurationMinutes(appt.durationMinutes)}
                                </p>
                              </div>
                              <Avatar name={appt.patientName} size="sm" color="#252A22" />
                            </Link>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Today's Utilization Circular Ring Indicators */}
              <Card className="md:col-span-1 lg:col-span-3 flex flex-col justify-between">
                <CardHeader>
                  <CardTitle className="font-medium">{t.dashboard.utilizationTitle}</CardTitle>
                  <Badge tone="neutral">{t.dashboard.periodToday}</Badge>
                </CardHeader>
                <CardContent className="flex items-center justify-around gap-3 py-4">
                  <UtilizationRing
                    percent={data.utilization?.dentist.pct ?? data.kpis.dentistUtilizationPct}
                    label={t.dashboard.dentistsLabel}
                    sublabel={`${data.utilization?.dentist.bookedMinutes ?? 0}/${data.utilization?.dentist.capacityMinutes ?? 0} min`}
                    strokeColor="#B99870"
                    icon={Stethoscope}
                  />
                  <UtilizationRing
                    percent={data.utilization?.chair.pct ?? data.kpis.chairUtilizationPct}
                    label={t.dashboard.chairsLabel}
                    sublabel={`${data.utilization?.chair.bookedMinutes ?? 0}/${data.utilization?.chair.capacityMinutes ?? 0} min`}
                    strokeColor="#65744D"
                    icon={Building2}
                  />
                </CardContent>
              </Card>
            </div>

            {/* Operational Schedule & Pending Actions Below Main 3-Row Bento */}
            <div className="grid gap-5 lg:grid-cols-12 min-w-0">
              <Card className="lg:col-span-8 min-w-0">
                <CardHeader className="border-b border-border-subtle">
                  <div className="flex items-center gap-2.5">
                    <CardTitle className="font-medium">{t.dashboard.todaySchedule}</CardTitle>
                    <Badge tone="neutral">
                      {formatAppointmentCount(data.todaySchedule.length, locale)}
                    </Badge>
                  </div>
                  <Link href="/calendar" className="text-xs font-medium text-primary hover:underline">
                    {t.dashboard.viewCalendar} →
                  </Link>
                </CardHeader>
                <CardContent className="pt-2">
                  {data.todaySchedule.length === 0 ? (
                    <EmptyState icon={Calendar} title={t.calendar.emptyDayTitle} />
                  ) : (
                    <div className="divide-y divide-border-subtle">
                      {data.todaySchedule.map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-16 shrink-0 text-xs font-semibold tabular-nums text-text-primary">
                              {formatClinicTime(item.startTime, clinicTz)}
                              <span className="block text-[10px] font-normal text-text-muted">
                                {formatDurationMinutes(item.durationMinutes)}
                              </span>
                            </div>
                            <span
                              className="h-7 w-1 rounded-full shrink-0"
                              style={{ backgroundColor: item.chairColor }}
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

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <AppointmentStatusBadge
                              status={item.status}
                              label={
                                t.appointmentStatuses[
                                  item.status as keyof typeof t.appointmentStatuses
                                ] || item.status
                              }
                            />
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
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="lg:col-span-4 min-w-0">
                <CardHeader>
                  <CardTitle className="font-medium">{t.dashboard.pendingActions}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Link
                    href="/patients"
                    className="flex items-center justify-between rounded-control bg-surface-elevated px-3 py-2 text-xs hover:bg-olive-soft/50 transition-colors"
                  >
                    <span className="text-text-secondary">{t.dashboard.draftClinicalNotes}</span>
                    <Badge tone={data.pendingActions.draftNotesCount > 0 ? "warning" : "neutral"}>
                      {data.pendingActions.draftNotesCount}
                    </Badge>
                  </Link>
                  <Link
                    href="/treatments"
                    className="flex items-center justify-between rounded-control bg-surface-elevated px-3 py-2 text-xs hover:bg-olive-soft/50 transition-colors"
                  >
                    <span className="text-text-secondary">{t.dashboard.pendingPlans}</span>
                    <Badge tone="oak">{data.pendingActions.pendingPlansCount}</Badge>
                  </Link>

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
                          <span className="truncate font-medium tabular-nums">
                            {formatClinicTime(a.startTime, clinicTz)} · {a.patientName}
                          </span>
                          {can("appointments:write") && (
                            <button
                              type="button"
                              onClick={() => void handleQuickStatus(a.id, "CONFIRMED")}
                              className="text-[11px] font-semibold text-primary hover:underline shrink-0 ml-2"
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
          </>
        )}
      </div>
    </AppShell>
  );
}
