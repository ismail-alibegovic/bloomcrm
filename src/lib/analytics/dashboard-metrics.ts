import { fromZonedTime, toZonedTime } from "date-fns-tz";

export type DeltaTone = "positive" | "negative" | "neutral";

export interface ClinicDateWindows {
  timeZone: string;
  weekdayKey: string;
  startOfToday: Date;
  endOfToday: Date;
  startOfWeek: Date;
  endOfWeek: Date;
  startOfMonth: Date;
  startOfPrevMonth: Date;
  prevMonthSamePoint: Date;
  thirtyDaysAgo: Date;
  sixtyDaysAgo: Date;
  sixMonthsAgo: Date;
}

const WEEKDAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

export function computeClinicDateWindows(
  now: Date,
  timeZone = "Europe/Sarajevo",
): ClinicDateWindows {
  const tz = timeZone || "Europe/Sarajevo";
  const zNow = toZonedTime(now, tz);

  const y = zNow.getFullYear();
  const m = zNow.getMonth();
  const d = zNow.getDate();
  const hh = zNow.getHours();
  const mm = zNow.getMinutes();
  const ss = zNow.getSeconds();
  const ms = zNow.getMilliseconds();

  const weekdayIdx = zNow.getDay();
  const weekdayKey = WEEKDAY_KEYS[weekdayIdx];
  const mondayOffset = (weekdayIdx + 6) % 7;

  const startOfToday = fromZonedTime(new Date(y, m, d, 0, 0, 0, 0), tz);
  const endOfToday = fromZonedTime(new Date(y, m, d, 23, 59, 59, 999), tz);

  const startOfWeek = fromZonedTime(new Date(y, m, d - mondayOffset, 0, 0, 0, 0), tz);
  const endOfWeek = fromZonedTime(new Date(y, m, d - mondayOffset + 7, 0, 0, 0, 0), tz);

  const startOfMonth = fromZonedTime(new Date(y, m, 1, 0, 0, 0, 0), tz);

  const prevMonthAnchor = new Date(y, m - 1, 1);
  const prevYear = prevMonthAnchor.getFullYear();
  const prevMonth = prevMonthAnchor.getMonth();
  const daysInPrevMonth = new Date(prevYear, prevMonth + 1, 0).getDate();
  const clampedDay = Math.min(d, daysInPrevMonth);

  const startOfPrevMonth = fromZonedTime(new Date(prevYear, prevMonth, 1, 0, 0, 0, 0), tz);
  const prevMonthSamePoint = fromZonedTime(
    new Date(prevYear, prevMonth, clampedDay, hh, mm, ss, ms),
    tz,
  );

  const thirtyDaysAgo = fromZonedTime(new Date(y, m, d - 30, 0, 0, 0, 0), tz);
  const sixtyDaysAgo = fromZonedTime(new Date(y, m, d - 60, 0, 0, 0, 0), tz);
  const sixMonthsAgo = fromZonedTime(new Date(y, m - 5, 1, 0, 0, 0, 0), tz);

  return {
    timeZone: tz,
    weekdayKey,
    startOfToday,
    endOfToday,
    startOfWeek,
    endOfWeek,
    startOfMonth,
    startOfPrevMonth,
    prevMonthSamePoint,
    thirtyDaysAgo,
    sixtyDaysAgo,
    sixMonthsAgo,
  };
}

export function getMetricDeltaTone(
  deltaPct: number | null | undefined,
  higherIsBetter: boolean,
): DeltaTone {
  if (deltaPct === null || deltaPct === undefined || !Number.isFinite(deltaPct) || deltaPct === 0) {
    return "neutral";
  }
  const isIncrease = deltaPct > 0;
  if (higherIsBetter) {
    return isIncrease ? "positive" : "negative";
  }
  return isIncrease ? "negative" : "positive";
}

