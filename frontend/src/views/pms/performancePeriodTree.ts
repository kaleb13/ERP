import type { PerformancePeriodRecord } from './performancePeriodData';

export interface PeriodFamily {
  period: PerformancePeriodRecord;
  /** False when a year is listed only because one of its sub-periods matched. */
  matched: boolean;
  children: PerformancePeriodRecord[];
}

const byDate = (a: PerformancePeriodRecord, b: PerformancePeriodRecord) =>
  a.period_start.localeCompare(b.period_start) || b.period_end.localeCompare(a.period_end);

/** Each year with its matching half years and quarters. A sub-period never shows without its year. */
export function buildPeriodFamilies(
  all: PerformancePeriodRecord[],
  matches: PerformancePeriodRecord[],
  compare: (a: PerformancePeriodRecord, b: PerformancePeriodRecord) => number,
  childCompare = byDate
): PeriodFamily[] {
  const byId = new Map(all.map((p) => [p.id, p]));
  const families = new Map<number, PeriodFamily>();
  const familyOf = (period: PerformancePeriodRecord) => {
    if (!families.has(period.id)) families.set(period.id, { period, matched: false, children: [] });
    return families.get(period.id)!;
  };
  matches.forEach((p) => {
    const parent = p.parent_id === null ? undefined : byId.get(p.parent_id);
    if (parent) familyOf(parent).children.push(p);
    else familyOf(p).matched = true;
  });
  const list = [...families.values()].sort((a, b) => compare(a.period, b.period));
  list.forEach((f) => f.children.sort(childCompare));
  return list;
}
