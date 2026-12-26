import { describe, expect, it } from 'vitest';
import { scorecardMeasureTargetsStore } from '../scorecardData';
import { bucketFitsPeriod, listTargetWindows, nextTargetWindow, windowLengthIssue } from '../targetWindows';

const fiscalYear = { start: '2026-07-08', end: '2027-07-07' };
const calendarYear = { start: '2026-01-01', end: '2026-12-31' };
const quarter = { start: '2026-07-08', end: '2026-10-10' };
const buckets = ['day', 'week', 'half_month', 'month', 'quarter', 'half_year', 'year'] as const;

describe('target windows', () => {
  it('splits a fiscal year into four Ethiopian quarters', () => {
    expect(listTargetWindows('quarter', fiscalYear)).toEqual([
      { start: '2026-07-08', end: '2026-10-10' },
      { start: '2026-10-11', end: '2027-01-08' },
      { start: '2027-01-09', end: '2027-04-08' },
      { start: '2027-04-09', end: '2027-07-07' }
    ]);
  });

  it('splits a calendar year into Gregorian quarters', () => {
    expect(listTargetWindows('quarter', calendarYear).map((w) => w.end)).toEqual([
      '2026-03-31', '2026-06-30', '2026-09-30', '2026-12-31'
    ]);
  });

  it('covers the period without gaps, at a valid length, for every bucket', () => {
    const counts = { half_month: 24, month: 12, quarter: 4, half_year: 2, year: 1 } as Record<string, number>;
    for (const period of [fiscalYear, calendarYear]) {
      for (const bucket of buckets) {
        const windows = listTargetWindows(bucket, period);
        if (counts[bucket]) expect(windows).toHaveLength(counts[bucket]);
        expect(windows[0].start).toBe(period.start);
        expect(windows[windows.length - 1].end).toBe(period.end);
        windows.forEach((w, i) => {
          expect(windowLengthIssue(bucket, w, period.end), `${bucket} ${w.start}`).toBeUndefined();
          if (i) expect(Date.parse(w.start) - Date.parse(windows[i - 1].end)).toBe(86400000);
        });
      }
    }
  });

  it('offers the next open window, fits hand-typed neighbours, and stops when full', () => {
    const q1 = { start: '2026-07-08', end: '2026-10-10' };
    const q2 = { start: '2026-10-11', end: '2027-01-07' };
    const q3 = { start: '2027-01-08', end: '2027-04-08' };
    const q4 = { start: '2027-04-09', end: '2027-07-07' };
    expect(nextTargetWindow('quarter', fiscalYear, [])).toEqual(q1);
    expect(nextTargetWindow('quarter', fiscalYear, [q1, q2])).toEqual(q3);
    expect(nextTargetWindow('quarter', fiscalYear, [q1, q3])).toEqual(q2);
    expect(nextTargetWindow('quarter', fiscalYear, [q1, q2, q3, q4])).toBeUndefined();
  });

  it('rejects wrong lengths and buckets longer than the period', () => {
    expect(windowLengthIssue('quarter', { start: '2026-07-08', end: '2026-07-12' }, fiscalYear.end)).toBe('short');
    expect(windowLengthIssue('month', quarter, fiscalYear.end)).toBe('long');
    expect(buckets.filter((b) => bucketFitsPeriod(b, quarter))).toEqual(['day', 'week', 'half_month', 'month', 'quarter']);
    expect(bucketFitsPeriod('year', fiscalYear)).toBe(true);
  });

  it('accepts every sample target', () => {
    for (const t of scorecardMeasureTargetsStore.value) {
      expect(windowLengthIssue(t.bucket, { start: t.bucket_start, end: t.bucket_end }), `target ${t.id}`).toBeUndefined();
    }
  });
});
