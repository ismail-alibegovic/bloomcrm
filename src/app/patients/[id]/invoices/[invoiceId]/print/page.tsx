"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Printer } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatClinicDate } from "@/lib/i18n/format";
import { formatMoneyMinor } from "@/lib/money";
import { Button } from "@/components/ui/button";

export default function PrintInvoicePage() {
  const { id, invoiceId } = useParams<{ id: string; invoiceId: string }>();
  const { locale, t } = useI18n();
  const [invoice, setInvoice] = useState<{
    invoiceNumber: string;
    issuedAt: string;
    currency: string;
    subtotalMinor: number;
    discountMinor: number;
    totalMinor: number;
    paidMinor: number;
    balanceMinor: number;
    clinic: {
      name: string;
      address: string | null;
      city: string | null;
      phone: string | null;
      email: string | null;
      website: string | null;
      documentHeader: string | null;
      documentFooter: string | null;
    };
    patient: { patientNumber: string; firstName: string; lastName: string; phone: string };
    items: Array<{ id: string; description: string; toothFdi: string | null; quantity: number; unitPriceMinor: number; totalMinor: number }>;
    payments: Array<{ id: string; amountMinor: number; method: string; paidAt: string; reference: string | null }>;
  } | null>(null);

  useEffect(() => {
    fetch(`/api/invoices/${invoiceId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.invoice) setInvoice(d.invoice);
      })
      .catch(() => undefined);
  }, [invoiceId]);

  if (!invoice) {
    return <div className="p-8 text-sm text-text-muted">{t.common.loading}</div>;
  }

  return (
    <div className="min-h-screen bg-white p-4 sm:p-8 text-text-primary">
      <div className="no-print mx-auto mb-6 flex max-w-3xl flex-wrap items-center justify-between gap-2">
        <Link href={`/patients/${id}?tab=billing`}>
          <Button variant="secondary" size="sm">
            <ArrowLeft className="h-4 w-4" />
            {t.common.back}
          </Button>
        </Link>
        <Button onClick={() => window.print()} size="sm">
          <Printer className="h-4 w-4" />
          {t.billing.printStatement}
        </Button>
      </div>

      <div className="mx-auto max-w-3xl rounded-card border border-border p-4 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-border pb-4">
          <div>
            <h1 className="font-display text-xl font-bold">{invoice.clinic.name}</h1>
            {invoice.clinic.documentHeader && (
              <p className="mt-0.5 text-xs font-medium text-text-secondary">
                {invoice.clinic.documentHeader}
              </p>
            )}
            <p className="mt-0.5 text-xs text-text-muted">
              {[
                [invoice.clinic.address, invoice.clinic.city].filter(Boolean).join(", "),
                invoice.clinic.phone,
                invoice.clinic.website,
                invoice.clinic.email,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <div className="sm:text-right text-xs">
            <p className="font-bold text-sm">{invoice.invoiceNumber}</p>
            <p className="text-text-muted tabular-nums">{formatClinicDate(invoice.issuedAt, locale)}</p>
          </div>
        </div>

        <div className="text-xs">
          <p className="text-text-muted">{t.calendar.patient}</p>
          <p className="font-semibold text-sm">
            {invoice.patient.firstName} {invoice.patient.lastName} ({invoice.patient.patientNumber})
          </p>
          <p className="text-text-muted">{invoice.patient.phone}</p>
        </div>

        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-border text-text-muted">
              <th className="py-2">{t.treatmentPlans.procedure}</th>
              <th className="py-2">{t.treatmentPlans.qty}</th>
              <th className="py-2 text-right">{t.treatmentPlans.total}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {invoice.items.map((item) => (
              <tr key={item.id}>
                <td className="py-2.5 font-medium">{item.description}</td>
                <td className="py-2.5 tabular-nums">{item.quantity}</td>
                <td className="py-2.5 text-right font-semibold tabular-nums">
                  {formatMoneyMinor(item.totalMinor, invoice.currency, locale)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-end border-t border-border pt-4">
          <div className="w-64 space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-text-muted">{t.billing.totalAmount}</span>
              <span className="font-bold tabular-nums">
                {formatMoneyMinor(invoice.totalMinor, invoice.currency, locale)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-muted">{t.billing.paidAmount}</span>
              <span className="tabular-nums text-success">
                {formatMoneyMinor(invoice.paidMinor, invoice.currency, locale)}
              </span>
            </div>
            <div className="flex justify-between border-t border-border pt-1 font-bold">
              <span>{t.billing.balanceDue}</span>
              <span className="tabular-nums text-warning">
                {formatMoneyMinor(invoice.balanceMinor, invoice.currency, locale)}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-control bg-surface-elevated p-3 text-[11px] text-text-muted space-y-1">
          {invoice.clinic.documentFooter && (
            <p className="font-medium text-text-secondary">{invoice.clinic.documentFooter}</p>
          )}
          <p>{t.billing.nonFiscalNotice}</p>
        </div>
      </div>
    </div>
  );
}
