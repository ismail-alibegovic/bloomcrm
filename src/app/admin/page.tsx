"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Building2, Plus, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { useI18n } from "@/lib/i18n/I18nProvider";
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
  const { t } = useI18n();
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
      setError("Platform administrator access required");
    } finally {
      setLoading(false);
    }
  }, []);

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
      toast.error(d.error || t.common.errorLoad);
      return;
    }
    toast.success("Clinic provisioned");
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
      toast.success(nextStatus);
      void load();
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-[1440px] space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              <h1 className="font-display text-xl font-bold text-text-primary">{t.nav.admin}</h1>
            </div>
            <p className="text-xs text-text-muted">
              Aggregate platform metrics and clinic provisioning (no patient PHI exposed).
            </p>
          </div>
          <Button size="pill" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            New Clinic
          </Button>
        </div>

        {error && <ErrorState title={error} />}

        {loading ? (
          <Skeleton className="h-72 w-full" />
        ) : (
          <>
            {metrics && (
              <div className="grid gap-4 sm:grid-cols-5">
                <Card className="p-4">
                  <p className="text-xs text-text-muted">Total Clinics</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums">{metrics.totalClinics}</p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-text-muted">Active Clinics</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums text-success">{metrics.activeClinics}</p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-text-muted">Staff Seats</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums">{metrics.totalStaff}</p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-text-muted">Aggregate Patients</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums">{metrics.totalPatients}</p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-text-muted">Aggregate Appointments</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums">{metrics.totalAppointments}</p>
                </Card>
              </div>
            )}

            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border bg-surface-elevated text-[11px] font-semibold uppercase text-text-muted">
                    <tr>
                      <th className="px-4 py-3">Clinic</th>
                      <th className="px-4 py-3">Plan</th>
                      <th className="px-4 py-3">Staff / Chairs</th>
                      <th className="px-4 py-3">Patients / Appts</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {clinics.map((c) => (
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
                          <Badge tone="primary">{c.subscription?.plan || "STARTER"}</Badge>
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {c._count.memberships} / {c._count.chairs}
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {c._count.patients} / {c._count.appointments}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={c.status} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => void handleToggleClinicStatus(c)}
                          >
                            {c.status === "ACTIVE" ? "Suspend" : "Activate"}
                          </Button>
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

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Provision Clinic">
        <form onSubmit={handleCreate} className="space-y-3">
          <Input
            required
            placeholder="Clinic Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              required
              placeholder="slug-name"
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
            />
            <Input
              placeholder="City"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
          </div>
          <Select value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value })}>
            <option value="STARTER">STARTER</option>
            <option value="PROFESSIONAL">PROFESSIONAL</option>
            <option value="ENTERPRISE">ENTERPRISE</option>
          </Select>
          <Input
            required
            placeholder="Owner Full Name"
            value={form.ownerName}
            onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
          />
          <Input
            type="email"
            required
            placeholder="Owner Email"
            value={form.ownerEmail}
            onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })}
          />
          <Input
            type="password"
            required
            minLength={8}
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
