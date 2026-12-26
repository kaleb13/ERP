import type { MeasureUnitType } from './scorecardData';

/** One level's range; both ends are included and an empty end is open. */
export interface StandardRange {
  id: number;
  min: number | null;
  max: number | null;
}

/** Results that no level covers, keyed by the row the message belongs to. */
export interface RangeGaps {
  below: Map<number, string>;
  above: Map<number, string>;
}

/** Counts move in whole steps, so 0-1 then 2-3 leaves nothing out; other units allow two decimals. */
function smallestStep(unit: MeasureUnitType | '', values: number[]): number {
  return unit === 'number' && values.every(Number.isInteger) ? 1 : 0.01;
}

export function findRangeGaps(ranges: StandardRange[], unit: MeasureUnitType | ''): RangeGaps {
  const gaps: RangeGaps = { below: new Map(), above: new Map() };
  if (ranges.length < 2) return gaps;

  const sorted = [...ranges].sort((a, b) => (a.min ?? -Infinity) - (b.min ?? -Infinity));
  const ends = sorted.flatMap((r) => [r.min, r.max]).filter((v): v is number => v !== null);
  const step = smallestStep(unit, ends);

  const first = sorted[0];
  if (first.min !== null && first.min > 0) {
    gaps.below.set(first.id, `No level covers below ${first.min}`);
  }

  for (let i = 0; i < sorted.length - 1; i += 1) {
    const { id, max } = sorted[i];
    const nextMin = sorted[i + 1].min;
    if (max !== null && nextMin !== null && nextMin - max > step + 1e-6) {
      gaps.above.set(id, `No level covers between ${max} and ${nextMin}`);
    }
  }

  const last = sorted[sorted.length - 1];
  if (last.max !== null && !(unit === 'percent' && last.max >= 100)) {
    gaps.above.set(last.id, `No level covers above ${last.max}`);
  }
  return gaps;
}
