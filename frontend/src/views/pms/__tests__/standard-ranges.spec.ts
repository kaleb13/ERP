import { describe, expect, it } from 'vitest';
import { findRangeGaps } from '../standardRanges';

const range = (id: number, min: number | null, max: number | null) => ({ id, min, max });

describe('standard range gaps', () => {
  it('accepts whole-number steps for counts', () => {
    const gaps = findRangeGaps([range(1, 0, 1), range(2, 2, 3), range(3, 4, null)], 'number');
    expect(gaps.above.size + gaps.below.size).toBe(0);
  });

  it('flags a skipped count', () => {
    const gaps = findRangeGaps([range(1, 0, 1), range(2, 4, null)], 'number');
    expect(gaps.above.get(1)).toBe('No level covers between 1 and 4');
  });

  it('flags the space between whole percentages but accepts two decimals', () => {
    expect(findRangeGaps([range(1, 85, 100), range(2, 0, 84)], 'percent').above.get(2)).toBe(
      'No level covers between 84 and 85'
    );
    expect(findRangeGaps([range(1, 85, 100), range(2, 0, 84.99)], 'percent').above.size).toBe(0);
  });

  it('flags results outside the lowest and highest levels', () => {
    const gaps = findRangeGaps([range(1, 5, 9), range(2, 10, 20)], 'number');
    expect(gaps.below.get(1)).toBe('No level covers below 5');
    expect(gaps.above.get(2)).toBe('No level covers above 20');
  });
});
