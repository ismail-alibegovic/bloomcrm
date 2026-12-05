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

const EN_WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

interface ZonedDateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  weekdayIndex: number; // 0-6
  hour: string;
  minute: string;
  date: Date;
  resolvedTimeZone: string;
}

function getZonedDateParts(
  input: Date | string,
  timeZone = DEFAULT_CLINIC_TIMEZONE,
): ZonedDateParts | null {
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return null;

  const resolve = (tz: string) => {
    const formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const parts = formatter.formatToParts(d);
    const get = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((p) => p.type === type)?.value ?? "";
    const rawHour = get("hour");
    return {
      year: Number(get("year")),
      month: Number(get("month")),
      day: Number(get("day")),
      weekdayIndex: EN_WEEKDAY_MAP[get("weekday")] ?? 0,
      hour: rawHour === "24" ? "00" : rawHour.padStart(2, "0"),
      minute: get("minute").padStart(2, "0"),
      date: d,
      resolvedTimeZone: tz,
    };
  };

  try {
    return resolve(timeZone || DEFAULT_CLINIC_TIMEZONE);
  } catch {
    return resolve(DEFAULT_CLINIC_TIMEZONE);
  }
}

export function getClinicDateKey(input: Date | string, timeZone = DEFAULT_CLINIC_TIMEZONE): string {
  const p = getZonedDateParts(input, timeZone);
  if (!p) return "";
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

export function formatClinicDate(
  input: Date | string | null | undefined,
  locale: AppLocale,
  timeZone = DEFAULT_CLINIC_TIMEZONE,
): string {
  if (!input) return "—";
  const p = getZonedDateParts(input, timeZone);
  if (!p) return "—";
  const dd = String(p.day).padStart(2, "0");
  const mm = String(p.month).padStart(2, "0");
  if (locale === "bs") {
    return `${dd}.${mm}.${p.year}.`;
  }
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: p.resolvedTimeZone,
  }).format(p.date);
}

export function formatClinicWeekdayDate(
  input: Date | string,
  locale: AppLocale,
  timeZone = DEFAULT_CLINIC_TIMEZONE,
): string {
  const p = getZonedDateParts(input, timeZone);
  if (!p) return "—";
  const dayName = locale === "bs" ? WEEKDAYS_BS[p.weekdayIndex] : WEEKDAYS_EN[p.weekdayIndex];
  return `${dayName}, ${formatClinicDate(input, locale, timeZone)}`;
}

export function formatClinicWeekdayMonth(
  input: Date | string,
  locale: AppLocale,
  timeZone = DEFAULT_CLINIC_TIMEZONE,
): string {
  const p = getZonedDateParts(input, timeZone);
  if (!p) return "—";
  const dayName = locale === "bs" ? WEEKDAYS_BS[p.weekdayIndex] : WEEKDAYS_EN[p.weekdayIndex];
  const monthIdx = Math.max(0, Math.min(11, p.month - 1));
  const monthName = locale === "bs" ? MONTHS_SHORT_BS[monthIdx] : MONTHS_SHORT_EN[monthIdx];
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
  const p = getZonedDateParts(input, timeZone);
  if (!p) return "—";
  return `${p.hour}:${p.minute}`;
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

export function formatNumber(
  value: number,
  locale: AppLocale,
  options?: Intl.NumberFormatOptions,
): string {
  const intlLocale = locale === "bs" ? "de-DE" : "en-US";
  return new Intl.NumberFormat(intlLocale, options).format(value);
}

const pluralRulesCache = new Map<AppLocale, Intl.PluralRules>();

function getPluralCategory(count: number, locale: AppLocale): Intl.LDMLPluralRule {
  let pr = pluralRulesCache.get(locale);
  if (!pr) {
    pr = new Intl.PluralRules(locale === "bs" ? "bs" : "en");
    pluralRulesCache.set(locale, pr);
  }
  return pr.select(count);
}

export function formatPlural(
  count: number,
  locale: AppLocale,
  forms: {
    bs: { one: string; few: string; other: string };
    en: { one: string; other: string };
  },
): string {
  const n = Math.max(0, Math.trunc(count));
  const cat = getPluralCategory(n, locale);
  if (locale === "en") {
    const word = cat === "one" ? forms.en.one : forms.en.other;
    return `${formatNumber(n, locale)} ${word}`;
  }
  const word =
    cat === "one" ? forms.bs.one : cat === "few" ? forms.bs.few : forms.bs.other;
  return `${formatNumber(n, locale)} ${word}`;
}

export function formatAppointmentCount(count: number, locale: AppLocale): string {
  return formatPlural(count, locale, {
    bs: { one: "termin", few: "termina", other: "termina" },
    en: { one: "appointment", other: "appointments" },
  });
}

export function formatPatientCount(count: number, locale: AppLocale): string {
  return formatPlural(count, locale, {
    bs: { one: "pacijent", few: "pacijenta", other: "pacijenata" },
    en: { one: "patient", other: "patients" },
  });
}

export function formatItemCount(count: number, locale: AppLocale): string {
  return formatPlural(count, locale, {
    bs: { one: "stavka", few: "stavke", other: "stavki" },
    en: { one: "item", other: "items" },
  });
}

export function formatVisitCount(count: number, locale: AppLocale): string {
  return formatPlural(count, locale, {
    bs: { one: "posjeta", few: "posjete", other: "posjeta" },
    en: { one: "visit", other: "visits" },
  });
}

export function formatFilterCount(count: number, locale: AppLocale): string {
  return formatPlural(count, locale, {
    bs: { one: "filter", few: "filtera", other: "filtera" },
    en: { one: "filter", other: "filters" },
  });
}

export function formatDurationMinutes(minutes: number): string {
  return `${Math.max(0, Math.trunc(minutes))} min`;
}

export function formatDayNumber(input: Date | string, timeZone = DEFAULT_CLINIC_TIMEZONE): string {
  const p = getZonedDateParts(input, timeZone);
  return p ? String(p.day) : "";
}