export function computeRevenueComparison(
  currentMtdMinor: number,
  prevMtdMinor: number,
): {
  currentMtdMinor: number;
  prevMtdMinor: number;
  pct: number | null;
  tone: DeltaTone;
  hasBaseline: boolean;
} {
  if (prevMtdMinor <= 0) {
    return {
      currentMtdMinor,
      prevMtdMinor,
      pct: null,
      tone: "neutral",
      hasBaseline: false,
    };
  }
  const rawPct = ((currentMtdMinor - prevMtdMinor) / prevMtdMinor) * 100;
  const pct = Math.round(rawPct * 10) / 10;
  return {
    currentMtdMinor,
    prevMtdMinor,
    pct,
    tone: getMetricDeltaTone(pct, true),
    hasBaseline: true,
  };
}

export type NextPatientRelation = "in_progress" | "arrived" | "upcoming";

export function selectNextRelevantAppointment<
  T extends { status: string; startTime: Date | string; endTime: Date | string },
>(
  todayAppointments: T[],
  now: Date,
): { appointment: T; relation: NextPatientRelation } | null {
  const sorted = [...todayAppointments].sort(
    (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
  );

  const inProgress = sorted.find((a) => a.status === "IN_PROGRESS");
  if (inProgress) {
    return { appointment: inProgress, relation: "in_progress" };
  }

  const arrived = sorted.find((a) => a.status === "ARRIVED");
  if (arrived) {
    return { appointment: arrived, relation: "arrived" };
  }

  const nowMs = now.getTime();
  const upcoming = sorted.find(
    (a) =>
      (a.status === "CONFIRMED" || a.status === "SCHEDULED") &&
      new Date(a.endTime).getTime() > nowMs,
  );
  if (upcoming) {
    return { appointment: upcoming, relation: "upcoming" };
  }

  return null;
}

function parseTimeToMinutes(hhmm: unknown): number | null {
  if (typeof hhmm !== "string") return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 24 || min < 0 || min >= 60) return null;
  return h * 60 + min;
}

export function computeDailyShiftMinutes(workingHours: unknown, weekdayKey: string): number {
  if (!workingHours || typeof workingHours !== "object") {
    return weekdayKey === "sun" ? 0 : 480;
  }
  const day = (workingHours as Record<string, unknown>)[weekdayKey];
  if (!day || typeof day !== "object") {
    return weekdayKey === "sun" ? 0 : 480;
  }
  const rec = day as Record<string, unknown>;
  if (rec.closed === true) {
    return 0;
  }
  const start = parseTimeToMinutes(rec.start ?? rec.open);
  const end = parseTimeToMinutes(rec.end ?? rec.close);
  if (start !== null && end !== null && end > start) {
    return end - start;
  }
  return 480;
}

export function computeUtilizationMetrics(params: {
  bookedMinutesToday: number;
  activeChairsCount: number;
  activeDentistsCount: number;
  scheduledDentistsToday: number;
  dailyShiftMinutes: number;
}) {
  const shiftMin = Math.max(0, params.dailyShiftMinutes);
  const chairCapacityMinutes = Math.max(0, params.activeChairsCount) * shiftMin;
  const dentistCapacityMinutes = Math.max(0, params.activeDentistsCount) * shiftMin;

  const chairPct =
    chairCapacityMinutes > 0
      ? Math.min(100, Math.round((params.bookedMinutesToday / chairCapacityMinutes) * 100))
      : 0;

  const dentistPct =
    dentistCapacityMinutes > 0
      ? Math.min(100, Math.round((params.bookedMinutesToday / dentistCapacityMinutes) * 100))
      : 0;

  return {
    chair: {
      pct: chairPct,
      bookedMinutes: params.bookedMinutesToday,
      capacityMinutes: chairCapacityMinutes,
      activeCount: params.activeChairsCount,
    },
    dentist: {
      pct: dentistPct,
      bookedMinutes: params.bookedMinutesToday,
      capacityMinutes: dentistCapacityMinutes,
      scheduledToday: params.scheduledDentistsToday,
      totalCount: params.activeDentistsCount,
    },
  };
}
