import { describe, it, expect } from "vitest";
import {
  formatAppointmentCount,
  formatClinicDate,
  formatClinicDateTime,
  formatClinicTime,
  formatFilterCount,
  formatItemCount,
  formatNumber,
  formatPatientCount,
  formatVisitCount,
} from "@/lib/i18n/format";

describe("i18n date, time, number & plural formatters", () => {
  it("formats dates deterministically in BS and EN in Europe/Sarajevo", () => {
    const iso = "2026-12-04T13:30:00.000Z";
    expect(formatClinicDate(iso, "bs", "Europe/Sarajevo")).toBe("04.12.2026.");
    expect(formatClinicDate(iso, "en", "Europe/Sarajevo")).toBe("04 Dec 2026");
    expect(formatClinicTime(iso, "Europe/Sarajevo")).toBe("14:30");
    expect(formatClinicDateTime(iso, "bs", "Europe/Sarajevo")).toBe("04.12.2026. 14:30");
    expect(formatClinicDateTime(iso, "en", "Europe/Sarajevo")).toBe("04 Dec 2026, 14:30");
  });

  it("handles Bosnian and English plural rules via Intl.PluralRules", () => {
    expect(formatAppointmentCount(1, "bs")).toBe("1 termin");
    expect(formatAppointmentCount(2, "bs")).toBe("2 termina");
    expect(formatAppointmentCount(5, "bs")).toBe("5 termina");
    expect(formatAppointmentCount(21, "bs")).toBe("21 termin");
    expect(formatAppointmentCount(1, "en")).toBe("1 appointment");
    expect(formatAppointmentCount(2, "en")).toBe("2 appointments");

    expect(formatPatientCount(1, "bs")).toBe("1 pacijent");
    expect(formatPatientCount(2, "bs")).toBe("2 pacijenta");
    expect(formatPatientCount(5, "bs")).toBe("5 pacijenata");
    expect(formatPatientCount(21, "bs")).toBe("21 pacijent");

    expect(formatItemCount(1, "bs")).toBe("1 stavka");
    expect(formatItemCount(2, "bs")).toBe("2 stavke");
    expect(formatItemCount(5, "bs")).toBe("5 stavki");
    expect(formatItemCount(21, "bs")).toBe("21 stavka");

    expect(formatVisitCount(1, "bs")).toBe("1 posjeta");
    expect(formatVisitCount(2, "bs")).toBe("2 posjete");
    expect(formatVisitCount(5, "bs")).toBe("5 posjeta");

    expect(formatFilterCount(1, "bs")).toBe("1 filter");
    expect(formatFilterCount(3, "bs")).toBe("3 filtera");
  });

  it("formats numbers using locale separators", () => {
    expect(formatNumber(6560, "bs")).toBe("6.560");
    expect(formatNumber(6560, "en")).toBe("6,560");
  });
});
