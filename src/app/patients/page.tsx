"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Archive,
  ChevronLeft,
  ChevronRight,
  Download,
  Plus,
  Search,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatMoneyMinor } from "@/lib/money";
import { formatClinicDate, formatClinicDateTime } from "@/lib/i18n/format";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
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

  const [patients, setPatients] = useState<PatientRow[]>([]);
  const [dentists, setDentists] = useState<Array<{ id: string; fullName: string }>>([]);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("ACTIVE");
  const [dentistFilter, setDentistFilter] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
    fetch("/api/settings/clinic")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.dentists) {
          setDentists(d.dentists);
          if (d.dentists[0]) setAssignedDentistId((prev) => prev || d.dentists[0].id);
        }
      })
      .catch(() => undefined);
  }, []);

  const loadPatients = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: "15",
        status,
      });
      if (q.trim()) qs.set("q", q.trim());
      if (dentistFilter) qs.set("dentistId", dentistFilter);
      const res = await fetch(`/api/patients?${qs.toString()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed");
      const data = await res.json();
      setPatients(data.patients || []);
      setTotalPages(data.pagination?.totalPages ?? 1);
      setTotalCount(data.pagination?.total ?? 0);
    } catch {
      setError(t.common.errorLoad);
    } finally {
      setLoading(false);
    }
  }, [page, status, q, dentistFilter, t.common.errorLoad]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadPatients();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadPatients]);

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
        toast.error(data.error || t.common.errorLoad);
        return;
      }
      toast.success(t.patients.newPatient);
      setCreateOpen(false);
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
      toast.success(t.patients.archived);
      void loadPatients();
    } else {
      toast.error(t.common.errorLoad);
    }
  };

  const currency = user?.clinicCurrency || "BAM";
  const clinicTz = user?.clinicTimezone || "Europe/Sarajevo";

  return (
    <AppShell>
      <div className="mx-auto max-w-[1440px] space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-xl font-bold text-text-primary">{t.patients.title}</h1>
            <p className="text-xs text-text-muted">
              {t.patients.subtitle} ({totalCount})
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {can("patients:export") && (
              <Button
                variant="secondary"
                size="md"
                onClick={() => window.location.assign("/api/patients/export")}
              >
                <Download className="h-4 w-4" />
                {t.patients.exportCsv}
              </Button>
            )}
            {can("patients:write") && (
              <Button variant="primary" size="md" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                {t.patients.newPatient}
              </Button>
            )}
          </div>
        </div>

        {/* Filter Bar */}
        <Card className="p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px] max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
              <Input
                value={q}
                onChange={(e) => {
                  setPage(1);
                  setQ(e.target.value);
                }}
                placeholder={t.patients.searchPlaceholder}
                className="pl-9"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={status}
                onChange={(e) => {
                  setPage(1);
                  setStatus(e.target.value);
                }}
                className="w-36 text-xs"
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
                className="w-44 text-xs"
              >
                <option value="">{t.calendar.allDentists}</option>
                {dentists.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.fullName}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </Card>

        {error && <ErrorState title={error} onRetry={loadPatients} retryLabel={t.common.retry} />}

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
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-surface-elevated text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                  <tr>
                    <th className="px-4 py-3">{t.patients.fullName}</th>
                    <th className="px-4 py-3">{t.patients.patientNumber}</th>
                    <th className="px-4 py-3">{t.patients.phone}</th>
                    <th className="px-4 py-3">{t.patients.assignedDentist}</th>
                    <th className="px-4 py-3">{t.patients.lastVisit}</th>
                    <th className="px-4 py-3">{t.patients.nextAppointment}</th>
                    <th className="px-4 py-3">{t.patients.balance}</th>
                    <th className="px-4 py-3">{t.patients.status}</th>
                    <th className="px-4 py-3 text-right">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {patients.map((p) => (
                    <tr key={p.id} className="hover:bg-surface-elevated/60 transition-colors">
                      <td className="px-4 py-3">
                        <Link href={`/patients/${p.id}`} className="flex items-center gap-2.5 group">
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
                      <td className="px-4 py-3 font-medium tabular-nums text-text-secondary">
                        {p.patientNumber}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-text-secondary">{p.phone}</td>
                      <td className="px-4 py-3 text-text-secondary">
                        {p.assignedDentist?.fullName || "—"}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-text-muted">
                        {formatClinicDate(p.lastVisitAt, locale, clinicTz)}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-text-secondary">
                        {formatClinicDateTime(p.nextAppointmentAt, locale, clinicTz)}
                      </td>
                      <td className="px-4 py-3 tabular-nums font-medium">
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
                      <td className="px-4 py-3">
                        <StatusBadge
                          status={p.status}
                          label={
                            t.statusLabels[p.status as keyof typeof t.statusLabels] || p.status
                          }
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link href={`/patients/${p.id}`}>
                            <Button size="sm" variant="secondary">
                              {t.dashboard.openAction}
                            </Button>
                          </Link>
                          {can("patients:archive") && p.status !== "ARCHIVED" && (
                            <Button
                              size="sm"
                              variant="ghost"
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
            <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-text-muted">
              <span className="tabular-nums">
                {t.patients.pageLabel} {page} / {totalPages}
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="secondary"
                  aria-label={t.calendar.previousPeriod}
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  size="sm"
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

          <div className="grid grid-cols-2 gap-3">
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

          <div className="grid grid-cols-2 gap-3">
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

          <div className="grid grid-cols-2 gap-3">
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

          <div className="grid grid-cols-2 gap-3">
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
                <option value="bs">Bosanski (bs)</option>
                <option value="en">English (en)</option>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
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
