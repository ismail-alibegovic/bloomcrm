"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BarChart3, Calendar, CheckCircle2, Clock, Layers, Receipt, Stethoscope } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatMoneyMinor } from "@/lib/money";
import { formatNumber } from "@/lib/i18n/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, SectionIconBadge, StatCard } from "@/components/ui/section-header";
import { ErrorState, Skeleton } from "@/components/ui/states";

interface ReportsResponse {
  appointmentsSummary: { total: number; byStatus: Record<string, number> };
  financialSummary: {
    billedMinor: number;
    collectedMinor: number;
    outstandingMinor: number;
    paymentsByMethod: Record<string, number>;
  };
  chairUtilization: Array<{ name: string; color: string; minutes: number; count: number }>;
  dentistActivity: Array<{ name: string; count: number; completed: number }>;
  serviceBreakdown: Array<{ nameBs: string; nameEn: string; color: string; count: number }>;
}

export default function ReportsPage() {
  const { user } = useAuth();
  const { locale, t } = useI18n();
  const [data, setData] = useState<ReportsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/reports", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed");
      setData(await res.json());
    } catch {
      setError(t.common.errorLoad);
    } finally {
      setLoading(false);
    }
  }, [t.common.errorLoad]);

  useEffect(() => {
    void load();
  }, [load]);

  const currency = user?.clinicCurrency || "BAM";
  const maxDentistCount = Math.max(1, ...(data?.dentistActivity.map((d) => d.count) ?? [1]));

  return (
    <AppShell>
      <div className="mx-auto max-w-[1440px] space-y-5">
        <PageHeader
          icon={BarChart3}
          title={t.nav.reports}
          subtitle={t.reports.subtitle}
        />

        {error && <ErrorState title={error} onRetry={load} retryLabel={t.common.retry} />}

        {loading || !data ? (
          <Skeleton className="h-96 w-full" />
        ) : (
          <>
            <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                icon={Calendar}
                tone="primary"
                label={t.reports.appointmentsCount}
                value={formatNumber(data.appointmentsSummary.total, locale)}
              />
              <StatCard
                icon={Receipt}
                tone="oak"
                label={t.dashboard.billedTotal}
                value={formatMoneyMinor(data.financialSummary.billedMinor, currency, locale)}
              />
              <StatCard
                icon={CheckCircle2}
                tone="success"
                label={t.dashboard.collectedTotal}
                value={formatMoneyMinor(data.financialSummary.collectedMinor, currency, locale)}
                valueClassName="text-success"
              />
              <StatCard
                icon={Clock}
                tone="warning"
                label={t.dashboard.outstandingTotal}
                value={formatMoneyMinor(data.financialSummary.outstandingMinor, currency, locale)}
                valueClassName="text-warning"
              />
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <Card className="min-w-0">
                <CardHeader>
                  <CardTitle>{t.dashboard.chairsLabel}</CardTitle>
                  <SectionIconBadge icon={Layers} tone="primary" />
                </CardHeader>
                <CardContent className="h-72 min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.chairUtilization} barSize={36}>
                      <XAxis dataKey="name" fontSize={11} axisLine={false} tickLine={false} stroke="#697064" />
                      <YAxis fontSize={11} axisLine={false} tickLine={false} stroke="#697064" />
                      <Tooltip
                        formatter={(val: unknown) => [
                          formatNumber(Number(val ?? 0), locale),
                          t.reports.appointmentsSeriesLabel,
                        ]}
                        contentStyle={{
                          backgroundColor: "#FFFFFF",
                          border: "1px solid #DFE3D8",
                          borderRadius: "10px",
                          fontSize: "12px",
                        }}
                      />
                      <Bar dataKey="count" fill="#65744D" radius={[10, 10, 4, 4]} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card className="min-w-0">
                <CardHeader>
                  <CardTitle>{t.dashboard.treatmentDistribution}</CardTitle>
                  <SectionIconBadge icon={Stethoscope} tone="oak" />
                </CardHeader>
                <CardContent className="h-72 min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.serviceBreakdown.slice(0, 7).map((s) => ({
                        name: locale === "bs" ? s.nameBs : s.nameEn,
                        count: s.count,
                      }))}
                      barSize={28}
                    >
                      <XAxis dataKey="name" fontSize={10} axisLine={false} tickLine={false} stroke="#697064" />
                      <YAxis fontSize={11} axisLine={false} tickLine={false} stroke="#697064" />
                      <Tooltip
                        formatter={(val: unknown) => [
                          formatNumber(Number(val ?? 0), locale),
                          t.reports.proceduresSeriesLabel,
                        ]}
                        contentStyle={{
                          backgroundColor: "#FFFFFF",
                          border: "1px solid #DFE3D8",
                          borderRadius: "10px",
                          fontSize: "12px",
                        }}
                      />
                      <Bar dataKey="count" fill="#B99870" radius={[10, 10, 4, 4]} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>

            {data.dentistActivity.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>{t.reports.dentistActivity}</CardTitle>
                  <SectionIconBadge icon={Stethoscope} tone="primary" />
                </CardHeader>
                <CardContent className="space-y-3">
                  {data.dentistActivity.map((d) => {
                    const widthPct = Math.round((d.count / maxDentistCount) * 100);
                    return (
                      <div key={d.name} className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-text-primary">{d.name}</span>
                          <span className="tabular-nums text-text-muted">
                            <strong className="font-semibold text-primary">
                              {formatNumber(d.completed, locale)}
                            </strong>{" "}
                            / {formatNumber(d.count, locale)} {t.reports.completedOfTotal}
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-elevated">
                          <div
                            className="h-full rounded-full bg-primary transition-all"
                            style={{ width: `${Math.max(4, widthPct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
