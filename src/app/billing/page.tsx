"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CreditCard, Printer } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { translateApiError } from "@/lib/i18n/api-errors";
import { formatMoneyMinor, parseMajorToMinor } from "@/lib/money";
import { formatClinicDate } from "@/lib/i18n/format";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";

interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  status: string;
  currency: string;
  totalMinor: number;
  paidMinor: number;
  balanceMinor: number;
  issuedAt: string;
  patient: { id: string; patientNumber: string; firstName: string; lastName: string };
}

export default function BillingPage() {
  const { user, can } = useAuth();
  const { locale, t } = useI18n();
  const clinicTz = user?.clinicTimezone || "Europe/Sarajevo";
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [status, setStatus] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [payInvoice, setPayInvoice] = useState<InvoiceRow | null>(null);
  const [payAmountMajor, setPayAmountMajor] = useState("0");
  const [payMethod, setPayMethod] = useState("CASH");
  const [payRef, setPayRef] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/invoices?status=${status}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed");
      const d = await res.json();
      setInvoices(d.invoices || []);
    } catch {
      setError(t.common.errorLoad);
    } finally {
      setLoading(false);
    }
  }, [status, t.common.errorLoad]);

  useEffect(() => {
    void load();
  }, [load]);

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payInvoice) return;
    const res = await fetch(`/api/invoices/${payInvoice.id}/payments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amountMinor: parseMajorToMinor(payAmountMajor),
        method: payMethod,
        reference: payRef || null,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      toast.error(translateApiError(d.error, t));
      return;
    }
    toast.success(t.billing.recordPayment);
    setPayInvoice(null);
    void load();
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-[1440px] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-bold text-text-primary">{t.billing.title}</h1>
            <p className="text-xs text-text-muted">{t.billing.nonFiscalNotice}</p>
          </div>
          <Select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label={t.patients.status}
            className="w-full sm:w-44 sm:text-xs"
          >
            <option value="ALL">{t.common.all}</option>
            {Object.entries(t.billing.statuses).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </Select>
        </div>

        {error && <ErrorState title={error} onRetry={load} retryLabel={t.common.retry} />}

        {loading ? (
          <Skeleton className="h-80 w-full" />
        ) : invoices.length === 0 ? (
          <EmptyState icon={CreditCard} title={t.common.noData} />
        ) : (
          <>
            {/* Mobile Invoice Cards (< md) */}
            <div className="md:hidden space-y-2.5">
              {invoices.map((inv) => (
                <Card key={inv.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm tabular-nums text-text-primary">
                        {inv.invoiceNumber}
                      </p>
                      <Link
                        href={`/patients/${inv.patient.id}?tab=billing`}
                        className="text-xs font-medium text-primary hover:underline block truncate"
                      >
                        {inv.patient.firstName} {inv.patient.lastName}
                      </Link>
                      <p className="text-[11px] tabular-nums text-text-muted">
                        {formatClinicDate(inv.issuedAt, locale, clinicTz)}
                      </p>
                    </div>
                    <StatusBadge
                      status={inv.status}
                      label={
                        t.billing.statuses[inv.status as keyof typeof t.billing.statuses] ||
                        inv.status
                      }
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2 rounded-control bg-surface-elevated p-2.5 text-xs">
                    <div className="min-w-0">
                      <span className="block text-[10px] text-text-muted">{t.billing.totalAmount}</span>
                      <span className="font-semibold tabular-nums block truncate">
                        {formatMoneyMinor(inv.totalMinor, inv.currency, locale)}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[10px] text-text-muted">{t.billing.paidAmount}</span>
                      <span className="font-semibold tabular-nums text-success block truncate">
                        {formatMoneyMinor(inv.paidMinor, inv.currency, locale)}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[10px] text-text-muted">{t.billing.balanceDue}</span>
                      <span className="font-semibold tabular-nums text-warning block truncate">
                        {formatMoneyMinor(inv.balanceMinor, inv.currency, locale)}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/patients/${inv.patient.id}/invoices/${inv.id}/print`}>
                      <Button size="sm" variant="secondary" aria-label={t.billing.printStatement}>
                        <Printer className="h-3.5 w-3.5" />
                        <span>{t.billing.printStatement}</span>
                      </Button>
                    </Link>
                    {can("billing:write") && inv.balanceMinor > 0 && inv.status !== "VOID" && (
                      <Button
                        size="sm"
                        variant="primary"
                        className="flex-1"
                        onClick={() => {
                          setPayInvoice(inv);
                          setPayAmountMajor(String(inv.balanceMinor / 100));
                        }}
                      >
                        {t.billing.recordPayment}
                      </Button>
                    )}
                  </div>
                </Card>
              ))}
            </div>

            {/* Desktop Table (>= md) */}
            <Card className="max-md:hidden md:block overflow-hidden">
              <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-surface-elevated text-[11px] font-semibold uppercase text-text-muted">
                  <tr>
                    <th className="px-4 py-3">{t.billing.invoiceNumber}</th>
                    <th className="px-4 py-3">{t.calendar.patient}</th>
                    <th className="px-4 py-3">{t.billing.issuedAt}</th>
                    <th className="px-4 py-3">{t.billing.totalAmount}</th>
                    <th className="px-4 py-3">{t.billing.paidAmount}</th>
                    <th className="px-4 py-3">{t.billing.balanceDue}</th>
                    <th className="px-4 py-3">{t.patients.status}</th>
                    <th className="px-4 py-3 text-right">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-surface-elevated/60">
                      <td className="px-4 py-3 font-semibold tabular-nums">{inv.invoiceNumber}</td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/patients/${inv.patient.id}?tab=billing`}
                          className="font-medium text-primary hover:underline"
                        >
                          {inv.patient.firstName} {inv.patient.lastName}
                        </Link>
                      </td>
                      <td className="px-4 py-3 tabular-nums text-text-muted">
                        {formatClinicDate(inv.issuedAt, locale, clinicTz)}
                      </td>
                      <td className="px-4 py-3 tabular-nums font-semibold">
                        {formatMoneyMinor(inv.totalMinor, inv.currency, locale)}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-success">
                        {formatMoneyMinor(inv.paidMinor, inv.currency, locale)}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-warning font-semibold">
                        {formatMoneyMinor(inv.balanceMinor, inv.currency, locale)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          status={inv.status}
                          label={
                            t.billing.statuses[inv.status as keyof typeof t.billing.statuses] ||
                            inv.status
                          }
                        />
                      </td>
                      <td className="px-4 py-3 text-right space-x-1.5">
                        <Link href={`/patients/${inv.patient.id}/invoices/${inv.id}/print`}>
                          <Button size="sm" variant="secondary" aria-label={t.billing.printStatement} title={t.billing.printStatement}>
                            <Printer className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
                        {can("billing:write") && inv.balanceMinor > 0 && inv.status !== "VOID" && (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => {
                              setPayInvoice(inv);
                              setPayAmountMajor(String(inv.balanceMinor / 100));
                            }}
                          >
                            {t.billing.recordPayment}
                          </Button>
                        )}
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

      <Modal
        open={Boolean(payInvoice)}
        onClose={() => setPayInvoice(null)}
        title={t.billing.recordPayment}
      >
        <form onSubmit={handlePay} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">
              {t.billing.amountLabel} ({payInvoice?.currency || user?.clinicCurrency || "BAM"})
            </label>
            <Input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={payAmountMajor}
              onChange={(e) => setPayAmountMajor(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">
              {t.billing.paymentMethod}
            </label>
            <Select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
              {Object.entries(t.billing.methods).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">
              {t.billing.reference}
            </label>
            <Input
              placeholder={t.billing.reference}
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setPayInvoice(null)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
