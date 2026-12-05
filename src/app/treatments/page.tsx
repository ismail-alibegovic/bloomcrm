"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Calculator, Clock, Stethoscope } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatMoneyMinor } from "@/lib/money";
import { formatItemCount } from "@/lib/i18n/format";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/badge";
import { PageHeader, StatCard } from "@/components/ui/section-header";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";

interface PlanRow {
  id: string;
  name: string;
  status: string;
  estimatedTotalMinor: number;
  completedValueMinor: number;
  remainingValueMinor: number;
  patient: { id: string; patientNumber: string; firstName: string; lastName: string };
  responsibleDentist: { id: string; fullName: string };
  items: Array<{ id: string }>;
}

export default function TreatmentsPage() {
  const { user } = useAuth();
  const { locale, t } = useI18n();
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [status, setStatus] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/treatment-plans?status=${status}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed");
      const d = await res.json();
      setPlans(d.treatmentPlans || []);
    } catch {
      setError(t.common.errorLoad);
    } finally {
      setLoading(false);
    }
  }, [status, t.common.errorLoad]);

  useEffect(() => {
    void load();
  }, [load]);

  const currency = user?.clinicCurrency || "BAM";
  const totalEstimatedMinor = plans.reduce((s, p) => s + p.estimatedTotalMinor, 0);
  const totalRemainingMinor = plans.reduce((s, p) => s + p.remainingValueMinor, 0);

  return (
    <AppShell>
      <div className="mx-auto max-w-[1440px] space-y-5">
        <PageHeader
          icon={Stethoscope}
          title={t.treatmentPlans.title}
          subtitle={t.treatmentPlans.disclaimer}
          actions={
            <Select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              aria-label={t.patients.status}
              className="w-full sm:w-48 h-10 sm:text-xs"
            >
              <option value="ALL">{t.common.all}</option>
              {Object.entries(t.treatmentPlans.statuses).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </Select>
          }
        />

        {error && <ErrorState title={error} onRetry={load} retryLabel={t.common.retry} />}

        {loading ? (
          <Skeleton className="h-80 w-full" />
        ) : (
          <>
            <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
              <StatCard
                icon={Stethoscope}
                tone="primary"
                label={t.treatmentPlans.totalPlansCount}
                value={plans.length}
              />
              <StatCard
                icon={Calculator}
                tone="oak"
                label={t.treatmentPlans.estimatedTotal}
                value={formatMoneyMinor(totalEstimatedMinor, currency, locale)}
              />
              <StatCard
                icon={Clock}
                tone="warning"
                label={t.treatmentPlans.remainingValue}
                value={formatMoneyMinor(totalRemainingMinor, currency, locale)}
                valueClassName="text-primary"
              />
            </div>

            {plans.length === 0 ? (
              <EmptyState icon={Stethoscope} title={t.common.noData} />
            ) : (
              <>
                {/* Mobile Treatment Plan Cards (< md) */}
                <div className="md:hidden space-y-3">
                  {plans.map((p) => (
                    <Card key={p.id} className="p-4 sm:p-5 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-text-primary truncate">
                            {p.name} ({formatItemCount(p.items.length, locale)})
                          </p>
                          <Link
                            href={`/patients/${p.patient.id}?tab=plans`}
                            className="text-xs font-medium text-primary hover:underline block truncate mt-0.5"
                          >
                            {p.patient.firstName} {p.patient.lastName}
                          </Link>
                          <p className="text-[11px] text-text-muted truncate">
                            {p.responsibleDentist.fullName}
                          </p>
                        </div>
                        <StatusBadge
                          status={p.status}
                          label={
                            t.treatmentPlans.statuses[
                              p.status as keyof typeof t.treatmentPlans.statuses
                            ] || p.status
                          }
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2.5 rounded-panel bg-canvas/70 border border-border-subtle p-3 text-xs">
                        <div>
                          <span className="block text-[10px] text-text-muted">{t.treatmentPlans.estimatedTotal}</span>
                          <span className="font-semibold tabular-nums">
                            {formatMoneyMinor(p.estimatedTotalMinor, currency, locale)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-text-muted">{t.treatmentPlans.remainingValue}</span>
                          <span className="font-semibold tabular-nums text-primary">
                            {formatMoneyMinor(p.remainingValueMinor, currency, locale)}
                          </span>
                        </div>
                      </div>
                      <Link href={`/patients/${p.patient.id}?tab=plans`} className="block">
                        <Button size="pill-sm" variant="secondary" className="w-full">
                          {t.dashboard.openAction}
                        </Button>
                      </Link>
                    </Card>
                  ))}
                </div>

                {/* Desktop Table (>= md) */}
                <Card className="max-md:hidden md:block overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[13px]">
                      <thead className="border-b border-border bg-canvas/70 text-[11px] font-medium uppercase tracking-wider text-text-muted">
                        <tr>
                          <th className="px-5 py-3.5">{t.treatmentPlans.planName}</th>
                          <th className="px-5 py-3.5">{t.calendar.patient}</th>
                          <th className="px-5 py-3.5">{t.calendar.dentist}</th>
                          <th className="px-5 py-3.5">{t.treatmentPlans.estimatedTotal}</th>
                          <th className="px-5 py-3.5">{t.treatmentPlans.remainingValue}</th>
                          <th className="px-5 py-3.5">{t.patients.status}</th>
                          <th className="px-5 py-3.5 text-right">{t.common.actions}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-subtle">
                        {plans.map((p) => (
                          <tr key={p.id} className="hover:bg-canvas/55 transition-colors">
                            <td className="px-5 py-3.5 font-semibold text-text-primary">
                              {p.name} ({formatItemCount(p.items.length, locale)})
                            </td>
                            <td className="px-5 py-3.5">
                              <Link
                                href={`/patients/${p.patient.id}?tab=plans`}
                                className="font-medium text-primary hover:underline"
                              >
                                {p.patient.firstName} {p.patient.lastName}
                              </Link>
                            </td>
                            <td className="px-5 py-3.5 text-text-secondary">{p.responsibleDentist.fullName}</td>
                            <td className="px-5 py-3.5 tabular-nums font-semibold">
                              {formatMoneyMinor(p.estimatedTotalMinor, currency, locale)}
                            </td>
                            <td className="px-5 py-3.5 tabular-nums text-primary font-semibold">
                              {formatMoneyMinor(p.remainingValueMinor, currency, locale)}
                            </td>
                            <td className="px-5 py-3.5">
                              <StatusBadge
                                status={p.status}
                                label={
                                  t.treatmentPlans.statuses[
                                    p.status as keyof typeof t.treatmentPlans.statuses
                                  ] || p.status
                                }
                              />
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <Link href={`/patients/${p.patient.id}?tab=plans`}>
                                <Button size="pill-sm" variant="secondary">
                                  {t.dashboard.openAction}
                                </Button>
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
