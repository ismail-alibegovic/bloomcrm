import { describe, it, expect } from "vitest";
import { intervalsOverlap, isWithinWorkingHours } from "@/lib/scheduling/overlap";

const SAMPLE_HOURS = {
  mon: { start: "08:00", end: "18:00" },
  tue: { start: "08:00", end: "18:00" },
  wed: { start: "08:00", end: "18:00" },
  thu: { start: "08:00", end: "18:00" },
  fri: { start: "08:00", end: "18:00" },
  sat: { start: "09:00", end: "14:00" },
  sun: null,
};

describe("scheduling overlap & working hours", () => {
  it("detects overlapping intervals and ignores adjacent non-overlapping intervals", () => {
    const a = {
      startTime: new Date("2026-12-07T09:00:00Z"),
      endTime: new Date("2026-12-07T10:00:00Z"),
    };
    const bOverlap = {
      startTime: new Date("2026-12-07T09:30:00Z"),
      endTime: new Date("2026-12-07T10:30:00Z"),
    };
    const bAdjacent = {
      startTime: new Date("2026-12-07T10:00:00Z"),
      endTime: new Date("2026-12-07T11:00:00Z"),
    };

    expect(intervalsOverlap(a, bOverlap)).toBe(true);
    expect(intervalsOverlap(a, bAdjacent)).toBe(false);
  });

  it("validates Europe/Sarajevo clinic working hours, closed Sunday, and holidays", () => {
    // 2026-12-07 is Monday; 08:30-09:15 Sarajevo (UTC+1 in Dec) => 07:30-08:15 UTC
    const validMon = isWithinWorkingHours({
      startTime: new Date("2026-12-07T07:30:00Z"),
      endTime: new Date("2026-12-07T08:15:00Z"),
      timezone: "Europe/Sarajevo",
      workingHours: SAMPLE_HOURS,
    });
    expect(validMon.valid).toBe(true);

    // Closed Sunday (2026-12-06)
    const sunday = isWithinWorkingHours({
      startTime: new Date("2026-12-06T09:00:00Z"),
      endTime: new Date("2026-12-06T09:30:00Z"),
      timezone: "Europe/Sarajevo",
      workingHours: SAMPLE_HOURS,
    });
    expect(sunday.valid).toBe(false);
    expect(sunday.reason).toBe("CLINIC_CLOSED");

    // Holiday
    const holiday = isWithinWorkingHours({
      startTime: new Date("2026-12-07T09:00:00Z"),
      endTime: new Date("2026-12-07T09:30:00Z"),
      timezone: "Europe/Sarajevo",
      workingHours: SAMPLE_HOURS,
      holidays: ["2026-12-07"],
    });
    expect(holiday.valid).toBe(false);
    expect(holiday.reason).toBe("CLINIC_HOLIDAY");

    // Outside working hours (19:00 Sarajevo)
    const late = isWithinWorkingHours({
      startTime: new Date("2026-12-07T18:00:00Z"),
      endTime: new Date("2026-12-07T18:30:00Z"),
      timezone: "Europe/Sarajevo",
      workingHours: SAMPLE_HOURS,
    });
    expect(late.valid).toBe(false);
    expect(late.reason).toBe("OUTSIDE_WORKING_HOURS");
  });
});
