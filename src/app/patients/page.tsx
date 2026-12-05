"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Archive,
  ChevronLeft,
  ChevronRight,
  Download,
  Plus,
  RotateCcw,
  Search,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { translateApiError } from "@/lib/i18n/api-errors";
import { formatMoneyMinor } from "@/lib/money";
import { formatClinicDate, formatClinicDateTime, formatPatientCount } from "@/lib/i18n/format";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { StatusBadge, Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/section-header";
import { Avatar, EmptyState, ErrorState, Skeleton } from "@/components/ui/states";

interface PatientRow {
  id: string;
  patientNumber: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string | null;
  phone: string;
  email: string | null;
  city: string | null;
  status: string;
  assignedDentist: { id: string; fullName: string } | null;
  lastVisitAt: string | null;
  nextAppointmentAt: string | null;
  outstandingBalanceMinor: number | null;
}

export default function PatientsPage() {
  const { user, can } = useAuth();
  const { locale, t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [status, setStatus] = useState("ACTIVE");
  const [dentistFilter, setDentistFilter] = useState("");
  const [page, setPage] = useState(1);

  // Create Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState<"bs" | "en">("bs");
  const [emergencyContactName, setEmergencyContactName] = useState("");
  const [emergencyContactPhone, setEmergencyContactPhone] = useState("");
  const [assignedDentistId, setAssignedDentistId] = useState("");
  const [administrativeNotes, setAdministrativeNotes] = useState("");
  const [duplicates, setDuplicates] = useState<Array<{ id: string; firstName: string; lastName: string; phone: string }>>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (searchParams.get("new") === "1") {
      setCreateOpen(true);
    }
  }, [searchParams]);

  useEffect(() => {
    const trimmed = q.trim();
    if (trimmed === debouncedQ) return;
    const timer = setTimeout(() => setDebouncedQ(trimmed), 150);
    return () => clearTimeout(timer);
  }, [q, debouncedQ]);

  const { data: clinicSettings } = useQuery<{ dentists?: Array<{ id: string; fullName: string }> }>({
    queryKey: ["clinic-settings", user?.clinicId ?? null],
    enabled: Boolean(user?.clinicId),
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const res = await fetch("/api/settings/clinic");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const dentists = useMemo(() => clinicSettings?.dentists ?? [], [clinicSettings]);

  useEffect(() => {
    if (dentists[0]) setAssignedDentistId((prev) => prev || dentists[0].id);
  }, [dentists]);

  const {
    data: patientsData,
    isLoading: patientsLoading,
    isError: patientsError,
    refetch: refetchPatients,
  } = useQuery<{
    patients?: PatientRow[];
    pagination?: { total?: number; totalPages?: number };
  }>({
    queryKey: ["patients", user?.clinicId ?? null, page, status, debouncedQ, dentistFilter],
    enabled: Boolean(user?.clinicId),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: "15",
        status,
      });
      if (debouncedQ) qs.set("q", debouncedQ);
      if (dentistFilter) qs.set("dentistId", dentistFilter);
      const res = await fetch(`/api/patients?${qs.toString()}`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const patients = patientsData?.patients ?? [];
  const totalPages = patientsData?.pagination?.totalPages ?? 1;
  const totalCount = patientsData?.pagination?.total ?? 0;
  const loading = Boolean(user?.clinicId) && patientsLoading && !patientsData;
  const error = patientsError ? t.common.errorLoad : null;

  // Duplicate check
  useEffect(() => {
    if (!createOpen || firstName.trim().length < 2 || lastName.trim().length < 2) {
      setDuplicates([]);
      return;
    }
    const timer = setTimeout(async () => {
      const res = await fetch("/api/patients/check-duplicate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ firstName, lastName, phone, dateOfBirth: dateOfBirth || undefined }),
      }).catch(() => null);
      if (res?.ok) {
        const d = await res.json();
        setDuplicates(d.duplicates || []);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [createOpen, firstName, lastName, phone, dateOfBirth]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/patients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          lastName,
          dateOfBirth: dateOfBirth || null,
          phone,
          email: email || null,
          address: address || null,
          city: city || null,
          preferredLanguage,
          emergencyContactName: emergencyContactName || null,
          emergencyContactPhone: emergencyContactPhone || null,
          assignedDentistId: assignedDentistId || null,
          administrativeNotes: administrativeNotes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(translateApiError(data.error, t));
        return;
      }
      toast.success(t.patients.newPatient);
      setCreateOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["patients", user?.clinicId] });
      await queryClient.invalidateQueries({ queryKey: ["patients-compact", user?.clinicId] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard", user?.clinicId] });
      router.push(`/patients/${data.patient.id}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleArchive = async (patientId: string) => {
    const res = await fetch(`/api/patients/${patientId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "ARCHIVED" }),
    });
    if (res.ok) {
      toast.success(t.patients.archivedSuccess);
      await queryClient.invalidateQueries({ queryKey: ["patients", user?.clinicId] });
      await queryClient.invalidateQueries({ queryKey: ["patients-compact", user?.clinicId] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard", user?.clinicId] });
    } else {
      const errData = (await res.json().catch(() => null)) as { error?: string } | null;
      toast.error(translateApiError(errData?.error, t));
    }
  };

  const currency = user?.clinicCurrency || "BAM";
  const clinicTz = user?.clinicTimezone || "Europe/Sarajevo";

  return (
    <AppShell>
      <div className="mx-auto max-w-[1440px] space-y-5">
        <PageHeader
          icon={Users}
          title={t.patients.title}
          subtitle={t.patients.subtitle}
          badge={
            <Badge tone="olive" className="tabular-nums">
              {formatPatientCount(totalCount, locale)}
            </Badge>
          }
          actions={
            <>
              {can("patients:export") && (
                <Button
                  variant="secondary"
                  size="pill-sm"
                  onClick={() => window.location.assign(`/api/patients/export?locale=${locale}`)}
                >
                  <Download className="h-4 w-4" />
                  {t.patients.exportCsv}
                </Button>
              )}
              {can("patients:write") && (
                <Button variant="primary" size="pill" onClick={() => setCreateOpen(true)}>
                  <Plus className="h-4 w-4" />
                  {t.patients.newPatient}
                </Button>
              )}
            </>
          }
        />

        {/* Filter Bar */}
        <Card className="p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="relative flex-1 min-w-0 sm:min-w-[240px] max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
              <Input
                value={q}
                onChange={(e) => {
                  setPage(1);
                  setQ(e.target.value);
                }}
                placeholder={t.patients.searchPlaceholder}
                aria-label={t.patients.searchPlaceholder}
                className="pl-10 rounded-full bg-canvas/60 h-10"
              />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
              <Select
                value={status}
                onChange={(e) => {
                  setPage(1);
                  setStatus(e.target.value);
                }}
                aria-label={t.patients.status}
                className="w-full sm:w-40 h-10 sm:text-xs"
              >
                <option value="ACTIVE">{t.patients.active}</option>
                <option value="INACTIVE">{t.patients.inactive}</option>
                <option value="ARCHIVED">{t.patients.archived}</option>
                <option value="ALL">{t.common.all}</option>
              </Select>

              <Select
                value={dentistFilter}
                onChange={(e) => {
                  setPage(1);
                  setDentistFilter(e.target.value);
                }}
                aria-label={t.patients.assignedDentist}
                className="w-full sm:w-48 h-10 sm:text-xs"
              >
                <option value="">{t.calendar.allDentists}</option>
                {dentists.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.fullName}
                  </option>
                ))}
              </Select>

              {(q || dentistFilter || status !== "ACTIVE") && (
                <Button
                  size="pill-sm"
                  variant="oak"
                  onClick={() => {
                    setQ("");
                    setDentistFilter("");
                    setStatus("ACTIVE");
                    setPage(1);
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t.patients.resetFilters}
                </Button>
              )}
            </div>
          </div>
        </Card>

        {error && <ErrorState title={error} onRetry={() => void refetchPatients()} retryLabel={t.common.retry} />}

        {/* Table */}
        {loading ? (
          <Skeleton className="h-96 w-full" />
        ) : patients.length === 0 ? (
          <EmptyState
            icon={Users}
            title={q || dentistFilter || status !== "ACTIVE" ? t.patients.emptyFilteredPatients : t.common.noData}
            action={
              q || dentistFilter || status !== "ACTIVE" ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setQ("");
                    setDentistFilter("");
                    setStatus("ACTIVE");
                    setPage(1);
                  }}
                >
                  {t.patients.resetFilters}
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="space-y-3">
            {/* Mobile Cards (< md) */}
            <div className="md:hidden space-y-3">
              {patients.map((p) => (
                <Card key={p.id} className="p-4 sm:p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2.5">
                    <Link href={`/patients/${p.id}`} prefetch={false} className="flex items-center gap-3 min-w-0">
                      <Avatar name={`${p.firstName} ${p.lastName}`} size="md" />
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-text-primary truncate">
                          {p.firstName} {p.lastName}
                        </p>
                        <p className="text-[11px] text-text-muted tabular-nums">
                          {p.patientNumber}
                          {p.dateOfBirth ? ` · ${formatClinicDate(p.dateOfBirth, locale, clinicTz)}` : ""}
                        </p>
                      </div>
                    </Link>
                    <StatusBadge
                      status={p.status}
                      label={t.statusLabels[p.status as keyof typeof t.statusLabels] || p.status}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs rounded-panel bg-canvas/70 border border-border-subtle p-3">
                    <div className="min-w-0">
                      <span className="block text-[10px] text-text-muted">{t.patients.phone}</span>
                      <span className="font-medium tabular-nums truncate block">{p.phone}</span>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[10px] text-text-muted">{t.patients.assignedDentist}</span>
                      <span className="font-medium truncate block">{p.assignedDentist?.fullName || "—"}</span>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[10px] text-text-muted">{t.patients.nextAppointment}</span>
                      <span className="tabular-nums truncate block">
                        {formatClinicDateTime(p.nextAppointmentAt, locale, clinicTz)}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[10px] text-text-muted">{t.patients.balance}</span>
                      <span className="font-semibold tabular-nums truncate block text-warning">
                        {p.outstandingBalanceMinor === null
                          ? "—"
                          : formatMoneyMinor(p.outstandingBalanceMinor, currency, locale)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link href={`/patients/${p.id}`} prefetch={false} className="flex-1">
                      <Button size="pill-sm" variant="secondary" className="w-full">
                        {t.dashboard.openAction}
                      </Button>
                    </Link>
                    {can("patients:archive") && p.status !== "ARCHIVED" && (
                      <Button
                        size="icon-pill"
                        variant="ghost"
                        aria-label={t.patients.archiveAction}
                        title={t.patients.archiveAction}
                        onClick={() => void handleArchive(p.id)}
                      >
                        <Archive className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </Card>
              ))}
            </div>

            {/* Desktop Table (>= md) */}
            <Card className="overflow-hidden">
              <div className="max-md:hidden md:block overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                <thead className="border-b border-border bg-canvas/70 text-[11px] font-medium uppercase tracking-wider text-text-muted">
                  <tr>
                    <th className="px-5 py-3.5">{t.patients.fullName}</th>
                    <th className="px-5 py-3.5">{t.patients.patientNumber}</th>
                    <th className="px-5 py-3.5">{t.patients.phone}</th>
                    <th className="px-5 py-3.5">{t.patients.assignedDentist}</th>
                    <th className="px-5 py-3.5">{t.patients.lastVisit}</th>
                    <th className="px-5 py-3.5">{t.patients.nextAppointment}</th>
                    <th className="px-5 py-3.5">{t.patients.balance}</th>
                    <th className="px-5 py-3.5">{t.patients.status}</th>
                    <th className="px-5 py-3.5 text-right">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {patients.map((p) => (
                    <tr key={p.id} className="hover:bg-canvas/55 transition-colors">
                      <td className="px-5 py-3.5">
                        <Link href={`/patients/${p.id}`} prefetch={false} className="flex items-center gap-3 group">
                          <Avatar name={`${p.firstName} ${p.lastName}`} size="sm" />
                          <div>
                            <p className="font-semibold text-text-primary group-hover:text-primary">
                              {p.firstName} {p.lastName}
                            </p>
                            {p.dateOfBirth && (
                              <p className="text-[11px] text-text-muted tabular-nums">
                                {formatClinicDate(p.dateOfBirth, locale, clinicTz)}
                              </p>
                            )}
                          </div>
                        </Link>
                      </td>
                      <td className="px-5 py-3.5 font-medium tabular-nums text-text-secondary">
                        {p.patientNumber}
                      </td>
                      <td className="px-5 py-3.5 tabular-nums text-text-secondary">{p.phone}</td>
                      <td className="px-5 py-3.5 text-text-secondary">
                        {p.assignedDentist?.fullName || "—"}
                      </td>
                      <td className="px-5 py-3.5 tabular-nums text-text-muted">
                        {formatClinicDate(p.lastVisitAt, locale, clinicTz)}
                      </td>
                      <td className="px-5 py-3.5 tabular-nums text-text-secondary">
                        {formatClinicDateTime(p.nextAppointmentAt, locale, clinicTz)}
                      </td>
                      <td className="px-5 py-3.5 tabular-nums font-medium">
                        {p.outstandingBalanceMinor === null ? (
                          "—"
                        ) : p.outstandingBalanceMinor > 0 ? (
                          <span className="text-warning">
                            {formatMoneyMinor(p.outstandingBalanceMinor, currency, locale)}
                          </span>
                        ) : (
                          <span className="text-text-muted">
                            {formatMoneyMinor(0, currency, locale)}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge
                          status={p.status}
                          label={
                            t.statusLabels[p.status as keyof typeof t.statusLabels] || p.status
                          }
                        />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Link href={`/patients/${p.id}`} prefetch={false}>
                            <Button size="pill-sm" variant="secondary">
                              {t.dashboard.openAction}
                            </Button>
                          </Link>
                          {can("patients:archive") && p.status !== "ARCHIVED" && (
                            <Button
                              size="icon-pill"
                              variant="ghost"
                              aria-label={t.patients.archiveAction}
                              title={t.patients.archiveAction}
                              onClick={() => void handleArchive(p.id)}
                            >
                              <Archive className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between border-t border-border px-5 py-3.5 text-xs text-text-muted">
              <span className="tabular-nums font-medium">
                {t.patients.pageLabel} {page} / {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="icon-pill"
                  variant="secondary"
                  aria-label={t.calendar.previousPeriod}
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  size="icon-pill"
                  variant="secondary"
                  aria-label={t.calendar.nextPeriod}
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </Card>
          </div>
        )}
      </div>

      {/* Create Patient Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t.patients.newPatient}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleCreate} className="space-y-3.5">
          {duplicates.length > 0 && (
            <div className="rounded-control border border-warning/30 bg-warning-subtle p-3 text-xs text-warning space-y-1">
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-4 w-4" />
                <span>{t.patients.duplicateFound}</span>
              </div>
              {duplicates.map((d) => (
                <Link
                  key={d.id}
                  href={`/patients/${d.id}`}
                  className="block underline text-text-primary"
                >
                  {d.firstName} {d.lastName} ({d.phone})
                </Link>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.patients.firstName} *
              </label>
              <Input required value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.patients.lastName} *
              </label>
              <Input required value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.patients.dob}
              </label>
              <Input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.patients.phone} *
              </label>
              <Input required value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.patients.email}
              </label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.patients.city}
              </label>
              <Input value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">
              {t.patients.address}
            </label>
            <Input value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.patients.assignedDentist}
              </label>
              <Select
                value={assignedDentistId}
                onChange={(e) => setAssignedDentistId(e.target.value)}
              >
                <option value="">—</option>
                {dentists.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.fullName}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.patients.preferredLanguage}
              </label>
              <Select
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value as "bs" | "en")}
              >
                <option value="bs">{t.patients.localeOptionBs}</option>
                <option value="en">{t.patients.localeOptionEn}</option>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.patients.emergencyContact}
              </label>
              <Input
                value={emergencyContactName}
                onChange={(e) => setEmergencyContactName(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.patients.phone}
              </label>
              <Input
                value={emergencyContactPhone}
                onChange={(e) => setEmergencyContactPhone(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">
              {t.patients.adminNotes}
            </label>
            <Textarea
              value={administrativeNotes}
              onChange={(e) => setAdministrativeNotes(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? t.common.loading : t.common.save}
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
