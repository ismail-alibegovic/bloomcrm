import { describe, it, expect } from "vitest";
import {
  computeClinicDateWindows,
  computeDailyShiftMinutes,
  computeRevenueComparison,
  computeUtilizationMetrics,
  getMetricDeltaTone,
  selectNextRelevantAppointment,
} from "@/lib/analytics/dashboard-metrics";
import {
  formatAppointmentCount,
  formatClinicDate,
  formatClinicTime,
  formatClinicWeekdayDate,
} from "@/lib/i18n/format";

describe("dashboard metrics & clinic timezone windows", () => {
  it("clamps prior-month MTD baseline to end of February when date is March 31", () => {
    const march31 = new Date("2026-03-31T10:00:00Z"); // 12:00 CEST in Sarajevo
    const w = computeClinicDateWindows(march31, "Europe/Sarajevo");
    expect(w.weekdayKey).toBe("tue");
    expect(w.startOfPrevMonth.toISOString()).toBe("2026-01-31T23:00:00.000Z");
    // Clamped to Feb 28 (non-leap 2026) at 12:00 local CET (11:00Z)
    expect(w.prevMonthSamePoint.toISOString()).toBe("2026-02-28T11:00:00.000Z");
  });

  it("assigns negative tone to revenue drop and rising cancellations, never green", () => {
    const revDrop = computeRevenueComparison(58000, 1000000);
    expect(revDrop.hasBaseline).toBe(true);
    expect(revDrop.pct).toBe(-94.2);
    expect(revDrop.tone).toBe("negative");

    const noBase = computeRevenueComparison(58000, 0);
    expect(noBase.hasBaseline).toBe(false);
    expect(noBase.pct).toBeNull();
    expect(noBase.tone).toBe("neutral");

    expect(getMetricDeltaTone(25, false)).toBe("negative");
    expect(getMetricDeltaTone(-25, false)).toBe("positive");
    expect(getMetricDeltaTone(0, true)).toBe("neutral");
  });

  it("prioritizes IN_PROGRESS > ARRIVED > upcoming non-ended appointment", () => {
    const now = new Date("2026-12-04T11:00:00Z");
    const pastConfirmed = {
      id: "past",
      status: "CONFIRMED",
      startTime: "2026-12-04T08:00:00Z",
      endTime: "2026-12-04T08:30:00Z",
    };
    const futureConfirmed = {
      id: "next",
      status: "CONFIRMED",
      startTime: "2026-12-04T12:00:00Z",
      endTime: "2026-12-04T12:30:00Z",
    };
    const arrived = {
      id: "arrived",
      status: "ARRIVED",
      startTime: "2026-12-04T10:45:00Z",
      endTime: "2026-12-04T11:15:00Z",
    };
    const inProgress = {
      id: "active",
      status: "IN_PROGRESS",
      startTime: "2026-12-04T10:30:00Z",
      endTime: "2026-12-04T11:15:00Z",
    };

    expect(selectNextRelevantAppointment([pastConfirmed, futureConfirmed], now)?.appointment.id).toBe(
      "next",
    );
    expect(selectNextRelevantAppointment([futureConfirmed, arrived], now)).toEqual({
      appointment: arrived,
      relation: "arrived",
    });
    expect(selectNextRelevantAppointment([arrived, inProgress], now)).toEqual({
      appointment: inProgress,
      relation: "in_progress",
    });
    expect(selectNextRelevantAppointment([pastConfirmed], now)).toBeNull();
  });

  it("computes realistic time-based chair and dentist utilization instead of binary 100%", () => {
    const shiftMin = computeDailyShiftMinutes({ fri: { start: "08:00", end: "16:00" } }, "fri");
    expect(shiftMin).toBe(480);
    expect(computeDailyShiftMinutes({ sun: { closed: true } }, "sun")).toBe(0);

    const util = computeUtilizationMetrics({
      bookedMinutesToday: 600,
      activeChairsCount: 3,
      activeDentistsCount: 4,
      scheduledDentistsToday: 4,
      dailyShiftMinutes: shiftMin,
    });
    // 600 / (3*480=1440) = 42%; 600 / (4*480=1920) = 31%
    expect(util.chair.pct).toBe(42);
    expect(util.dentist.pct).toBe(31);
  });
});

describe("Bosnian & English clinic formatting", () => {
  it("formats Bosnian weekday, date, 24h time, and grammar pluralization accurately", () => {
    const friday = new Date("2026-12-04T08:30:00Z"); // 09:30 CET
    expect(formatClinicWeekdayDate(friday, "bs", "Europe/Sarajevo")).toBe("Petak, 04.12.2026.");
    expect(formatClinicWeekdayDate(friday, "en", "Europe/Sarajevo")).toBe("Friday, 04 Dec 2026");
    expect(formatClinicDate(friday, "bs", "Europe/Sarajevo")).toBe("04.12.2026.");
    expect(formatClinicTime(friday, "Europe/Sarajevo")).toBe("09:30");

    expect(formatAppointmentCount(0, "bs")).toBe("0 termina");
    expect(formatAppointmentCount(1, "bs")).toBe("1 termin");
    expect(formatAppointmentCount(2, "bs")).toBe("2 termina");
    expect(formatAppointmentCount(11, "bs")).toBe("11 termina");
    expect(formatAppointmentCount(14, "bs")).toBe("14 termina");
    expect(formatAppointmentCount(21, "bs")).toBe("21 termin");
    expect(formatAppointmentCount(1, "en")).toBe("1 appointment");
    expect(formatAppointmentCount(14, "en")).toBe("14 appointments");
  });
});
