import { ref } from 'vue';

const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

export const GREGORIAN_MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export const ETHIOPIAN_MONTH_NAMES = [
  'Meskerem', 'Tikimt', 'Hidar', 'Tahsas', 'Tir', 'Yekatit',
  'Megabit', 'Miazia', 'Ginbot', 'Sene', 'Hamle', 'Nehase', 'Pagume'
];

export const ETHIOPIAN_SHORT_MONTHS = [
  'Mes', 'Tik', 'Hid', 'Tah', 'Tir', 'Yek',
  'Meg', 'Miy', 'Gin', 'Sen', 'Ham', 'Neh', 'Pag'
];

export type CalendarSystem = 'GC' | 'EC';

const CALENDAR_STORAGE_KEY = 'haleta-calendar-system';

function getInitialCalendarSystem(): CalendarSystem {
  if (typeof window === 'undefined') return 'GC';
  try {
    const saved = window.localStorage.getItem(CALENDAR_STORAGE_KEY);
    if (saved === 'EC' || saved === 'GC') return saved;
  } catch {
    // Ignore storage read errors
  }
  return 'GC';
}

const globalCalendarSystem = ref<CalendarSystem>(getInitialCalendarSystem());

export function useCalendarSystem() {
  const setCalendarSystem = (next: CalendarSystem) => {
    globalCalendarSystem.value = next;
    try {
      window.localStorage.setItem(CALENDAR_STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors
    }
  };

  const toggleCalendarSystem = () => {
    setCalendarSystem(globalCalendarSystem.value === 'GC' ? 'EC' : 'GC');
  };

  return {
    calendarSystem: globalCalendarSystem,
    setCalendarSystem,
    toggleCalendarSystem
  };
}

/**
 * Formats an ISO date (YYYY-MM-DD) or timestamp (YYYY-MM-DD HH:mm) into
 * the Haleta ERP display standard: "MMM D, YYYY" (e.g. "Jul 1, 2026").
 * Parses date parts directly to avoid UTC timezone off-by-one shifts.
 */
export function formatDisplayDate(
  value: string | null | undefined,
  fallback = '—'
): string {
  if (!value) return fallback;
  const trimmed = String(value).trim();
  if (!trimmed) return fallback;

  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}))?/);
  if (!match) return trimmed;

  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const timePart = match[4];

  if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) return trimmed;

  if (globalCalendarSystem.value === 'EC') {
    const ec = jdnToEthiopian(gregorianToJdn(year, monthIdx + 1, day));
    const ecMonth = ETHIOPIAN_SHORT_MONTHS[ec.month - 1] ?? `M${ec.month}`;
    const ecFormatted = `${ecMonth} ${ec.day}, ${ec.year}`;
    return timePart ? `${ecFormatted} · ${timePart}` : ecFormatted;
  }

  const formatted = `${SHORT_MONTHS[monthIdx]} ${day}, ${year}`;
  return timePart ? `${formatted} · ${timePart}` : formatted;
}

/**
 * Formats a start/end date range into "MMM D, YYYY → MMM D, YYYY"
 * (or "MMM D, YYYY → Open" when end date is null/empty).
 */
export function formatDisplayDateRange(
  from: string | null | undefined,
  to: string | null | undefined,
  openLabel = 'Open'
): string {
  const start = formatDisplayDate(from);
  const end = to ? formatDisplayDate(to) : openLabel;
  return `${start} → ${end}`;
}

/**
 * Returns the local calendar date as an ISO string (YYYY-MM-DD) for native date inputs & timestamps.
 */
export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const ETHIOPIC_EPOCH_JDN = 1723856;

export function isGregorianLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function isEthiopianLeapYear(year: number): boolean {
  return (((year % 4) + 4) % 4) === 3;
}

