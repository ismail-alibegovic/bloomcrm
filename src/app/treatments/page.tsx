"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Stethoscope } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatMoneyMinor } from "@/lib/money";
import { formatItemCount } from "@/lib/i18n/format";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/badge";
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

  return (
    <AppShell>
      <div className="mx-auto max-w-[1440px] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-bold text-text-primary">
              {t.treatmentPlans.title}
            </h1>
            <p className="text-xs text-text-muted">{t.treatmentPlans.disclaimer}</p>
          </div>
          <Select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label={t.patients.status}
            className="w-full sm:w-44 sm:text-xs"
          >
            <option value="ALL">{t.common.all}</option>
            {Object.entries(t.treatmentPlans.statuses).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </Select>
        </div>

        {error && <ErrorState title={error} onRetry={load} retryLabel={t.common.retry} />}

        {loading ? (
          <Skeleton className="h-80 w-full" />
        ) : plans.length === 0 ? (
          <EmptyState icon={Stethoscope} title={t.common.noData} />
        ) : (
          <>
            {/* Mobile Treatment Plan Cards (< md) */}
            <div className="md:hidden space-y-2.5">
              {plans.map((p) => (
                <Card key={p.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-text-primary truncate">
                        {p.name} ({formatItemCount(p.items.length, locale)})
                      </p>
                      <Link
                        href={`/patients/${p.patient.id}?tab=plans`}
                        className="text-xs font-medium text-primary hover:underline block truncate"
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
                  <div className="grid grid-cols-2 gap-2 rounded-control bg-surface-elevated p-2.5 text-xs">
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
                    <Button size="sm" variant="secondary" className="w-full">
                      {t.dashboard.openAction}
                    </Button>
                  </Link>
                </Card>
              ))}
            </div>

            {/* Desktop Table (>= md) */}
            <Card className="max-md:hidden md:block overflow-hidden">
              <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-surface-elevated text-[11px] font-semibold uppercase text-text-muted">
                  <tr>
                    <th className="px-4 py-3">{t.treatmentPlans.planName}</th>
                    <th className="px-4 py-3">{t.calendar.patient}</th>
                    <th className="px-4 py-3">{t.calendar.dentist}</th>
                    <th className="px-4 py-3">{t.treatmentPlans.estimatedTotal}</th>
                    <th className="px-4 py-3">{t.treatmentPlans.remainingValue}</th>
                    <th className="px-4 py-3">{t.patients.status}</th>
                    <th className="px-4 py-3 text-right">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {plans.map((p) => (
                    <tr key={p.id} className="hover:bg-surface-elevated/60">
                      <td className="px-4 py-3 font-semibold">
                        {p.name} ({formatItemCount(p.items.length, locale)})
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/patients/${p.patient.id}?tab=plans`}
                          className="font-medium text-primary hover:underline"
                        >
                          {p.patient.firstName} {p.patient.lastName}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-text-secondary">{p.responsibleDentist.fullName}</td>
                      <td className="px-4 py-3 tabular-nums font-semibold">
                        {formatMoneyMinor(p.estimatedTotalMinor, currency, locale)}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-primary font-semibold">
                        {formatMoneyMinor(p.remainingValueMinor, currency, locale)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          status={p.status}
                          label={
                            t.treatmentPlans.statuses[
                              p.status as keyof typeof t.treatmentPlans.statuses
                            ] || p.status
                          }
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link href={`/patients/${p.patient.id}?tab=plans`}>
                          <Button size="sm" variant="secondary">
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
      </div>
    </AppShell>
  );
}
