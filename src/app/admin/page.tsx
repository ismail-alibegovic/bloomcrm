"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Building2, Calendar, CheckCircle2, Plus, ShieldCheck, UserCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { translateApiError } from "@/lib/i18n/api-errors";
import { formatNumber } from "@/lib/i18n/format";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { PageHeader, SectionIconBadge, StatCard } from "@/components/ui/section-header";
import { ErrorState, Skeleton } from "@/components/ui/states";

interface AdminClinic {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  status: string;
  subscription: { plan: string; status: string } | null;
  _count: { memberships: number; chairs: number; patients: number; appointments: number };
}

export default function PlatformAdminPage() {
  const { locale, t } = useI18n();
  const [clinics, setClinics] = useState<AdminClinic[]>([]);
  const [metrics, setMetrics] = useState<{
    totalClinics: number;
    activeClinics: number;
    totalStaff: number;
    totalPatients: number;
    totalAppointments: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [form, setForm] = useState({
    name: "",
    slug: "",
    city: "",
    plan: "PROFESSIONAL",
    ownerName: "",
    ownerEmail: "",
    ownerPassword: "DentoraClinic2026!",
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cRes, mRes] = await Promise.all([
        fetch("/api/admin/clinics", { cache: "no-store" }),
        fetch("/api/admin/metrics", { cache: "no-store" }),
      ]);
      if (!cRes.ok || !mRes.ok) throw new Error("Forbidden or error");
      const cData = await cRes.json();
      const mData = await mRes.json();
      setClinics(cData.clinics || []);
      setMetrics(mData.metrics);
    } catch {
      setError(t.admin.accessRequired);
    } finally {
      setLoading(false);
    }
  }, [t.admin.accessRequired]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/clinics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const d = await res.json();
    if (!res.ok) {
      toast.error(translateApiError(d.error, t));
      return;
    }
    toast.success(t.admin.clinicProvisioned);
    setCreateOpen(false);
    void load();
  };

  const handleToggleClinicStatus = async (c: AdminClinic) => {
    const nextStatus = c.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    const res = await fetch(`/api/admin/clinics/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      toast.success(t.admin.statusUpdated);
      void load();
    } else {
      const d = await res.json().catch(() => null);
      toast.error(translateApiError(d?.error, t));
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-[1440px] space-y-5">
        <PageHeader
          icon={ShieldCheck}
          title={t.nav.admin}
          subtitle={t.admin.subtitle}
          actions={
            <Button size="pill" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              {t.admin.newClinic}
            </Button>
          }
        />

        {error && <ErrorState title={error} />}

        {loading ? (
          <Skeleton className="h-72 w-full" />
        ) : (
          <>
            {metrics && (
              <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
                <StatCard
                  icon={Building2}
                  tone="primary"
                  label={t.admin.totalClinics}
                  value={formatNumber(metrics.totalClinics, locale)}
                />
                <StatCard
                  icon={CheckCircle2}
                  tone="success"
                  label={t.admin.activeClinics}
                  value={formatNumber(metrics.activeClinics, locale)}
                  valueClassName="text-success"
                />
                <StatCard
                  icon={Users}
                  tone="oak"
                  label={t.admin.staffSeats}
                  value={formatNumber(metrics.totalStaff, locale)}
                />
                <StatCard
                  icon={UserCheck}
                  tone="primary"
                  label={t.admin.aggregatePatients}
                  value={formatNumber(metrics.totalPatients, locale)}
                />
                <StatCard
                  icon={Calendar}
                  tone="oak"
                  label={t.admin.aggregateAppointments}
                  value={formatNumber(metrics.totalAppointments, locale)}
                  className="col-span-2 sm:col-span-1"
                />
              </div>
            )}

            {/* Mobile Clinic Cards (< md) */}
            <div className="md:hidden space-y-3">
              {clinics.map((c) => {
                const planKey = (c.subscription?.plan || "STARTER") as keyof typeof t.admin.plans;
                return (
                  <Card key={c.id} className="p-4 sm:p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <SectionIconBadge icon={Building2} tone="primary" />
                        <div className="min-w-0">
                          <p className="font-semibold text-sm truncate text-text-primary">{c.name}</p>
                          <p className="text-[11px] text-text-muted truncate">
                            {c.slug} · {c.city || "—"}
                          </p>
                        </div>
                      </div>
                      <StatusBadge
                        status={c.status}
                        label={t.statusLabels[c.status as keyof typeof t.statusLabels] || c.status}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-text-secondary rounded-panel bg-canvas/70 border border-border-subtle px-3 py-2">
                      <Badge tone="olive">{t.admin.plans[planKey] || planKey}</Badge>
                      <span className="tabular-nums font-medium">
                        {c._count.memberships}/{c._count.chairs} · {c._count.patients}/{c._count.appointments}
                      </span>
                    </div>
                    <Button
                      size="pill-sm"
                      variant="secondary"
                      className="w-full"
                      onClick={() => void handleToggleClinicStatus(c)}
                    >
                      {c.status === "ACTIVE" ? t.admin.suspend : t.admin.activate}
                    </Button>
                  </Card>
                );
              })}
            </div>

            {/* Desktop Table (>= md) */}
            <Card className="max-md:hidden md:block overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead className="border-b border-border bg-canvas/70 text-[11px] font-medium uppercase tracking-wider text-text-muted">
                    <tr>
                      <th className="px-5 py-3.5">{t.admin.colClinic}</th>
                      <th className="px-5 py-3.5">{t.admin.colPlan}</th>
                      <th className="px-5 py-3.5">{t.admin.colStaffChairs}</th>
                      <th className="px-5 py-3.5">{t.admin.colPatientsAppts}</th>
                      <th className="px-5 py-3.5">{t.admin.colStatus}</th>
                      <th className="px-5 py-3.5 text-right">{t.admin.colActions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {clinics.map((c) => {
                      const planKey = (c.subscription?.plan || "STARTER") as keyof typeof t.admin.plans;
                      return (
                        <tr key={c.id} className="hover:bg-canvas/55 transition-colors">
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <SectionIconBadge icon={Building2} tone="primary" />
                              <div>
                                <p className="font-semibold text-text-primary">{c.name}</p>
                                <p className="text-[11px] text-text-muted">
                                  {c.slug} · {c.city || "—"}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-3.5">
                            <Badge tone="olive">{t.admin.plans[planKey] || planKey}</Badge>
                          </td>
                          <td className="px-5 py-3.5 tabular-nums text-text-secondary">
                            {c._count.memberships} / {c._count.chairs}
                          </td>
                          <td className="px-5 py-3.5 tabular-nums text-text-secondary">
                            {c._count.patients} / {c._count.appointments}
                          </td>
                          <td className="px-5 py-3.5">
                            <StatusBadge
                              status={c.status}
                              label={
                                t.statusLabels[c.status as keyof typeof t.statusLabels] || c.status
                              }
                            />
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <Button
                              size="pill-sm"
                              variant="secondary"
                              onClick={() => void handleToggleClinicStatus(c)}
                            >
                              {c.status === "ACTIVE" ? t.admin.suspend : t.admin.activate}
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title={t.admin.provisionTitle}>
        <form onSubmit={handleCreate} className="space-y-3">
          <Input
            required
            placeholder={t.admin.clinicName}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              required
              placeholder={t.admin.slugPlaceholder}
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
            />
            <Input
              placeholder={t.admin.city}
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
          </div>
          <Select value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value })}>
            <option value="STARTER">{t.admin.plans.STARTER}</option>
            <option value="PROFESSIONAL">{t.admin.plans.PROFESSIONAL}</option>
            <option value="ENTERPRISE">{t.admin.plans.ENTERPRISE}</option>
          </Select>
          <Input
            required
            placeholder={t.admin.ownerName}
            value={form.ownerName}
            onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
          />
          <Input
            type="email"
            required
            placeholder={t.admin.ownerEmail}
            value={form.ownerEmail}
            onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })}
          />
          <Input
            type="password"
            required
            minLength={8}
            placeholder={t.admin.ownerPassword}
            value={form.ownerPassword}
            onChange={(e) => setForm({ ...form, ownerPassword: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