export function gregorianToJdn(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

export function jdnToGregorian(jdn: number): { year: number; month: number; day: number } {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  return {
    year: 100 * b + d - 4800 + Math.floor(m / 10),
    month: m + 3 - 12 * Math.floor(m / 10),
    day: e - Math.floor((153 * m + 2) / 5) + 1
  };
}

export function ethiopianToJdn(year: number, month: number, day: number): number {
  return (
    ETHIOPIC_EPOCH_JDN +
    365 +
    365 * (year - 1) +
    Math.floor(year / 4) +
    30 * (month - 1) +
    day -
    1
  );
}

export function jdnToEthiopian(jdn: number): { year: number; month: number; day: number } {
  const r = (jdn - ETHIOPIC_EPOCH_JDN) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  const year =
    4 * Math.floor((jdn - ETHIOPIC_EPOCH_JDN) / 1461) +
    Math.floor(r / 365) -
    Math.floor(r / 1460);
  const month = Math.floor(n / 30) + 1;
  const day = (n % 30) + 1;
  return { year, month, day };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function pad4(n: number): string {
  return String(n).padStart(4, '0');
}

export function maxDaysInGregorianMonth(year: number, month: number): number {
  if (month === 2) return isGregorianLeapYear(year) ? 29 : 28;
  if (month === 4 || month === 6 || month === 9 || month === 11) return 30;
  return 31;
}

export function maxDaysInEthiopianMonth(year: number, month: number): number {
  if (month === 13) return isEthiopianLeapYear(year) ? 6 : 5;
  return 30;
}

/**
 * Formats an ISO Gregorian date ("YYYY-MM-DD") into "DD-MM-YYYY" in either GC or EC.
 */
export function isoToDateInputText(
  isoValue: string | number | null | undefined,
  system: CalendarSystem = 'GC'
): string {
  if (isoValue === null || isoValue === undefined) return '';
  const trimmed = String(isoValue).trim();
  if (!trimmed) return '';

  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return trimmed;

  const gy = Number(match[1]);
  const gm = Number(match[2]);
  const gd = Number(match[3]);
  if (gm < 1 || gm > 12 || gd < 1 || gd > maxDaysInGregorianMonth(gy, gm)) {
    return trimmed;
  }

  if (system === 'GC') {
    return `${pad2(gd)}-${pad2(gm)}-${pad4(gy)}`;
  }

  const ec = jdnToEthiopian(gregorianToJdn(gy, gm, gd));
  return `${pad2(ec.day)}-${pad2(ec.month)}-${pad4(ec.year)}`;
}

/**
 * Parses a typed "DD-MM-YYYY" (or "DD/MM/YYYY" / "YYYY-MM-DD") string in GC or EC
 * into canonical ISO Gregorian "YYYY-MM-DD".
 */
export function parseDateInputToIso(
  rawText: string,
  system: CalendarSystem = 'GC'
): { iso: string; valid: boolean; empty?: boolean } {
  const trimmed = rawText.trim();
  if (!trimmed) return { iso: '', valid: true, empty: true };

  let day = 0;
  let month = 0;
  let year = 0;

  const dmy = trimmed.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  const ymd = trimmed.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);

  if (dmy) {
    day = Number(dmy[1]);
    month = Number(dmy[2]);
    year = Number(dmy[3]);
  } else if (ymd) {
    year = Number(ymd[1]);
    month = Number(ymd[2]);
    day = Number(ymd[3]);
  } else {
    return { iso: '', valid: false };
  }

  if (year < 1900 || year > 2200) {
    return { iso: '', valid: false };
  }

  if (system === 'GC') {
    if (month < 1 || month > 12 || day < 1 || day > maxDaysInGregorianMonth(year, month)) {
      return { iso: '', valid: false };
    }
    return { iso: `${pad4(year)}-${pad2(month)}-${pad2(day)}`, valid: true };
  }

  if (month < 1 || month > 13 || day < 1 || day > maxDaysInEthiopianMonth(year, month)) {
    return { iso: '', valid: false };
  }
  const gc = jdnToGregorian(ethiopianToJdn(year, month, day));
  return { iso: `${pad4(gc.year)}-${pad2(gc.month)}-${pad2(gc.day)}`, valid: true };
}
