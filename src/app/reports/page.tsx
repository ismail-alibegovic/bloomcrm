"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatMoneyMinor } from "@/lib/money";
import { formatNumber } from "@/lib/i18n/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

  return (
    <AppShell>
      <div className="mx-auto max-w-[1440px] space-y-5">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-text-primary">{t.nav.reports}</h1>
          <p className="text-xs text-text-muted">{t.reports.subtitle}</p>
        </div>

        {error && <ErrorState title={error} onRetry={load} retryLabel={t.common.retry} />}

        {loading || !data ? (
          <Skeleton className="h-96 w-full" />
        ) : (
          <>
            <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="p-4">
                <p className="text-xs text-text-muted">{t.reports.appointmentsCount}</p>
                <p className="mt-2 font-display text-2xl font-bold tabular-nums">
                  {formatNumber(data.appointmentsSummary.total, locale)}
                </p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-text-muted">{t.dashboard.billedTotal}</p>
                <p className="mt-2 font-display text-xl font-bold tabular-nums">
                  {formatMoneyMinor(data.financialSummary.billedMinor, currency, locale)}
                </p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-text-muted">{t.dashboard.collectedTotal}</p>
                <p className="mt-2 font-display text-xl font-bold tabular-nums text-success">
                  {formatMoneyMinor(data.financialSummary.collectedMinor, currency, locale)}
                </p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-text-muted">{t.dashboard.outstandingTotal}</p>
                <p className="mt-2 font-display text-xl font-bold tabular-nums text-warning">
                  {formatMoneyMinor(data.financialSummary.outstandingMinor, currency, locale)}
                </p>
              </Card>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <Card className="min-w-0">
                <CardHeader>
                  <CardTitle>{t.dashboard.chairsLabel}</CardTitle>
                </CardHeader>
                <CardContent className="h-64 min-w-0">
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
                      <Bar dataKey="count" fill="#65744D" radius={[8, 8, 2, 2]} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card className="min-w-0">
                <CardHeader>
                  <CardTitle>{t.dashboard.treatmentDistribution}</CardTitle>
                </CardHeader>
                <CardContent className="h-64 min-w-0">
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
                      <Bar dataKey="count" fill="#B99870" radius={[8, 8, 2, 2]} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
