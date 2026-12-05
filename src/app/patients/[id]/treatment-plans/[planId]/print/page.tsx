"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Printer } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatClinicDate } from "@/lib/i18n/format";
import { formatMoneyMinor } from "@/lib/money";
import { Button } from "@/components/ui/button";

export default function PrintTreatmentPlanPage() {
  const { id, planId } = useParams<{ id: string; planId: string }>();
  const { locale, t } = useI18n();
  const [plan, setPlan] = useState<{
    name: string;
    createdAt: string;
    notes: string | null;
    estimatedTotalMinor: number;
    completedValueMinor: number;
    remainingValueMinor: number;
    clinic: {
      name: string;
      address: string | null;
      city: string | null;
      phone: string | null;
      email: string | null;
      website: string | null;
      documentHeader: string | null;
      documentFooter: string | null;
      currency: string;
    };
    patient: { patientNumber: string; firstName: string; lastName: string; phone: string };
    responsibleDentist: { fullName: string };
    items: Array<{ id: string; procedureName: string; toothFdi: string | null; surfaces: string[]; stage: number; quantity: number; unitPriceMinor: number; discountMinor: number; totalMinor: number; status: string }>;
  } | null>(null);

  useEffect(() => {
    fetch(`/api/treatment-plans/${planId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.treatmentPlan) setPlan(d.treatmentPlan);
      })
      .catch(() => undefined);
  }, [planId]);

  if (!plan) {
    return <div className="p-8 text-sm text-text-muted">{t.common.loading}</div>;
  }

  return (
    <div className="min-h-screen bg-white p-4 sm:p-8 text-text-primary">
      <div className="no-print mx-auto mb-6 flex max-w-3xl flex-wrap items-center justify-between gap-2">
        <Link href={`/patients/${id}?tab=plans`}>
          <Button variant="secondary" size="sm">
            <ArrowLeft className="h-4 w-4" />
            {t.common.back}
          </Button>
        </Link>
        <Button onClick={() => window.print()} size="sm">
          <Printer className="h-4 w-4" />
          {t.treatmentPlans.printPlan}
        </Button>
      </div>

      <div className="mx-auto max-w-3xl rounded-card border border-border p-4 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-border pb-4">
          <div>
            <h1 className="font-display text-xl font-bold">{plan.clinic.name}</h1>
            {plan.clinic.documentHeader && (
              <p className="mt-0.5 text-xs font-medium text-text-secondary">
                {plan.clinic.documentHeader}
              </p>
            )}
            <p className="mt-0.5 text-xs text-text-muted">
              {[
                [plan.clinic.address, plan.clinic.city].filter(Boolean).join(", "),
                plan.clinic.phone,
                plan.clinic.website,
                plan.clinic.email,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <div className="sm:text-right text-xs">
            <p className="font-semibold">{plan.name}</p>
            <p className="text-text-muted tabular-nums">{formatClinicDate(plan.createdAt, locale)}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <p className="text-text-muted">{t.calendar.patient}</p>
            <p className="font-semibold text-sm">
              {plan.patient.firstName} {plan.patient.lastName} ({plan.patient.patientNumber})
            </p>
            <p className="text-text-muted">{plan.patient.phone}</p>
          </div>
          <div className="sm:text-right">
            <p className="text-text-muted">{t.calendar.dentist}</p>
            <p className="font-semibold text-sm">{plan.responsibleDentist.fullName}</p>
          </div>
        </div>

        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-border text-text-muted">
              <th className="py-2">{t.treatmentPlans.stage}</th>
              <th className="py-2">{t.treatmentPlans.procedure}</th>
              <th className="py-2">{t.treatmentPlans.tooth}</th>
              <th className="py-2 text-right">{t.treatmentPlans.total}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {plan.items.map((item) => (
              <tr key={item.id}>
                <td className="py-2.5 tabular-nums">{item.stage}</td>
                <td className="py-2.5 font-medium">{item.procedureName}</td>
                <td className="py-2.5 tabular-nums">{item.toothFdi || "—"}</td>
                <td className="py-2.5 text-right font-semibold tabular-nums">
                  {formatMoneyMinor(item.totalMinor, plan.clinic.currency, locale)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-end border-t border-border pt-4">
          <div className="w-64 space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-text-muted">{t.treatmentPlans.estimatedTotal}</span>
              <span className="font-bold tabular-nums">
                {formatMoneyMinor(plan.estimatedTotalMinor, plan.clinic.currency, locale)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-muted">{t.treatmentPlans.completedValue}</span>
              <span className="tabular-nums">
                {formatMoneyMinor(plan.completedValueMinor, plan.clinic.currency, locale)}
              </span>
            </div>
            <div className="flex justify-between border-t border-border pt-1 font-semibold">
              <span>{t.treatmentPlans.remainingValue}</span>
              <span className="tabular-nums">
                {formatMoneyMinor(plan.remainingValueMinor, plan.clinic.currency, locale)}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-control bg-surface-elevated p-3 text-[11px] text-text-muted space-y-1">
          {plan.clinic.documentFooter && (
            <p className="font-medium text-text-secondary">{plan.clinic.documentFooter}</p>
          )}
          <p>{t.treatmentPlans.disclaimer}</p>
        </div>
      </div>
    </div>
  );
}
