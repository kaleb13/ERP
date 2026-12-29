import {
  ethiopianToJdn,
  gregorianToJdn,
  jdnToEthiopian,
  jdnToGregorian,
  maxDaysInGregorianMonth
} from '../../utils/dateFormat';
import type { MeasureFrequency, TargetBucket } from './scorecardData';

/** The interval each reading of a measure covers. */
export const frequencyBucket: Record<MeasureFrequency, TargetBucket> = {
  daily: 'day',
  weekly: 'week',
  monthly: 'month',
  quarterly: 'quarter',
  half_yearly: 'half_year',
  yearly: 'year'
};

/** A target window; both days are included. */
export interface TargetWindow {
  start: string;
  end: string;
}

/** Shortest and longest length in days, wide enough for Gregorian and Ethiopian calendars. */
const bucketDays: Record<TargetBucket, [number, number]> = {
  day: [1, 1],
  week: [7, 7],
  half_month: [13, 21],
  month: [28, 36],
  quarter: [88, 97],
  half_year: [178, 188],
  year: [350, 371]
};

/** Month-based buckets, counted in half months. */
const halfMonths: Partial<Record<TargetBucket, number>> = {
  half_month: 1,
  month: 2,
  quarter: 6,
  half_year: 12,
  year: 24
};

const toDay = (iso: string): number => {
  const [y, m, d] = iso.split('-').map(Number);
  return gregorianToJdn(y, m, d);
};

const toIso = (day: number): string => {
  const { year, month, day: d } = jdnToGregorian(day);
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
};

const lengthOf = (w: TargetWindow) => toDay(w.end) - toDay(w.start) + 1;

/** Last day of the first `halves` half months after a period start. */
function monthBasedEnd(startDay: number, halves: number): number {
  const eth = jdnToEthiopian(startDay);
  const months = Math.floor(halves / 2);
  const isHalf = halves % 2 === 1;

  // A period opening on day 1 of an Ethiopian month follows Ethiopian months;
  // the five or six days of Pagume join the window after them.
  if (eth.day === 1 && eth.month <= 12) {
    const index = eth.month - 1 + months - (isHalf ? 0 : 1);
    return ethiopianToJdn(eth.year + Math.floor(index / 12), (index % 12) + 1, isHalf ? 15 : 30);
  }

  const g = jdnToGregorian(startDay);
  const index = g.month - 1 + months;
  const year = g.year + Math.floor(index / 12);
  const month = (index % 12) + 1;
  const base = gregorianToJdn(year, month, Math.min(g.day, maxDaysInGregorianMonth(year, month)));
  return base - 1 + (isHalf ? 15 : 0);
}

/** Every window of one bucket inside a period; the last one stops at the period end. */
export function listTargetWindows(bucket: TargetBucket, period: TargetWindow): TargetWindow[] {
  const first = toDay(period.start);
  const last = toDay(period.end);
  const step = halfMonths[bucket];
  const windows: TargetWindow[] = [];
  let start = first;
  for (let k = 1; start <= last; k += 1) {
    const end = step ? monthBasedEnd(first, step * k) : first + k * (bucket === 'week' ? 7 : 1) - 1;
    windows.push({ start: toIso(start), end: toIso(Math.min(end, last)) });
    start = end + 1;
  }
  return windows;
}

/** First window no listed one covers yet, fitted to its neighbours; undefined when all are listed. */
export function nextTargetWindow(
  bucket: TargetBucket,
  period: TargetWindow,
  listed: TargetWindow[]
): TargetWindow | undefined {
  const used = listed.map((w) => [toDay(w.start), toDay(w.end)]);
  const slack = bucket === 'day' || bucket === 'week' ? 0 : 3;
  for (const window of listTargetWindows(bucket, period)) {
    let start = toDay(window.start);
    let end = toDay(window.end);
    const length = end - start + 1;
    const covered = used.reduce((sum, [s, e]) => sum + Math.max(0, Math.min(e, end) - Math.max(s, start) + 1), 0);
    if (covered * 2 > length) continue;
    // Windows typed by hand may sit a day or so off the calendar
    for (const [s, e] of used) {
      if (e >= start - 1 - slack && e < end && s < start) start = e + 1;
      if (s <= end && s > start) end = s - 1;
    }
    if (start <= end) return { start: toIso(start), end: toIso(end) };
  }
  return undefined;
}

/** Shares a total so the parts always add up to it: whole numbers stay whole, and what is over is spread out. */
export function splitTotal(total: number, count: number): number[] {
  const unit = Number.isInteger(total) ? 1 : 100;
  const upTo = (k: number) => Math.round((total * unit * k) / count);
  return Array.from({ length: count }, (_, i) => (upTo(i + 1) - upTo(i)) / unit);
}

/** A bucket longer than the period cannot be used in it. */
export function bucketFitsPeriod(bucket: TargetBucket, period: TargetWindow): boolean {
  return bucketDays[bucket][0] <= lengthOf(period);
}

/** Whether the dates are as long as the bucket says; the period's last window may be shorter. */
export function windowLengthIssue(
  bucket: TargetBucket,
  window: TargetWindow,
  periodEnd?: string
): 'short' | 'long' | undefined {
  const days = lengthOf(window);
  const [min, max] = bucketDays[bucket];
  if (days > max) return 'long';
  return days < min && window.end !== periodEnd ? 'short' : undefined;
}

/** ISO dates compare as text. */
export const windowsOverlap = (a: TargetWindow, b: TargetWindow): boolean =>
  a.start <= b.end && b.start <= a.end;
