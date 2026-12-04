import { toZonedTime } from "date-fns-tz";
import type { AppLocale } from "@/config/brand";

export const DEFAULT_CLINIC_TIMEZONE = "Europe/Sarajevo";

const WEEKDAYS_BS = [
  "Nedjelja",
  "Ponedjeljak",
  "Utorak",
  "Srijeda",
  "Četvrtak",
  "Petak",
  "Subota",
] as const;

const WEEKDAYS_EN = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const WEEKDAYS_SHORT_BS = ["Ned", "Pon", "Uto", "Sri", "Čet", "Pet", "Sub"] as const;
const WEEKDAYS_SHORT_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

const MONTHS_SHORT_BS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Maj",
  "Jun",
  "Jul",
  "Avg",
  "Sep",
  "Okt",
  "Nov",
  "Dec",
] as const;

const MONTHS_SHORT_EN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function toValidZonedDate(input: Date | string, timeZone = DEFAULT_CLINIC_TIMEZONE): Date | null {
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return null;
  try {
    return toZonedTime(d, timeZone || DEFAULT_CLINIC_TIMEZONE);
  } catch {
    return toZonedTime(d, DEFAULT_CLINIC_TIMEZONE);
  }
}

export function getClinicDateKey(input: Date | string, timeZone = DEFAULT_CLINIC_TIMEZONE): string {
  const z = toValidZonedDate(input, timeZone);
  if (!z) return "";
  const y = z.getFullYear();
  const m = String(z.getMonth() + 1).padStart(2, "0");
  const d = String(z.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatClinicDate(
  input: Date | string | null | undefined,
  locale: AppLocale,
  timeZone = DEFAULT_CLINIC_TIMEZONE,
): string {
  if (!input) return "—";
  const z = toValidZonedDate(input, timeZone);
  if (!z) return "—";
  const dd = String(z.getDate()).padStart(2, "0");
  const mm = String(z.getMonth() + 1).padStart(2, "0");
  const yyyy = z.getFullYear();
  if (locale === "bs") {
    return `${dd}.${mm}.${yyyy}.`;
  }
  return `${MONTHS_SHORT_EN[z.getMonth()]} ${z.getDate()}, ${yyyy}`;
}

export function formatClinicWeekdayDate(
  input: Date | string,
  locale: AppLocale,
  timeZone = DEFAULT_CLINIC_TIMEZONE,
): string {
  const z = toValidZonedDate(input, timeZone);
  if (!z) return "—";
  const dayName = locale === "bs" ? WEEKDAYS_BS[z.getDay()] : WEEKDAYS_EN[z.getDay()];
  return `${dayName}, ${formatClinicDate(input, locale, timeZone)}`;
}

export function formatClinicWeekdayMonth(
  input: Date | string,
  locale: AppLocale,
  timeZone = DEFAULT_CLINIC_TIMEZONE,
): string {
  const z = toValidZonedDate(input, timeZone);
  if (!z) return "—";
  const dayName = locale === "bs" ? WEEKDAYS_BS[z.getDay()] : WEEKDAYS_EN[z.getDay()];
  const monthName = locale === "bs" ? MONTHS_SHORT_BS[z.getMonth()] : MONTHS_SHORT_EN[z.getMonth()];
  return `${dayName}, ${monthName}`;
}

export function formatClinicShortWeekday(
  dayIndex0To6: number,
  locale: AppLocale,
): string {
  const idx = ((dayIndex0To6 % 7) + 7) % 7;
  return locale === "bs" ? WEEKDAYS_SHORT_BS[idx] : WEEKDAYS_SHORT_EN[idx];
}

export function formatClinicTime(
  input: Date | string | null | undefined,
  timeZone = DEFAULT_CLINIC_TIMEZONE,
): string {
  if (!input) return "—";
  const z = toValidZonedDate(input, timeZone);
  if (!z) return "—";
  const hh = String(z.getHours()).padStart(2, "0");
  const mm = String(z.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function formatClinicDateTime(
  input: Date | string | null | undefined,
  locale: AppLocale,
  timeZone = DEFAULT_CLINIC_TIMEZONE,
): string {
  if (!input) return "—";
  const datePart = formatClinicDate(input, locale, timeZone);
  if (datePart === "—") return "—";
  const timePart = formatClinicTime(input, timeZone);
  return locale === "bs" ? `${datePart} ${timePart}` : `${datePart}, ${timePart}`;
}

export function formatShortMonth(monthIndex0To11: number, locale: AppLocale): string {
  const idx = ((monthIndex0To11 % 12) + 12) % 12;
  return locale === "bs" ? MONTHS_SHORT_BS[idx] : MONTHS_SHORT_EN[idx];
}

export function formatAppointmentCount(count: number, locale: AppLocale): string {
  const n = Math.max(0, Math.trunc(count));
  if (locale === "en") {
    return n === 1 ? "1 appointment" : `${n} appointments`;
  }
  const mod100 = n % 100;
  const mod10 = n % 10;
  if (mod10 === 1 && mod100 !== 11) {
    return `${n} termin`;
  }
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${n} termina`;
  }
  return `${n} termina`;
}

export function formatDurationMinutes(minutes: number): string {
  return `${Math.max(0, Math.trunc(minutes))} min`;
}

export function formatDayNumber(input: Date | string, timeZone = DEFAULT_CLINIC_TIMEZONE): string {
  const z = toValidZonedDate(input, timeZone);
  return z ? String(z.getDate()) : "";
}
