import { formatInTimeZone } from "date-fns-tz";
import { prisma } from "@/lib/db/prisma";

export interface Interval {
  startTime: Date;
  endTime: Date;
}

export function intervalsOverlap(a: Interval, b: Interval): boolean {
  return a.startTime.getTime() < b.endTime.getTime() && a.endTime.getTime() > b.startTime.getTime();
}

export interface WorkingHoursDay {
  start: string;
  end: string;
}

export type WorkingHoursMap = Record<string, WorkingHoursDay | null>;

const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

export function parseTimeMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

export function isWithinWorkingHours(params: {
  startTime: Date;
  endTime: Date;
  timezone: string;
  workingHours: WorkingHoursMap | null | undefined;
  holidays?: string[];
}): { valid: boolean; reason?: string } {
  if (params.endTime <= params.startTime) {
    return { valid: false, reason: "END_BEFORE_START" };
  }

  const localDate = formatInTimeZone(params.startTime, params.timezone, "yyyy-MM-dd");
  const localEndDate = formatInTimeZone(params.endTime, params.timezone, "yyyy-MM-dd");
  if (localDate !== localEndDate) {
    return { valid: false, reason: "MULTI_DAY_APPOINTMENT" };
  }

  if (params.holidays?.includes(localDate)) {
    return { valid: false, reason: "CLINIC_HOLIDAY" };
  }

  if (!params.workingHours) {
    return { valid: true };
  }

  const isoDow = Number(formatInTimeZone(params.startTime, params.timezone, "i")); // 1..7 (Mon..Sun)
  const dayKey = DAY_KEYS[isoDow % 7];
  const schedule = params.workingHours[dayKey];
  if (!schedule) {
    return { valid: false, reason: "CLINIC_CLOSED" };
  }

  const startLocalHHMM = formatInTimeZone(params.startTime, params.timezone, "HH:mm");
  const endLocalHHMM = formatInTimeZone(params.endTime, params.timezone, "HH:mm");
  const startMin = parseTimeMinutes(startLocalHHMM);
  const endMin = parseTimeMinutes(endLocalHHMM);
  const openMin = parseTimeMinutes(schedule.start);
  const closeMin = parseTimeMinutes(schedule.end);

  if (startMin < openMin || endMin > closeMin) {
    return { valid: false, reason: "OUTSIDE_WORKING_HOURS" };
  }

  return { valid: true };
}

export interface SchedulingConflict {
  type: "DENTIST_OVERLAP" | "CHAIR_OVERLAP" | "BLOCKED_TIME" | "WORKING_HOURS";
  message: string;
  conflictingId?: string;
}

export async function validateAppointmentSlot(params: {
  clinicId: string;
  dentistId: string;
  chairId: string;
  startTime: Date;
  endTime: Date;
  excludeAppointmentId?: string;
  allowOverride?: boolean;
  overrideReason?: string;
}): Promise<{ ok: boolean; conflicts: SchedulingConflict[] }> {
  const conflicts: SchedulingConflict[] = [];

  const clinic = await prisma.clinic.findUnique({
    where: { id: params.clinicId },
    select: { timezone: true, workingHours: true, holidays: true },
  });

  if (clinic) {
    const holidays = Array.isArray(clinic.holidays)
      ? (clinic.holidays as string[])
      : [];
    const workingCheck = isWithinWorkingHours({
      startTime: params.startTime,
      endTime: params.endTime,
      timezone: clinic.timezone,
      workingHours: (clinic.workingHours as WorkingHoursMap) ?? null,
      holidays,
    });
    if (!workingCheck.valid) {
      conflicts.push({
        type: "WORKING_HOURS",
        message: workingCheck.reason || "OUTSIDE_WORKING_HOURS",
      });
    }
  }

  const activeStatuses = [
    "SCHEDULED",
    "CONFIRMED",
    "ARRIVED",
    "IN_PROGRESS",
  ] as const;

  const overlappingAppointments = await prisma.appointment.findMany({
    where: {
      clinicId: params.clinicId,
      id: params.excludeAppointmentId ? { not: params.excludeAppointmentId } : undefined,
      status: { in: [...activeStatuses] },
      startTime: { lt: params.endTime },
      endTime: { gt: params.startTime },
      OR: [{ dentistId: params.dentistId }, { chairId: params.chairId }],
    },
    select: {
      id: true,
      dentistId: true,
      chairId: true,
    },
  });

  for (const appt of overlappingAppointments) {
    if (appt.dentistId === params.dentistId) {
      conflicts.push({
        type: "DENTIST_OVERLAP",
        message: "Dentist already has an overlapping appointment",
        conflictingId: appt.id,
      });
    }
    if (appt.chairId === params.chairId) {
      conflicts.push({
        type: "CHAIR_OVERLAP",
        message: "Dental chair is already booked for this time",
        conflictingId: appt.id,
      });
    }
  }

  const blocked = await prisma.blockedTime.findMany({
    where: {
      clinicId: params.clinicId,
      startTime: { lt: params.endTime },
      endTime: { gt: params.startTime },
      OR: [
        { dentistId: null, chairId: null },
        { dentistId: params.dentistId },
        { chairId: params.chairId },
      ],
    },
    select: { id: true, title: true },
  });

  for (const b of blocked) {
    conflicts.push({
      type: "BLOCKED_TIME",
      message: `Blocked time: ${b.title}`,
      conflictingId: b.id,
    });
  }

  if (conflicts.length > 0 && params.allowOverride && params.overrideReason?.trim()) {
    return { ok: true, conflicts };
  }

  return { ok: conflicts.length === 0, conflicts };
}
