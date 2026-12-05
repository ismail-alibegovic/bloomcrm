"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Building2, Plus, ShieldCheck } from "lucide-react";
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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              <h1 className="font-display text-xl font-bold text-text-primary">{t.nav.admin}</h1>
            </div>
            <p className="text-xs text-text-muted">{t.admin.subtitle}</p>
          </div>
          <Button size="md" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            {t.admin.newClinic}
          </Button>
        </div>

        {error && <ErrorState title={error} />}

        {loading ? (
          <Skeleton className="h-72 w-full" />
        ) : (
          <>
            {metrics && (
              <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
                <Card className="p-4">
                  <p className="text-xs text-text-muted">{t.admin.totalClinics}</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums">
                    {formatNumber(metrics.totalClinics, locale)}
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-text-muted">{t.admin.activeClinics}</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums text-success">
                    {formatNumber(metrics.activeClinics, locale)}
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-text-muted">{t.admin.staffSeats}</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums">
                    {formatNumber(metrics.totalStaff, locale)}
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-text-muted">{t.admin.aggregatePatients}</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums">
                    {formatNumber(metrics.totalPatients, locale)}
                  </p>
                </Card>
                <Card className="p-4 col-span-2 sm:col-span-1">
                  <p className="text-xs text-text-muted">{t.admin.aggregateAppointments}</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums">
                    {formatNumber(metrics.totalAppointments, locale)}
                  </p>
                </Card>
              </div>
            )}

            {/* Mobile Clinic Cards (< md) */}
            <div className="md:hidden space-y-2.5">
              {clinics.map((c) => {
                const planKey = (c.subscription?.plan || "STARTER") as keyof typeof t.admin.plans;
                return (
                  <Card key={c.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Building2 className="h-4 w-4 text-primary shrink-0" />
                        <div className="min-w-0">
                          <p className="font-semibold text-sm truncate">{c.name}</p>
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
                    <div className="flex items-center justify-between gap-2 text-xs text-text-secondary">
                      <Badge tone="primary">{t.admin.plans[planKey] || planKey}</Badge>
                      <span className="tabular-nums">
                        {c._count.memberships}/{c._count.chairs} · {c._count.patients}/{c._count.appointments}
                      </span>
                    </div>
                    <Button
                      size="sm"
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
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border bg-surface-elevated text-[11px] font-semibold uppercase text-text-muted">
                    <tr>
                      <th className="px-4 py-3">{t.admin.colClinic}</th>
                      <th className="px-4 py-3">{t.admin.colPlan}</th>
                      <th className="px-4 py-3">{t.admin.colStaffChairs}</th>
                      <th className="px-4 py-3">{t.admin.colPatientsAppts}</th>
                      <th className="px-4 py-3">{t.admin.colStatus}</th>
                      <th className="px-4 py-3 text-right">{t.admin.colActions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {clinics.map((c) => {
                      const planKey = (c.subscription?.plan || "STARTER") as keyof typeof t.admin.plans;
                      return (
                        <tr key={c.id}>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <Building2 className="h-4 w-4 text-primary" />
                              <div>
                                <p className="font-semibold">{c.name}</p>
                                <p className="text-[11px] text-text-muted">
                                  {c.slug} · {c.city || "—"}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <Badge tone="primary">{t.admin.plans[planKey] || planKey}</Badge>
                          </td>
                          <td className="px-4 py-3 tabular-nums">
                            {c._count.memberships} / {c._count.chairs}
                          </td>
                          <td className="px-4 py-3 tabular-nums">
                            {c._count.patients} / {c._count.appointments}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge
                              status={c.status}
                              label={
                                t.statusLabels[c.status as keyof typeof t.statusLabels] || c.status
                              }
                            />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              size="sm"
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
