"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import listPlugin from "@fullcalendar/list";
import interactionPlugin from "@fullcalendar/interaction";
import {
  addDays,
  endOfMonth,
  endOfWeek,
  format,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import {
  Ban,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Search,
  Stethoscope,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { AppointmentStatusBadge } from "@/components/ui/badge";
import { Drawer, Modal } from "@/components/ui/modal";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { cn } from "@/lib/utils";

type CalendarViewMode = "chairs" | "doctors" | "week" | "month" | "agenda";

interface CalendarAppointment {
  id: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  status: string;
  internalNote: string | null;
  cancellationReason: string | null;
  patientId: string;
  dentistId: string;
  chairId: string;
  serviceId: string | null;
  patient: {
    id: string;
    patientNumber: string;
    firstName: string;
    lastName: string;
    phone: string;
  };
  dentist: { id: string; fullName: string };
  chair: { id: string; name: string; color: string };
  service: {
    id: string;
    code: string;
    nameBs: string;
    nameEn: string;
    color: string;
    defaultDurationMinutes: number;
  } | null;
  encounter?: { id: string; status: string } | null;
}

interface BlockedTimeItem {
  id: string;
  title: string;
  reason: string | null;
  dentistId: string | null;
  chairId: string | null;
  startTime: string;
  endTime: string;
}

interface ChairItem {
  id: string;
  name: string;
  color: string;
  isActive: boolean;
}

interface DentistItem {
  id: string;
  fullName: string;
  color: string;
}

interface ServiceItem {
  id: string;
  code: string;
  nameBs: string;
  nameEn: string;
  defaultDurationMinutes: number;
  color: string;
  isActive: boolean;
}

interface PatientLite {
  id: string;
  patientNumber: string;
  firstName: string;
  lastName: string;
  phone: string;
}

const DAY_START_HOUR = 8;
const DAY_END_HOUR = 19;
const SLOT_HEIGHT = 22; // px per 15-min slot

export default function CalendarPage() {
  const { can } = useAuth();
  const { locale, t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [view, setView] = useState<CalendarViewMode>("chairs");
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [appointments, setAppointments] = useState<CalendarAppointment[]>([]);
  const [blockedTimes, setBlockedTimes] = useState<BlockedTimeItem[]>([]);
  const [chairs, setChairs] = useState<ChairItem[]>([]);
  const [dentists, setDentists] = useState<DentistItem[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [patients, setPatients] = useState<PatientLite[]>([]);

  const [filterDentistId, setFilterDentistId] = useState("");
  const [filterChairId, setFilterChairId] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterServiceId, setFilterServiceId] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Selected appointment drawer
  const [selectedAppt, setSelectedAppt] = useState<CalendarAppointment | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [editStartLocal, setEditStartLocal] = useState("");
  const [editDuration, setEditDuration] = useState(30);
  const [editChairId, setEditChairId] = useState("");
  const [editDentistId, setEditDentistId] = useState("");
  const [editNote, setEditNote] = useState("");
  const [savingDrawer, setSavingDrawer] = useState(false);

  // New appointment modal
  const [createOpen, setCreateOpen] = useState(false);
  const [quickNewPatientMode, setQuickNewPatientMode] = useState(false);
  const [newPatientId, setNewPatientId] = useState("");
  const [inlineFirstName, setInlineFirstName] = useState("");
  const [inlineLastName, setInlineLastName] = useState("");
  const [inlinePhone, setInlinePhone] = useState("");
  const [newDentistId, setNewDentistId] = useState("");
  const [newChairId, setNewChairId] = useState("");
  const [newServiceId, setNewServiceId] = useState("");
  const [newDateStr, setNewDateStr] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [newTimeStr, setNewTimeStr] = useState("09:00");
  const [newDuration, setNewDuration] = useState(30);
  const [newNote, setNewNote] = useState("");
  const [allowOverride, setAllowOverride] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  const [createConflictMsg, setCreateConflictMsg] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Block time modal
  const [blockOpen, setBlockOpen] = useState(false);
  const [blockTitle, setBlockTitle] = useState("");
  const [blockDateStr, setBlockDateStr] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [blockStartStr, setBlockStartStr] = useState("13:00");
  const [blockEndStr, setBlockEndStr] = useState("14:00");
  const [blockDentistId, setBlockDentistId] = useState("");
  const [blockChairId, setBlockChairId] = useState("");

  useEffect(() => {
    if (searchParams.get("new") === "1") {
      setCreateOpen(true);
    }
  }, [searchParams]);

  // Load clinic metadata (chairs, dentists, services, patients)
  useEffect(() => {
    Promise.all([
      fetch("/api/settings/clinic").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/patients?pageSize=100").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([clinicData, patientsData]) => {
        if (clinicData) {
          const activeChairs = (clinicData.chairs || []).filter((c: ChairItem) => c.isActive);
          setChairs(activeChairs);
          setDentists(clinicData.dentists || []);
          const activeServices = (clinicData.services || []).filter((s: ServiceItem) => s.isActive);
          setServices(activeServices);
          if (activeChairs[0]) setNewChairId((prev) => prev || activeChairs[0].id);
          if (clinicData.dentists?.[0]) setNewDentistId((prev) => prev || clinicData.dentists[0].id);
          if (activeServices[0]) {
            setNewServiceId((prev) => prev || activeServices[0].id);
            setNewDuration(activeServices[0].defaultDurationMinutes);
          }
        }
        if (patientsData?.patients) {
          setPatients(patientsData.patients);
          if (patientsData.patients[0]) setNewPatientId((prev) => prev || patientsData.patients[0].id);
        }
      })
      .catch(() => undefined);
  }, []);

  const range = useMemo(() => {
    if (view === "month") {
      return {
        start: startOfWeek(startOfMonth(anchorDate), { weekStartsOn: 1 }),
        end: endOfWeek(endOfMonth(anchorDate), { weekStartsOn: 1 }),
      };
    }
    if (view === "week" || view === "agenda") {
      return {
        start: startOfWeek(anchorDate, { weekStartsOn: 1 }),
        end: addDays(endOfWeek(anchorDate, { weekStartsOn: 1 }), 1),
      };
    }
    const dayStart = startOfDay(anchorDate);
    return {
      start: dayStart,
      end: addDays(dayStart, 1),
    };
  }, [anchorDate, view]);

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        start: range.start.toISOString(),
        end: range.end.toISOString(),
      });
      if (filterDentistId) qs.set("dentistId", filterDentistId);
      if (filterChairId) qs.set("chairId", filterChairId);
      if (filterStatus) qs.set("status", filterStatus);
      if (filterServiceId) qs.set("serviceId", filterServiceId);
      if (searchTerm.trim()) qs.set("q", searchTerm.trim());

      const res = await fetch(`/api/appointments?${qs.toString()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed");
      const data = await res.json();
      setAppointments(data.appointments || []);
      setBlockedTimes(data.blockedTimes || []);
    } catch {
      setError(t.common.errorLoad);
    } finally {
      setLoading(false);
    }
  }, [range, filterDentistId, filterChairId, filterStatus, filterServiceId, searchTerm, t.common.errorLoad]);

  useEffect(() => {
    void loadAppointments();
  }, [loadAppointments]);

  const openDrawer = (appt: CalendarAppointment) => {
    setSelectedAppt(appt);
    setCancelReason(appt.cancellationReason || "");
    setEditStartLocal(format(new Date(appt.startTime), "yyyy-MM-dd'T'HH:mm"));
    setEditDuration(appt.durationMinutes);
    setEditChairId(appt.chairId);
    setEditDentistId(appt.dentistId);
    setEditNote(appt.internalNote || "");
  };

  const handleOpenCreateAtSlot = (opts: {
    date?: Date;
    chairId?: string;
    dentistId?: string;
    timeStr?: string;
  }) => {
    if (!can("appointments:write")) return;
    if (opts.date) setNewDateStr(format(opts.date, "yyyy-MM-dd"));
    if (opts.timeStr) setNewTimeStr(opts.timeStr);
    if (opts.chairId) setNewChairId(opts.chairId);
    if (opts.dentistId) setNewDentistId(opts.dentistId);
    setCreateConflictMsg(null);
    setAllowOverride(false);
    setOverrideReason("");
    setCreateOpen(true);
  };

  const handleCreateAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateConflictMsg(null);
    setCreating(true);
    try {
      const startDt = new Date(`${newDateStr}T${newTimeStr}:00`);
      const endDt = new Date(startDt.getTime() + newDuration * 60000);

      const payload: Record<string, unknown> = {
        dentistId: newDentistId,
        chairId: newChairId,
        serviceId: newServiceId || null,
        startTime: startDt.toISOString(),
        endTime: endDt.toISOString(),
        internalNote: newNote || null,
        allowOverride,
        overrideReason: allowOverride ? overrideReason : undefined,
      };

      if (quickNewPatientMode) {
        payload.inlinePatient = {
          firstName: inlineFirstName,
          lastName: inlineLastName,
          phone: inlinePhone,
        };
      } else {
        payload.patientId = newPatientId;
      }

      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 409) {
          setCreateConflictMsg(data.error || t.calendar.conflictWarning);
        } else {
          toast.error(data.error || t.common.errorLoad);
        }
        return;
      }

      toast.success(t.calendar.newAppointment);
      setCreateOpen(false);
      setNewNote("");
      setQuickNewPatientMode(false);
      setInlineFirstName("");
      setInlineLastName("");
      setInlinePhone("");
      void loadAppointments();
    } finally {
      setCreating(false);
    }
  };

  const handleDrawerUpdate = async (statusOverride?: string) => {
    if (!selectedAppt) return;
    setSavingDrawer(true);
    try {
      const nextStart = new Date(editStartLocal);
      const nextEnd = new Date(nextStart.getTime() + editDuration * 60000);
      const res = await fetch(`/api/appointments/${selectedAppt.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startTime: nextStart.toISOString(),
          endTime: nextEnd.toISOString(),
          chairId: editChairId,
          dentistId: editDentistId,
          internalNote: editNote || null,
          ...(statusOverride ? { status: statusOverride } : {}),
          ...(statusOverride === "CANCELLED" ? { cancellationReason: cancelReason || "Cancelled" } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || t.common.errorLoad);
        return;
      }
      toast.success(t.common.save);
      setSelectedAppt(null);
      void loadAppointments();
    } finally {
      setSavingDrawer(false);
    }
  };

  const handleStartClinicalVisit = async () => {
    if (!selectedAppt) return;
    const res = await fetch("/api/encounters", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        patientId: selectedAppt.patientId,
        appointmentId: selectedAppt.id,
        dentistId: selectedAppt.dentistId,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      router.push(`/patients/${selectedAppt.patientId}?tab=clinical&encounterId=${data.encounter.id}`);
    } else {
      router.push(`/patients/${selectedAppt.patientId}?tab=clinical`);
    }
  };

  const handleCreateBlockedTime = async (e: React.FormEvent) => {
    e.preventDefault();
    const startDt = new Date(`${blockDateStr}T${blockStartStr}:00`);
    const endDt = new Date(`${blockDateStr}T${blockEndStr}:00`);
    const res = await fetch("/api/blocked-time", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: blockTitle,
        startTime: startDt.toISOString(),
        endTime: endDt.toISOString(),
        dentistId: blockDentistId || null,
        chairId: blockChairId || null,
      }),
    });
    if (res.ok) {
      toast.success(t.calendar.blockTime);
      setBlockOpen(false);
      setBlockTitle("");
      void loadAppointments();
    } else {
      const d = await res.json();
      toast.error(d.error || t.common.errorLoad);
    }
  };

  const handleFullCalendarMove = async (eventId: string, start: Date | null, end: Date | null) => {
    if (!start || !end) return;
    const res = await fetch(`/api/appointments/${eventId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        startTime: start.toISOString(),
        endTime: end.toISOString(),
      }),
    });
    if (!res.ok) {
      const data = await res.json();
      toast.error(data.error || t.calendar.conflictWarning);
    } else {
      toast.success(t.calendar.rescheduleSave);
    }
    void loadAppointments();
  };

  const handleDragDropToResourceSlot = async (
    e: React.DragEvent,
    opts: { hour: number; minute: number; chairId?: string; dentistId?: string },
  ) => {
    e.preventDefault();
    const apptId = e.dataTransfer.getData("text/appointment-id");
    if (!apptId) return;
    const appt = appointments.find((a) => a.id === apptId);
    if (!appt) return;

    const nextStart = new Date(anchorDate);
    nextStart.setHours(opts.hour, opts.minute, 0, 0);
    const nextEnd = new Date(nextStart.getTime() + appt.durationMinutes * 60000);

    const res = await fetch(`/api/appointments/${appt.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        startTime: nextStart.toISOString(),
        endTime: nextEnd.toISOString(),
        ...(opts.chairId ? { chairId: opts.chairId } : {}),
        ...(opts.dentistId ? { dentistId: opts.dentistId } : {}),
      }),
    });
    if (!res.ok) {
      const d = await res.json();
      toast.error(d.error || t.calendar.conflictWarning);
    } else {
      toast.success(t.calendar.rescheduleSave);
    }
    void loadAppointments();
  };

  // Slots for custom Chair/Doctor Board
  const slots = useMemo(() => {
    const arr: Array<{ hour: number; minute: number; label: string }> = [];
    for (let h = DAY_START_HOUR; h < DAY_END_HOUR; h++) {
      for (const m of [0, 15, 30, 45]) {
        arr.push({
          hour: h,
          minute: m,
          label: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`,
        });
      }
    }
    return arr;
  }, []);

  const resourceColumns = useMemo(() => {
    if (view === "doctors") {
      const list = filterDentistId
        ? dentists.filter((d) => d.id === filterDentistId)
        : dentists;
      return list.map((d) => ({
        id: d.id,
        title: d.fullName,
        color: d.color,
        type: "doctor" as const,
      }));
    }
    const list = filterChairId ? chairs.filter((c) => c.id === filterChairId) : chairs;
    return list.map((c) => ({
      id: c.id,
      title: c.name,
      color: c.color,
      type: "chair" as const,
    }));
  }, [view, chairs, dentists, filterChairId, filterDentistId]);

  const fcEvents = useMemo(
    () =>
      appointments.map((a) => ({
        id: a.id,
        title: `${a.patient.firstName} ${a.patient.lastName} — ${
          locale === "bs" ? a.service?.nameBs || "Termin" : a.service?.nameEn || "Visit"
        }`,
        start: a.startTime,
        end: a.endTime,
        backgroundColor: a.service?.color || a.chair.color || "#1570EF",
        borderColor: "transparent",
      })),
    [appointments, locale],
  );

  return (
    <AppShell>
      <div className="mx-auto max-w-[1440px] space-y-4">
        {/* Header */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="font-display text-xl font-bold text-text-primary">{t.calendar.title}</h1>
            <p className="text-xs text-text-muted">
              {format(anchorDate, "EEEE, dd.MM.yyyy")} · {appointments.length} {t.nav.calendar.toLowerCase()}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* View Mode Switcher */}
            <div className="inline-flex rounded-full border border-border bg-surface p-1">
              {(["chairs", "doctors", "week", "month", "agenda"] as CalendarViewMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setView(mode)}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                    view === mode
                      ? "bg-ink text-ink-foreground"
                      : "text-text-secondary hover:text-text-primary",
                  )}
                >
                  {t.calendar.views[mode]}
                </button>
              ))}
            </div>

            {can("appointments:write") && (
              <>
                <Button size="pill" variant="secondary" onClick={() => setBlockOpen(true)}>
                  <Ban className="h-3.5 w-3.5" />
                  {t.calendar.blockTime}
                </Button>
                <Button
                  size="pill"
                  variant="primary"
                  onClick={() => handleOpenCreateAtSlot({ date: anchorDate })}
                >
                  <Plus className="h-4 w-4" />
                  {t.calendar.newAppointment}
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Navigation & Filter Bar */}
        <Card className="p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setAnchorDate(new Date())}
              >
                {t.calendar.today}
              </Button>
              <Button
                size="icon"
                variant="secondary"
                aria-label="Previous"
                onClick={() =>
                  setAnchorDate((d) => addDays(d, view === "week" ? -7 : view === "month" ? -30 : -1))
                }
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Input
                type="date"
                value={format(anchorDate, "yyyy-MM-dd")}
                onChange={(e) => {
                  if (e.target.value) setAnchorDate(new Date(`${e.target.value}T10:00:00`));
                }}
                className="h-8 w-36 text-xs"
              />
              <Button
                size="icon"
                variant="secondary"
                aria-label="Next"
                onClick={() =>
                  setAnchorDate((d) => addDays(d, view === "week" ? 7 : view === "month" ? 30 : 1))
                }
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
                <Input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={t.patients.searchPlaceholder}
                  className="h-8 w-44 pl-8 text-xs"
                />
              </div>

              <Select
                value={filterDentistId}
                onChange={(e) => setFilterDentistId(e.target.value)}
                className="h-8 w-40 text-xs"
              >
                <option value="">{t.calendar.allDentists}</option>
                {dentists.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.fullName}
                  </option>
                ))}
              </Select>

              <Select
                value={filterChairId}
                onChange={(e) => setFilterChairId(e.target.value)}
                className="h-8 w-36 text-xs"
              >
                <option value="">{t.calendar.allChairs}</option>
                {chairs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>

              <Select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="h-8 w-36 text-xs"
              >
                <option value="">{t.calendar.allStatuses}</option>
                {Object.entries(t.appointmentStatuses).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </Select>

              <Select
                value={filterServiceId}
                onChange={(e) => setFilterServiceId(e.target.value)}
                className="h-8 w-36 text-xs"
              >
                <option value="">{t.calendar.allServices}</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {locale === "bs" ? s.nameBs : s.nameEn}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </Card>

        {error && <ErrorState title={error} onRetry={loadAppointments} retryLabel={t.common.retry} />}

        {/* Calendar Body */}
        {loading ? (
          <Skeleton className="h-[520px] w-full" />
        ) : view === "chairs" || view === "doctors" ? (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <div className="min-w-[720px]">
                {/* Column Headers */}
                <div className="grid border-b border-border bg-surface-elevated" style={{ gridTemplateColumns: `72px repeat(${Math.max(1, resourceColumns.length)}, minmax(180px, 1fr))` }}>
                  <div className="p-3 text-[11px] font-semibold text-text-muted flex items-center justify-center border-r border-border">
                    <Clock className="h-3.5 w-3.5" />
                  </div>
                  {resourceColumns.map((col) => (
                    <div
                      key={col.id}
                      className="flex items-center gap-2 border-r border-border px-3 py-2.5 last:border-r-0"
                    >
                      <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: col.color }} />
                      <span className="truncate text-xs font-semibold text-text-primary">{col.title}</span>
                    </div>
                  ))}
                </div>

                {/* Time Grid */}
                <div
                  className="relative grid"
                  style={{
                    gridTemplateColumns: `72px repeat(${Math.max(1, resourceColumns.length)}, minmax(180px, 1fr))`,
                    height: `${slots.length * SLOT_HEIGHT}px`,
                  }}
                >
                  {/* Time Labels */}
                  <div className="border-r border-border bg-surface">
                    {slots.map((s) => (
                      <div
                        key={s.label}
                        style={{ height: `${SLOT_HEIGHT}px` }}
                        className={cn(
                          "px-2 text-right text-[10px] tabular-nums text-text-muted",
                          s.minute === 0 ? "border-t border-border font-medium" : "border-t border-border-subtle/50",
                        )}
                      >
                        {s.minute === 0 ? s.label : ""}
                      </div>
                    ))}
                  </div>

                  {/* Resource Columns */}
                  {resourceColumns.map((col) => {
                    const colAppts = appointments.filter((a) =>
                      col.type === "chair" ? a.chairId === col.id : a.dentistId === col.id,
                    );
                    const colBlocked = blockedTimes.filter(
                      (b) =>
                        (b.chairId === null && b.dentistId === null) ||
                        (col.type === "chair" && b.chairId === col.id) ||
                        (col.type === "doctor" && b.dentistId === col.id),
                    );

                    return (
                      <div key={col.id} className="relative border-r border-border last:border-r-0">
                        {/* Clickable & droppable 15-min slots */}
                        {slots.map((s) => (
                          <div
                            key={s.label}
                            style={{ height: `${SLOT_HEIGHT}px` }}
                            onClick={() =>
                              handleOpenCreateAtSlot({
                                date: anchorDate,
                                timeStr: s.label,
                                chairId: col.type === "chair" ? col.id : undefined,
                                dentistId: col.type === "doctor" ? col.id : undefined,
                              })
                            }
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) =>
                              void handleDragDropToResourceSlot(e, {
                                hour: s.hour,
                                minute: s.minute,
                                chairId: col.type === "chair" ? col.id : undefined,
                                dentistId: col.type === "doctor" ? col.id : undefined,
                              })
                            }
                            className={cn(
                              "cursor-pointer transition-colors hover:bg-primary-subtle/40",
                              s.minute === 0 ? "border-t border-border" : "border-t border-border-subtle/50",
                            )}
                          />
                        ))}

                        {/* Blocked Time Overlay */}
                        {colBlocked.map((b) => {
                          const st = new Date(b.startTime);
                          const en = new Date(b.endTime);
                          const startMin = (st.getHours() - DAY_START_HOUR) * 60 + st.getMinutes();
                          const dur = Math.max(15, (en.getTime() - st.getTime()) / 60000);
                          const top = (startMin / 15) * SLOT_HEIGHT;
                          const height = (dur / 15) * SLOT_HEIGHT;
                          if (top < 0) return null;
                          return (
                            <div
                              key={b.id}
                              style={{ top: `${top}px`, height: `${height}px` }}
                              className="pointer-events-none absolute left-1 right-1 rounded-control border border-dashed border-text-muted/40 bg-surface-elevated/90 px-2 py-1 text-[11px] text-text-muted"
                            >
                              {b.title}
                            </div>
                          );
                        })}

                        {/* Appointment Cards */}
                        {colAppts.map((a) => {
                          const st = new Date(a.startTime);
                          const startMin = (st.getHours() - DAY_START_HOUR) * 60 + st.getMinutes();
                          const top = (startMin / 15) * SLOT_HEIGHT;
                          const height = Math.max(26, (a.durationMinutes / 15) * SLOT_HEIGHT);
                          if (top < 0) return null;

                          const color = a.service?.color || col.color || "#1570EF";
                          const isCancelled = a.status === "CANCELLED" || a.status === "NO_SHOW";

                          return (
                            <button
                              key={a.id}
                              type="button"
                              draggable={can("appointments:write")}
                              onDragStart={(e) => {
                                e.dataTransfer.setData("text/appointment-id", a.id);
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                openDrawer(a);
                              }}
                              style={{
                                top: `${top + 1}px`,
                                height: `${height - 2}px`,
                                borderLeftColor: color,
                              }}
                              className={cn(
                                "absolute left-1 right-1 overflow-hidden rounded-control border border-border border-l-4 bg-surface px-2 py-1 text-left shadow-sm transition hover:shadow-md",
                                isCancelled && "opacity-50 line-through",
                              )}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="truncate text-[11px] font-semibold text-text-primary">
                                  {a.patient.firstName} {a.patient.lastName}
                                </span>
                                <span className="shrink-0 text-[10px] tabular-nums text-text-muted">
                                  {format(st, "HH:mm")}
                                </span>
                              </div>
                              {height >= 40 && (
                                <p className="truncate text-[10px] text-text-muted">
                                  {locale === "bs" ? a.service?.nameBs : a.service?.nameEn} · {a.dentist.fullName}
                                </p>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </Card>
        ) : (
          <Card className="p-4 dentora-fc">
            <FullCalendar
              plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
              initialView={
                view === "week"
                  ? "timeGridWeek"
                  : view === "month"
                    ? "dayGridMonth"
                    : "listWeek"
              }
              key={view + format(anchorDate, "yyyy-MM-dd")}
              initialDate={anchorDate}
              headerToolbar={false}
              slotMinTime="08:00:00"
              slotMaxTime="19:00:00"
              allDaySlot={false}
              editable={can("appointments:write")}
              selectable={can("appointments:write")}
              events={fcEvents}
              eventClick={(info) => {
                const found = appointments.find((a) => a.id === info.event.id);
                if (found) openDrawer(found);
              }}
              dateClick={(info) => {
                handleOpenCreateAtSlot({
                  date: info.date,
                  timeStr: format(info.date, "HH:mm") === "00:00" ? "09:00" : format(info.date, "HH:mm"),
                });
              }}
              eventDrop={(info) =>
                void handleFullCalendarMove(info.event.id, info.event.start, info.event.end)
              }
              eventResize={(info) =>
                void handleFullCalendarMove(info.event.id, info.event.start, info.event.end)
              }
              height={620}
            />
          </Card>
        )}
      </div>

      {/* Appointment Detail Drawer */}
      <Drawer
        open={Boolean(selectedAppt)}
        onClose={() => setSelectedAppt(null)}
        title={
          selectedAppt
            ? `${selectedAppt.patient.firstName} ${selectedAppt.patient.lastName}`
            : ""
        }
        subtitle={
          selectedAppt
            ? `${selectedAppt.patient.patientNumber} · ${selectedAppt.patient.phone}`
            : ""
        }
      >
        {selectedAppt && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <AppointmentStatusBadge
                status={selectedAppt.status}
                label={
                  t.appointmentStatuses[
                    selectedAppt.status as keyof typeof t.appointmentStatuses
                  ] || selectedAppt.status
                }
              />
              <div className="flex items-center gap-2">
                <Link href={`/patients/${selectedAppt.patientId}`}>
                  <Button size="sm" variant="secondary">
                    {t.calendar.openPatient}
                  </Button>
                </Link>
                {can("clinical_notes:write") && (
                  <Button size="sm" variant="primary" onClick={() => void handleStartClinicalVisit()}>
                    <Stethoscope className="h-3.5 w-3.5" />
                    {t.calendar.startVisit}
                  </Button>
                )}
              </div>
            </div>

            {/* Quick Status Transitions */}
            {can("appointments:write") && (
              <div className="rounded-panel border border-border bg-surface-elevated p-3 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                  {t.calendar.status}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(["CONFIRMED", "ARRIVED", "IN_PROGRESS", "COMPLETED", "NO_SHOW"] as const).map(
                    (st) => (
                      <Button
                        key={st}
                        size="sm"
                        variant={selectedAppt.status === st ? "ink" : "secondary"}
                        disabled={savingDrawer}
                        onClick={() => void handleDrawerUpdate(st)}
                      >
                        {t.appointmentStatuses[st]}
                      </Button>
                    ),
                  )}
                </div>
              </div>
            )}

            {/* Edit Fields */}
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-text-secondary">
                  {t.calendar.startTime}
                </label>
                <Input
                  type="datetime-local"
                  value={editStartLocal}
                  onChange={(e) => setEditStartLocal(e.target.value)}
                  disabled={!can("appointments:write")}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-text-secondary">
                    {t.calendar.duration}
                  </label>
                  <Input
                    type="number"
                    min={10}
                    max={480}
                    step={5}
                    value={editDuration}
                    onChange={(e) => setEditDuration(Number(e.target.value))}
                    disabled={!can("appointments:write")}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-text-secondary">
                    {t.calendar.chair}
                  </label>
                  <Select
                    value={editChairId}
                    onChange={(e) => setEditChairId(e.target.value)}
                    disabled={!can("appointments:write")}
                  >
                    {chairs.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-text-secondary">
                  {t.calendar.dentist}
                </label>
                <Select
                  value={editDentistId}
                  onChange={(e) => setEditDentistId(e.target.value)}
                  disabled={!can("appointments:write")}
                >
                  {dentists.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.fullName}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-text-secondary">
                  {t.calendar.note}
                </label>
                <Textarea
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  disabled={!can("appointments:write")}
                />
              </div>

              {can("appointments:write") && (
                <div className="flex flex-col gap-2 pt-2 border-t border-border">
                  <Button
                    variant="primary"
                    disabled={savingDrawer}
                    onClick={() => void handleDrawerUpdate()}
                  >
                    {t.calendar.rescheduleSave}
                  </Button>
                  <div className="flex gap-2">
                    <Input
                      placeholder={t.calendar.cancelReason}
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      className="text-xs"
                    />
                    <Button
                      variant="danger"
                      disabled={savingDrawer}
                      onClick={() => void handleDrawerUpdate("CANCELLED")}
                    >
                      {t.calendar.cancelAppointment}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* New Appointment Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t.calendar.newAppointment}
      >
        <form onSubmit={handleCreateAppointment} className="space-y-3.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-text-secondary">{t.calendar.patient}</label>
            {can("patients:write") && (
              <button
                type="button"
                onClick={() => setQuickNewPatientMode(!quickNewPatientMode)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                <UserPlus className="h-3.5 w-3.5" />
                {t.calendar.quickNewPatient}
              </button>
            )}
          </div>

          {!quickNewPatientMode ? (
            <Select
              required
              value={newPatientId}
              onChange={(e) => setNewPatientId(e.target.value)}
            >
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.firstName} {p.lastName} ({p.patientNumber})
                </option>
              ))}
            </Select>
          ) : (
            <div className="grid gap-2.5 rounded-panel border border-border bg-surface-elevated p-3">
              <div className="grid grid-cols-2 gap-2">
                <Input
                  required
                  placeholder={t.patients.firstName}
                  value={inlineFirstName}
                  onChange={(e) => setInlineFirstName(e.target.value)}
                />
                <Input
                  required
                  placeholder={t.patients.lastName}
                  value={inlineLastName}
                  onChange={(e) => setInlineLastName(e.target.value)}
                />
              </div>
              <Input
                required
                placeholder={t.patients.phone}
                value={inlinePhone}
                onChange={(e) => setInlinePhone(e.target.value)}
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.calendar.dentist}
              </label>
              <Select
                required
                value={newDentistId}
                onChange={(e) => setNewDentistId(e.target.value)}
              >
                {dentists.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.fullName}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.calendar.chair}
              </label>
              <Select
                required
                value={newChairId}
                onChange={(e) => setNewChairId(e.target.value)}
              >
                {chairs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">
              {t.calendar.service}
            </label>
            <Select
              value={newServiceId}
              onChange={(e) => {
                setNewServiceId(e.target.value);
                const svc = services.find((s) => s.id === e.target.value);
                if (svc) setNewDuration(svc.defaultDurationMinutes);
              }}
            >
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {locale === "bs" ? s.nameBs : s.nameEn} ({s.defaultDurationMinutes} min)
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.calendar.date}
              </label>
              <Input
                type="date"
                required
                value={newDateStr}
                onChange={(e) => setNewDateStr(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.calendar.startTime}
              </label>
              <Input
                type="time"
                required
                value={newTimeStr}
                onChange={(e) => setNewTimeStr(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.calendar.duration}
              </label>
              <Input
                type="number"
                min={10}
                max={480}
                step={5}
                required
                value={newDuration}
                onChange={(e) => setNewDuration(Number(e.target.value))}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">
              {t.calendar.note}
            </label>
            <Textarea
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="..."
            />
          </div>

          {createConflictMsg && (
            <div className="space-y-2 rounded-control border border-danger/30 bg-danger-subtle p-3 text-xs text-danger">
              <p className="font-semibold">{createConflictMsg}</p>
              {can("appointments:override") && (
                <div className="space-y-2 pt-1">
                  <label className="flex items-center gap-2 text-text-primary">
                    <input
                      type="checkbox"
                      checked={allowOverride}
                      onChange={(e) => setAllowOverride(e.target.checked)}
                    />
                    <span>{t.calendar.overrideConflict}</span>
                  </label>
                  {allowOverride && (
                    <Input
                      required
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                      placeholder={t.calendar.overrideReason}
                    />
                  )}
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" disabled={creating}>
              <CalendarIcon className="h-4 w-4" />
              {creating ? t.common.loading : t.common.save}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Block Time Modal */}
      <Modal
        open={blockOpen}
        onClose={() => setBlockOpen(false)}
        title={t.calendar.blockTime}
      >
        <form onSubmit={handleCreateBlockedTime} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">Title</label>
            <Input
              required
              value={blockTitle}
              onChange={(e) => setBlockTitle(e.target.value)}
              placeholder="Pauza / Kolegij"
            />
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <Input
              type="date"
              required
              value={blockDateStr}
              onChange={(e) => setBlockDateStr(e.target.value)}
            />
            <Input
              type="time"
              required
              value={blockStartStr}
              onChange={(e) => setBlockStartStr(e.target.value)}
            />
            <Input
              type="time"
              required
              value={blockEndStr}
              onChange={(e) => setBlockEndStr(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Select value={blockDentistId} onChange={(e) => setBlockDentistId(e.target.value)}>
              <option value="">{t.calendar.allDentists}</option>
              {dentists.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.fullName}
                </option>
              ))}
            </Select>
            <Select value={blockChairId} onChange={(e) => setBlockChairId(e.target.value)}>
              <option value="">{t.calendar.allChairs}</option>
              {chairs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setBlockOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
