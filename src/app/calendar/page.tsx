"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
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
  formatAppointmentCount,
  formatClinicTime,
  formatClinicWeekdayDate,
  getClinicDateKey,
} from "@/lib/i18n/format";
import { toZonedTime } from "date-fns-tz";
import {
  Ban,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Stethoscope,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { translateApiError } from "@/lib/i18n/api-errors";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { AppointmentStatusBadge, Badge } from "@/components/ui/badge";
import { Drawer, Modal } from "@/components/ui/modal";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { cn } from "@/lib/utils";

const FullCalendarView = dynamic(() => import("@/components/calendar/FullCalendarView"), {
  ssr: false,
  loading: () => <Skeleton className="h-[620px] w-full" />,
});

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
const SLOT_HEIGHT = 26; // px per 15-min slot (104px / hr for high legibility)

export default function CalendarPage() {
  const { user, can } = useAuth();
  const { locale, t } = useI18n();
  const clinicTz = user?.clinicTimezone || "Europe/Sarajevo";
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const [view, setView] = useState<CalendarViewMode>("chairs");
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());

  const [filterDentistId, setFilterDentistId] = useState("");
  const [filterChairId, setFilterChairId] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterServiceId, setFilterServiceId] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);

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

  interface ClinicSettingsPayload {
    chairs?: ChairItem[];
    dentists?: DentistItem[];
    services?: ServiceItem[];
  }

  const { data: clinicSettings } = useQuery<ClinicSettingsPayload>({
    queryKey: ["clinic-settings", user?.clinicId ?? null],
    enabled: Boolean(user?.clinicId),
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const res = await fetch("/api/settings/clinic");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const chairs = useMemo(
    () => (clinicSettings?.chairs ?? []).filter((c) => c.isActive),
    [clinicSettings],
  );
  const dentists = useMemo(() => clinicSettings?.dentists ?? [], [clinicSettings]);
  const services = useMemo(
    () => (clinicSettings?.services ?? []).filter((s) => s.isActive),
    [clinicSettings],
  );

  useEffect(() => {
    if (chairs[0]) setNewChairId((prev) => prev || chairs[0].id);
    if (dentists[0]) setNewDentistId((prev) => prev || dentists[0].id);
    if (services[0]) {
      setNewServiceId((prev) => {
        if (!prev) {
          setNewDuration(services[0].defaultDurationMinutes);
          return services[0].id;
        }
        return prev;
      });
    }
  }, [chairs, dentists, services]);

  const { data: patients = [] } = useQuery<PatientLite[]>({
    queryKey: ["patients-compact", user?.clinicId ?? null],
    enabled: Boolean(user?.clinicId) && createOpen,
    staleTime: 60_000,
    queryFn: async () => {
      const res = await fetch("/api/patients?compact=1&pageSize=100");
      if (!res.ok) throw new Error("Failed");
      const d = (await res.json()) as { patients?: PatientLite[] };
      return d.patients ?? [];
    },
  });

  useEffect(() => {
    if (patients[0]) setNewPatientId((prev) => prev || patients[0].id);
  }, [patients]);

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

  const {
    data: calendarData,
    isLoading: apptsLoading,
    isError: apptsError,
    refetch: refetchAppointments,
  } = useQuery<{ appointments?: CalendarAppointment[]; blockedTimes?: BlockedTimeItem[] }>({
    queryKey: [
      "appointments",
      user?.clinicId ?? null,
      range.start.toISOString(),
      range.end.toISOString(),
      filterDentistId,
      filterChairId,
      filterStatus,
      filterServiceId,
      searchTerm.trim(),
    ],
    enabled: Boolean(user?.clinicId),
    staleTime: 20_000,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const qs = new URLSearchParams({
        start: range.start.toISOString(),
        end: range.end.toISOString(),
      });
      if (filterDentistId) qs.set("dentistId", filterDentistId);
      if (filterChairId) qs.set("chairId", filterChairId);
      if (filterStatus) qs.set("status", filterStatus);
      if (filterServiceId) qs.set("serviceId", filterServiceId);
      if (searchTerm.trim()) qs.set("q", searchTerm.trim());

      const res = await fetch(`/api/appointments?${qs.toString()}`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const appointments = useMemo(() => calendarData?.appointments ?? [], [calendarData]);
  const blockedTimes = useMemo(() => calendarData?.blockedTimes ?? [], [calendarData]);
  const loading = Boolean(user?.clinicId) && apptsLoading && !calendarData;
  const error = apptsError ? t.common.errorLoad : null;

  const invalidateCalendarQueries = useCallback(
    (includePatients = false) => {
      void queryClient.invalidateQueries({ queryKey: ["appointments", user?.clinicId] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard", user?.clinicId] });
      if (includePatients) {
        void queryClient.invalidateQueries({ queryKey: ["patients", user?.clinicId] });
        void queryClient.invalidateQueries({ queryKey: ["patients-compact", user?.clinicId] });
      }
    },
    [queryClient, user?.clinicId],
  );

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
          setCreateConflictMsg(translateApiError(data.error, t, t.calendar.conflictWarning));
        } else {
          toast.error(translateApiError(data.error, t));
        }
        return;
      }

      toast.success(t.calendar.newAppointment);
      const createdInlinePatient = quickNewPatientMode;
      setCreateOpen(false);
      setNewNote("");
      setQuickNewPatientMode(false);
      setInlineFirstName("");
      setInlineLastName("");
      setInlinePhone("");
      invalidateCalendarQueries(createdInlinePatient);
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
          ...(statusOverride === "CANCELLED"
            ? { cancellationReason: cancelReason || t.calendar.cancelDefaultReason }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(translateApiError(data.error, t));
        return;
      }
      toast.success(t.common.save);
      setSelectedAppt(null);
      invalidateCalendarQueries();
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
      invalidateCalendarQueries();
    } else {
      const d = await res.json();
      toast.error(translateApiError(d.error, t));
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
      toast.error(translateApiError(data.error, t, t.calendar.conflictWarning));
    } else {
      toast.success(t.calendar.rescheduleSave);
    }
    invalidateCalendarQueries();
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
      toast.error(translateApiError(d.error, t, t.calendar.conflictWarning));
    } else {
      toast.success(t.calendar.rescheduleSave);
    }
    invalidateCalendarQueries();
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
          (locale === "bs" ? a.service?.nameBs : a.service?.nameEn) || t.calendar.defaultAppointmentTitle
        } (${t.appointmentStatuses[a.status as keyof typeof t.appointmentStatuses] || a.status})`,
        start: a.startTime,
        end: a.endTime,
        backgroundColor: a.chair.color || "#65744D",
        borderColor: "transparent",
      })),
    [appointments, locale, t],
  );

  const activeFilterCount = [
    filterDentistId,
    filterChairId,
    filterStatus,
    filterServiceId,
    searchTerm.trim(),
  ].filter(Boolean).length;
  const hasActiveFilters = activeFilterCount > 0;

  const resetFilters = () => {
    setFilterDentistId("");
    setFilterChairId("");
    setFilterStatus("");
    setFilterServiceId("");
    setSearchTerm("");
  };

  const now = new Date();
  const isAnchorToday = getClinicDateKey(anchorDate, clinicTz) === getClinicDateKey(now, clinicTz);
  const zonedNow = toZonedTime(now, clinicTz);
  const nowMinutesFromStart =
    (zonedNow.getHours() - DAY_START_HOUR) * 60 + zonedNow.getMinutes();
  const showNowLine =
    isAnchorToday &&
    nowMinutesFromStart >= 0 &&
    nowMinutesFromStart <= (DAY_END_HOUR - DAY_START_HOUR) * 60;
  const nowLineTop = (nowMinutesFromStart / 15) * SLOT_HEIGHT;

  return (
    <AppShell>
      <div className="mx-auto max-w-[1440px] space-y-4">
        {/* Header */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-text-primary">
              {t.calendar.title}
            </h1>
            <p className="text-xs text-text-muted">
              {formatClinicWeekdayDate(anchorDate, locale, clinicTz)} ·{" "}
              {formatAppointmentCount(appointments.length, locale)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* View Mode Switcher */}
            <div className="max-w-full overflow-x-auto">
              <div className="inline-flex rounded-control border border-border bg-surface p-1">
                {(["chairs", "doctors", "week", "month", "agenda"] as CalendarViewMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setView(mode)}
                    className={cn(
                      "min-h-[40px] sm:min-h-0 rounded-control px-3 py-1 text-xs whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                      view === mode
                        ? "bg-olive-soft font-semibold text-text-primary"
                        : "font-medium text-text-secondary hover:bg-surface-elevated hover:text-text-primary",
                    )}
                  >
                    {t.calendar.views[mode]}
                  </button>
                ))}
              </div>
            </div>

            {can("appointments:write") && (
              <>
                <Button size="md" variant="secondary" onClick={() => setBlockOpen(true)}>
                  <Ban className="h-3.5 w-3.5" />
                  {t.calendar.blockTime}
                </Button>
                <Button
                  size="md"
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

        {/* Navigation & Grouped Filter Bar */}
        <Card className="p-3.5 space-y-3">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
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
                  aria-label={t.calendar.previousPeriod}
                  title={t.calendar.previousPeriod}
                  onClick={() =>
                    setAnchorDate((d) => addDays(d, view === "week" ? -7 : view === "month" ? -30 : -1))
                  }
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Input
                  type="date"
                  aria-label={t.calendar.date}
                  value={format(anchorDate, "yyyy-MM-dd")}
                  onChange={(e) => {
                    if (e.target.value) setAnchorDate(new Date(`${e.target.value}T10:00:00`));
                  }}
                  className="w-40 sm:h-9 sm:text-xs"
                />
                <Button
                  size="icon"
                  variant="secondary"
                  aria-label={t.calendar.nextPeriod}
                  title={t.calendar.nextPeriod}
                  onClick={() =>
                    setAnchorDate((d) => addDays(d, view === "week" ? 7 : view === "month" ? 30 : 1))
                  }
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>

              {/* Mobile / Tablet Grouped Filter Toggle (< xl) */}
              <div className="flex xl:hidden items-center gap-1.5">
                <Button
                  size="sm"
                  variant={hasActiveFilters || filtersOpen ? "subtle" : "secondary"}
                  aria-expanded={filtersOpen}
                  onClick={() => setFiltersOpen((prev) => !prev)}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>{t.calendar.filtersButton}</span>
                  {activeFilterCount > 0 && (
                    <Badge tone="primary" className="px-1.5 py-0 text-[10px] tabular-nums">
                      {activeFilterCount}
                    </Badge>
                  )}
                </Button>
                {hasActiveFilters && (
                  <Button
                    size="sm"
                    variant="oak"
                    onClick={resetFilters}
                    aria-label={t.calendar.resetFilters}
                    title={t.calendar.resetFilters}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>

            <div
              className={cn(
                "grid grid-cols-1 sm:grid-cols-2 gap-2 xl:flex xl:flex-wrap xl:items-center",
                !filtersOpen && "max-xl:hidden xl:flex",
              )}
            >
              <div className="relative sm:col-span-2 xl:col-span-1">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
                <Input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={t.patients.searchPlaceholder}
                  aria-label={t.patients.searchPlaceholder}
                  className="w-full xl:w-44 xl:h-8 pl-8 xl:text-xs"
                />
              </div>

              <Select
                value={filterDentistId}
                onChange={(e) => setFilterDentistId(e.target.value)}
                aria-label={t.calendar.dentist}
                className="w-full xl:w-40 xl:h-8 xl:text-xs"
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
                aria-label={t.calendar.chair}
                className="w-full xl:w-36 xl:h-8 xl:text-xs"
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
                aria-label={t.calendar.status}
                className="w-full xl:w-36 xl:h-8 xl:text-xs"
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
                aria-label={t.calendar.service}
                className="w-full xl:w-36 xl:h-8 xl:text-xs"
              >
                <option value="">{t.calendar.allServices}</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {locale === "bs" ? s.nameBs : s.nameEn}
                  </option>
                ))}
              </Select>

              {hasActiveFilters && (
                <Button size="sm" variant="oak" onClick={resetFilters} className="sm:col-span-2 xl:col-span-1">
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t.calendar.resetFilters}
                </Button>
              )}
            </div>
          </div>

          {/* Chair Color Legend */}
          {chairs.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-medium text-text-muted">{t.calendar.colorLegendChairs}</span>
                {chairs.map((c) => (
                  <span key={c.id} className="inline-flex items-center gap-1.5 text-text-secondary">
                    <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                    <span>{c.name}</span>
                  </span>
                ))}
              </div>
              {showNowLine && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-danger">
                  <span className="h-2 w-2 rounded-full bg-danger" />
                  {t.calendar.nowLabel} · {formatClinicTime(now, clinicTz)}
                </span>
              )}
            </div>
          )}
        </Card>

        {error && <ErrorState title={error} onRetry={() => void refetchAppointments()} retryLabel={t.common.retry} />}

        {/* Clear Filtered-Empty vs Unfiltered-Empty Notice */}
        {!loading && appointments.length === 0 && (
          <EmptyState
            icon={CalendarIcon}
            title={hasActiveFilters ? t.calendar.emptyFilteredTitle : t.calendar.emptyDayTitle}
            description={hasActiveFilters ? t.calendar.emptyFilteredHint : t.calendar.emptyDayHint}
            action={
              hasActiveFilters ? (
                <Button size="sm" variant="secondary" onClick={resetFilters}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t.calendar.resetFilters}
                </Button>
              ) : can("appointments:write") ? (
                <Button size="sm" variant="primary" onClick={() => handleOpenCreateAtSlot({ date: anchorDate })}>
                  <Plus className="h-3.5 w-3.5" />
                  {t.calendar.newAppointment}
                </Button>
              ) : undefined
            }
          />
        )}

        {/* Calendar Body */}
        {loading ? (
          <Skeleton className="h-[520px] w-full" />
        ) : view === "chairs" || view === "doctors" ? (
          <>
            {/* Mobile Usable Day List (< md) */}
            <div className="md:hidden space-y-2.5">
              {appointments.map((a) => {
                const statusLabel =
                  t.appointmentStatuses[a.status as keyof typeof t.appointmentStatuses] || a.status;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => openDrawer(a)}
                    style={{ borderLeftColor: a.chair.color || "#65744D" }}
                    className="w-full rounded-card border border-border border-l-4 bg-surface p-3.5 text-left shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-text-primary truncate">
                          {a.patient.firstName} {a.patient.lastName}
                        </p>
                        <p className="mt-0.5 text-xs text-text-secondary truncate">
                          {locale === "bs" ? a.service?.nameBs : a.service?.nameEn}
                        </p>
                      </div>
                      <AppointmentStatusBadge status={a.status} label={statusLabel} />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-text-muted tabular-nums">
                      <span>{formatClinicTime(a.startTime, clinicTz)} – {formatClinicTime(a.endTime, clinicTz)}</span>
                      <span>· {a.dentist.fullName}</span>
                      <span>· {a.chair.name}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Desktop & Tablet Chair/Doctor Time Grid */}
            <Card className="max-md:hidden md:block overflow-hidden">
              <div className="overflow-x-auto">
                <div className="min-w-[720px]">
                  {/* Column Headers */}
                  <div
                    className="grid border-b border-border bg-surface-elevated"
                    style={{ gridTemplateColumns: `76px repeat(${Math.max(1, resourceColumns.length)}, minmax(200px, 1fr))` }}
                  >
                    <div className="p-3 text-xs font-semibold text-text-secondary flex items-center justify-center border-r border-border">
                      <Clock className="h-3.5 w-3.5" />
                    </div>
                    {resourceColumns.map((col) => (
                      <div
                        key={col.id}
                        className="flex items-center gap-2 border-r border-border px-3.5 py-2.5 last:border-r-0"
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
                      gridTemplateColumns: `76px repeat(${Math.max(1, resourceColumns.length)}, minmax(200px, 1fr))`,
                      height: `${slots.length * SLOT_HEIGHT}px`,
                    }}
                  >
                    {/* Live Current Time Line */}
                    {showNowLine && (
                      <div
                        style={{ top: `${nowLineTop}px` }}
                        className="pointer-events-none absolute left-[76px] right-0 z-20 flex items-center"
                      >
                        <span className="-ml-1 h-2 w-2 rounded-full bg-danger" />
                        <div className="h-[1.5px] flex-1 bg-danger" />
                      </div>
                    )}

                    {/* Time Labels */}
                    <div className="border-r border-border bg-surface">
                      {slots.map((s) => (
                        <div
                          key={s.label}
                          style={{ height: `${SLOT_HEIGHT}px` }}
                          className={cn(
                            "px-2.5 flex items-start pt-0.5 justify-end text-[11px] tabular-nums",
                            s.minute === 0
                              ? "border-t border-border font-semibold text-text-secondary"
                              : "border-t border-border-subtle text-text-muted",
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
                                "cursor-pointer transition-colors hover:bg-olive-soft/45",
                                s.minute === 0 ? "border-t border-border" : "border-t border-border-subtle",
                              )}
                            />
                          ))}

                          {colBlocked.map((b) => {
                            const st = toZonedTime(new Date(b.startTime), clinicTz);
                            const en = toZonedTime(new Date(b.endTime), clinicTz);
                            const startMin = (st.getHours() - DAY_START_HOUR) * 60 + st.getMinutes();
                            const dur = Math.max(15, (en.getTime() - st.getTime()) / 60000);
                            const top = (startMin / 15) * SLOT_HEIGHT;
                            const height = (dur / 15) * SLOT_HEIGHT;
                            if (top < 0) return null;
                            return (
                              <div
                                key={b.id}
                                style={{ top: `${top}px`, height: `${height}px` }}
                                className="pointer-events-none absolute left-1 right-1 rounded-control border border-dashed border-oak bg-oak-subtle/75 px-2.5 py-1 text-[11px] font-medium text-text-secondary"
                              >
                                {b.title}
                              </div>
                            );
                          })}

                          {/* Appointment Cards — Colored Consistently by Chair, Status Shown Clearly with Text */}
                          {colAppts.map((a) => {
                            const st = toZonedTime(new Date(a.startTime), clinicTz);
                            const startMin = (st.getHours() - DAY_START_HOUR) * 60 + st.getMinutes();
                            const top = (startMin / 15) * SLOT_HEIGHT;
                            const height = Math.max(24, (a.durationMinutes / 15) * SLOT_HEIGHT);
                            if (top < 0) return null;

                            const chairColor = a.chair.color || "#65744D";
                            const isCancelled = a.status === "CANCELLED" || a.status === "NO_SHOW";
                            const statusLabel =
                              t.appointmentStatuses[a.status as keyof typeof t.appointmentStatuses] ||
                              a.status;
                            const serviceName =
                              locale === "bs" ? a.service?.nameBs : a.service?.nameEn;
                            const isShort = height < 44;

                            return (
                              <button
                                key={a.id}
                                type="button"
                                draggable={can("appointments:write")}
                                title={`${a.patient.firstName} ${a.patient.lastName} · ${formatClinicTime(a.startTime, clinicTz)} · ${serviceName || ""} · ${statusLabel}`}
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
                                  borderLeftColor: chairColor,
                                }}
                                className={cn(
                                  "absolute left-1.5 right-1.5 overflow-hidden rounded-control border border-border border-l-4 bg-surface px-2.5 py-1 text-left shadow-card transition hover:border-primary/40 hover:bg-surface-elevated/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                                  isCancelled && "opacity-60 line-through bg-surface-elevated",
                                )}
                              >
                                <div className="flex items-center justify-between gap-1.5 leading-tight">
                                  <span className="truncate text-xs font-semibold text-text-primary">
                                    {a.patient.firstName} {a.patient.lastName}
                                  </span>
                                  <span className="shrink-0 text-[11px] font-medium tabular-nums text-text-secondary">
                                    {formatClinicTime(a.startTime, clinicTz)}
                                  </span>
                                </div>
                                {!isShort && (
                                  <div className="mt-0.5 flex items-center justify-between gap-1.5">
                                    <p className="truncate text-[11px] text-text-muted">
                                      {serviceName} · {col.type === "chair" ? a.dentist.fullName : a.chair.name}
                                    </p>
                                    <Badge
                                      tone={
                                        a.status === "COMPLETED"
                                          ? "success"
                                          : a.status === "IN_PROGRESS"
                                            ? "olive"
                                            : a.status === "ARRIVED"
                                              ? "oak"
                                              : a.status === "CANCELLED"
                                                ? "danger"
                                                : "neutral"
                                      }
                                      className="px-1.5 py-0 text-[10px] shrink-0"
                                    >
                                      {statusLabel}
                                    </Badge>
                                  </div>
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
          </>
        ) : (
          <Card className="p-4 dentora-fc">
            <Suspense fallback={<Skeleton className="h-[620px] w-full" />}>
              <FullCalendarView
                view={view === "week" || view === "month" ? view : "agenda"}
                locale={locale}
                anchorDate={anchorDate}
                editable={can("appointments:write")}
                events={fcEvents}
                emptyDayTitle={t.calendar.emptyDayTitle}
                onEventClick={(eventId) => {
                  const found = appointments.find((a) => a.id === eventId);
                  if (found) openDrawer(found);
                }}
                onDateClick={(date, timeStr) => {
                  handleOpenCreateAtSlot({ date, timeStr });
                }}
                onEventMove={(eventId, start, end) =>
                  void handleFullCalendarMove(eventId, start, end)
                }
              />
            </Suspense>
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Input
                      placeholder={t.calendar.cancelReason}
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      className="sm:text-xs"
                    />
                    <Button
                      variant="danger"
                      disabled={savingDrawer}
                      onClick={() => void handleDrawerUpdate("CANCELLED")}
                      className="shrink-0"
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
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
              placeholder={t.calendar.notePlaceholder}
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
            <label className="mb-1 block text-xs font-medium text-text-secondary">
              {t.calendar.blockTitleLabel}
            </label>
            <Input
              required
              value={blockTitle}
              onChange={(e) => setBlockTitle(e.target.value)}
              placeholder={t.calendar.blockTitlePlaceholder}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.calendar.date}
              </label>
              <Input
                type="date"
                required
                value={blockDateStr}
                onChange={(e) => setBlockDateStr(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.calendar.startTime}
              </label>
              <Input
                type="time"
                required
                value={blockStartStr}
                onChange={(e) => setBlockStartStr(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.calendar.blockEndTime}
              </label>
              <Input
                type="time"
                required
                value={blockEndStr}
                onChange={(e) => setBlockEndStr(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
