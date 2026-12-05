"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Building2, Layers, Plus, Settings, Stethoscope } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { translateApiError } from "@/lib/i18n/api-errors";
import { formatMoneyMinor, parseMajorToMinor } from "@/lib/money";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { PageHeader, SectionIconBadge } from "@/components/ui/section-header";
import { ErrorState, Skeleton } from "@/components/ui/states";

interface ClinicSettingsResponse {
  clinic: {
    id: string;
    name: string;
    address: string | null;
    city: string | null;
    phone: string | null;
    email: string | null;
    website: string | null;
    documentHeader: string | null;
    documentFooter: string | null;
    timezone: string;
    currency: string;
    defaultLocale: string;
  };
  chairs: Array<{ id: string; name: string; color: string; isActive: boolean }>;
  services: Array<{
    id: string;
    code: string;
    nameBs: string;
    nameEn: string;
    category: string;
    defaultDurationMinutes: number;
    defaultPriceMinor: number;
    color: string;
    isActive: boolean;
  }>;
}

export default function SettingsPage() {
  const { can } = useAuth();
  const { locale, t } = useI18n();
  const [data, setData] = useState<ClinicSettingsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [clinicForm, setClinicForm] = useState({
    name: "",
    address: "",
    city: "",
    phone: "",
    email: "",
    website: "",
    documentHeader: "",
    documentFooter: "",
    timezone: "Europe/Sarajevo",
    currency: "BAM",
    defaultLocale: "bs",
  });

  const [newChairName, setNewChairName] = useState("");
  const [newSvc, setNewSvc] = useState({
    code: "",
    nameBs: "",
    nameEn: "",
    category: "Dijagnostika",
    duration: "30",
    priceMajor: "50",
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/settings/clinic", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed");
      const d = (await res.json()) as ClinicSettingsResponse;
      setData(d);
      setClinicForm({
        name: d.clinic.name,
        address: d.clinic.address || "",
        city: d.clinic.city || "",
        phone: d.clinic.phone || "",
        email: d.clinic.email || "",
        website: d.clinic.website || "",
        documentHeader: d.clinic.documentHeader || "",
        documentFooter: d.clinic.documentFooter || "",
        timezone: d.clinic.timezone,
        currency: d.clinic.currency,
        defaultLocale: d.clinic.defaultLocale,
      });
    } catch {
      setError(t.common.errorLoad);
    } finally {
      setLoading(false);
    }
  }, [t.common.errorLoad]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSaveClinic = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/settings/clinic", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(clinicForm),
    });
    if (res.ok) {
      toast.success(t.settings.saveSettings);
      void load();
    } else {
      const d = await res.json().catch(() => null);
      toast.error(translateApiError(d?.error, t));
    }
  };

  const handleAddChair = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/settings/chairs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newChairName }),
    });
    if (res.ok) {
      setNewChairName("");
      toast.success(t.common.save);
      void load();
    } else {
      const d = await res.json().catch(() => null);
      toast.error(translateApiError(d?.error, t));
    }
  };

  const handleAddService = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/settings/services", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: newSvc.code,
        nameBs: newSvc.nameBs,
        nameEn: newSvc.nameEn || newSvc.nameBs,
        category: newSvc.category,
        defaultDurationMinutes: Number(newSvc.duration) || 30,
        defaultPriceMinor: parseMajorToMinor(newSvc.priceMajor),
      }),
    });
    if (res.ok) {
      setNewSvc({ code: "", nameBs: "", nameEn: "", category: "Dijagnostika", duration: "30", priceMajor: "50" });
      toast.success(t.common.save);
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
          icon={Settings}
          title={t.settings.title}
          badge={data?.clinic?.name ? <Badge tone="oak">{data.clinic.name}</Badge> : undefined}
        />
        {error && <ErrorState title={error} onRetry={load} retryLabel={t.common.retry} />}

        {loading || !data ? (
          <Skeleton className="h-96 w-full" />
        ) : (
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Clinic Profile */}
            <Card className="lg:col-span-6">
              <CardHeader>
                <CardTitle>{t.settings.clinicProfile}</CardTitle>
                <SectionIconBadge icon={Building2} tone="primary" />
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveClinic} className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-text-secondary">
                      {t.settings.clinicName}
                    </label>
                    <Input
                      required
                      disabled={!can("settings:manage")}
                      value={clinicForm.name}
                      onChange={(e) => setClinicForm({ ...clinicForm, name: e.target.value })}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-text-secondary">
                        {t.patients.address}
                      </label>
                      <Input
                        disabled={!can("settings:manage")}
                        value={clinicForm.address}
                        onChange={(e) => setClinicForm({ ...clinicForm, address: e.target.value })}
                        placeholder={t.patients.address}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-text-secondary">
                        {t.patients.city}
                      </label>
                      <Input
                        disabled={!can("settings:manage")}
                        value={clinicForm.city}
                        onChange={(e) => setClinicForm({ ...clinicForm, city: e.target.value })}
                        placeholder={t.patients.city}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-text-secondary">
                        {t.patients.phone}
                      </label>
                      <Input
                        disabled={!can("settings:manage")}
                        value={clinicForm.phone}
                        onChange={(e) => setClinicForm({ ...clinicForm, phone: e.target.value })}
                        placeholder={t.patients.phone}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-text-secondary">
                        {t.patients.email}
                      </label>
                      <Input
                        disabled={!can("settings:manage")}
                        value={clinicForm.email}
                        onChange={(e) => setClinicForm({ ...clinicForm, email: e.target.value })}
                        placeholder={t.patients.email}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-text-secondary">
                      {t.settings.website}
                    </label>
                    <Input
                      disabled={!can("settings:manage")}
                      value={clinicForm.website}
                      onChange={(e) => setClinicForm({ ...clinicForm, website: e.target.value })}
                      placeholder={t.settings.websitePlaceholder}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-text-secondary">
                      {t.settings.documentHeader}
                    </label>
                    <Input
                      disabled={!can("settings:manage")}
                      value={clinicForm.documentHeader}
                      onChange={(e) => setClinicForm({ ...clinicForm, documentHeader: e.target.value })}
                      placeholder={t.settings.documentHeader}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-text-secondary">
                      {t.settings.documentFooter}
                    </label>
                    <Input
                      disabled={!can("settings:manage")}
                      value={clinicForm.documentFooter}
                      onChange={(e) => setClinicForm({ ...clinicForm, documentFooter: e.target.value })}
                      placeholder={t.settings.documentFooter}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-text-secondary">
                        {t.settings.timezone}
                      </label>
                      <Input
                        disabled={!can("settings:manage")}
                        value={clinicForm.timezone}
                        onChange={(e) => setClinicForm({ ...clinicForm, timezone: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-text-secondary">
                        {t.settings.currency}
                      </label>
                      <Input
                        disabled={!can("settings:manage")}
                        value={clinicForm.currency}
                        onChange={(e) => setClinicForm({ ...clinicForm, currency: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-text-secondary">
                        {t.settings.defaultLocaleLabel}
                      </label>
                      <Select
                        disabled={!can("settings:manage")}
                        value={clinicForm.defaultLocale}
                        onChange={(e) =>
                          setClinicForm({ ...clinicForm, defaultLocale: e.target.value })
                        }
                      >
                        <option value="bs">{t.settings.localeBs}</option>
                        <option value="en">{t.settings.localeEn}</option>
                      </Select>
                    </div>
                  </div>
                  {can("settings:manage") && (
                    <div className="flex justify-end pt-1">
                      <Button type="submit" size="pill">
                        {t.settings.saveSettings}
                      </Button>
                    </div>
                  )}
                </form>
              </CardContent>
            </Card>

            {/* Dental Chairs */}
            <Card className="lg:col-span-6">
              <CardHeader>
                <CardTitle>{t.settings.chairsTab}</CardTitle>
                <SectionIconBadge icon={Layers} tone="oak" />
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="divide-y divide-border-subtle">
                  {data.chairs.map((c) => (
                    <div key={c.id} className="flex items-center justify-between py-2.5 text-[13px]">
                      <div className="flex items-center gap-2.5">
                        <span className="h-3 w-3 rounded-full" style={{ backgroundColor: c.color }} />
                        <span className="font-medium text-text-primary">{c.name}</span>
                      </div>
                      <Badge tone={c.isActive ? "success" : "neutral"}>
                        {c.isActive ? t.team.active : t.team.inactive}
                      </Badge>
                    </div>
                  ))}
                </div>
                {can("settings:manage") && (
                  <form onSubmit={handleAddChair} className="flex items-center gap-2 pt-3 border-t border-border">
                    <Input
                      required
                      value={newChairName}
                      onChange={(e) => setNewChairName(e.target.value)}
                      placeholder={t.settings.chairPlaceholder}
                    />
                    <Button type="submit" size="icon-pill" aria-label={t.settings.addChairAria} title={t.settings.addChairAria}>
                      <Plus className="h-4 w-4" />
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>

            {/* Service Catalog */}
            <Card className="lg:col-span-12">
              <CardHeader>
                <div>
                  <CardTitle>{t.settings.servicesTab}</CardTitle>
                  <p className="text-xs text-text-muted mt-0.5">{t.settings.demoPricingNotice}</p>
                </div>
                <SectionIconBadge icon={Stethoscope} tone="primary" />
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="overflow-x-auto rounded-panel border border-border-subtle">
                  <table className="w-full text-left text-[13px] min-w-[540px]">
                    <thead className="border-b border-border bg-canvas/70 text-[11px] font-medium uppercase tracking-wider text-text-muted">
                      <tr>
                        <th className="px-4 py-3">{t.settings.serviceCode}</th>
                        <th className="px-4 py-3">{t.settings.serviceNamePair}</th>
                        <th className="px-4 py-3">{t.settings.serviceCategory}</th>
                        <th className="px-4 py-3">{t.settings.serviceDuration}</th>
                        <th className="px-4 py-3">{t.settings.servicePrice}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle">
                      {data.services.map((s) => (
                        <tr key={s.id} className="hover:bg-canvas/55 transition-colors">
                          <td className="px-4 py-3 font-mono text-xs text-text-secondary">{s.code}</td>
                          <td className="px-4 py-3 font-medium text-text-primary">
                            {s.nameBs} <span className="text-text-muted">/ {s.nameEn}</span>
                          </td>
                          <td className="px-4 py-3 text-text-secondary">{s.category}</td>
                          <td className="px-4 py-3 tabular-nums text-text-secondary">{s.defaultDurationMinutes} min</td>
                          <td className="px-4 py-3 tabular-nums font-semibold text-text-primary">
                            {formatMoneyMinor(s.defaultPriceMinor, data.clinic.currency, locale)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {can("settings:manage") && (
                  <form onSubmit={handleAddService} className="grid gap-2 grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 border-t border-border pt-3">
                    <Input
                      required
                      placeholder={t.settings.serviceCode}
                      value={newSvc.code}
                      onChange={(e) => setNewSvc({ ...newSvc, code: e.target.value })}
                    />
                    <Input
                      required
                      placeholder={t.settings.serviceNameBs}
                      value={newSvc.nameBs}
                      onChange={(e) => setNewSvc({ ...newSvc, nameBs: e.target.value })}
                    />
                    <Input
                      placeholder={t.settings.serviceNameEn}
                      value={newSvc.nameEn}
                      onChange={(e) => setNewSvc({ ...newSvc, nameEn: e.target.value })}
                    />
                    <Input
                      type="number"
                      min="5"
                      aria-label={t.settings.serviceDuration}
                      value={newSvc.duration}
                      onChange={(e) => setNewSvc({ ...newSvc, duration: e.target.value })}
                    />
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      aria-label={t.settings.servicePrice}
                      value={newSvc.priceMajor}
                      onChange={(e) => setNewSvc({ ...newSvc, priceMajor: e.target.value })}
                    />
                    <Button type="submit" size="pill-sm">
                      <Plus className="h-4 w-4" />
                      {t.common.save}
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  );
}
