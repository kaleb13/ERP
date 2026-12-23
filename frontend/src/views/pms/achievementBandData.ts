import { ref } from 'vue';
import {
  ratingScalesStore,
  ratingScalePointsStore,
  type RatingScaleRecord,
  type RatingScalePointRecord
} from './ratingScaleData';

// ═════════════════════════════════════════════════════════════════════════════
// HR SECTION 14.1 — ACHIEVEMENT BANDS (`AchievementBand` [LINE])
// Authoritative SQL: PMS/hr_pms-v9.sql (lines 719–737)
//
// Purpose:
// - Converts a measure's achievement % into a discrete level point
//   (`RatingScalePoint` from a `RatingScale` where `use = 'achievement_level'`).
// - `StatusBand` colours period monitoring, `RatingLevel` labels the final score,
//   and `AchievementBand` awards level points on `banded_level` measures.
// ═════════════════════════════════════════════════════════════════════════════

export interface AchievementBandRecord {
  id: number;
  uuid: string;
  performance_framework_id: number;
  rating_scale_point_id: number;
  min_achievement_percent: number;
  state: 'active' | 'inactive';
}

export interface AchievementBandDraftRow {
  id: number;
  uuid?: string;
  rating_scale_point_id: string;
  min_achievement_percent: string | number;
  state: 'active' | 'inactive';
  computed_range: string;
  source_scale_code: string;
}

export function createDefaultAchievementBandRow(): AchievementBandDraftRow {
  return {
    id: Date.now() + Math.random(),
    rating_scale_point_id: '',
    min_achievement_percent: '',
    state: 'active',
    computed_range: '—',
    source_scale_code: '—'
  };
}

export function isAchievementBandRowBlank(row: AchievementBandDraftRow): boolean {
  return (
    !String(row.rating_scale_point_id ?? '').trim() &&
    String(row.min_achievement_percent ?? '').trim() === ''
  );
}

export interface AchievementScalePointOption {
  value: string;
  label: string;
  pointId: number;
  pointName: string;
  pointValue: number;
  scorePercent: number;
  scaleId: number;
  scaleCode: string;
  scaleName: string;
}

export interface CoverageBarSegment {
  key: string;
  label: string;
  rangeText: string;
  widthPercent: number;
  tone: 'gap' | 'low' | 'mid' | 'high' | 'top';
  isGap: boolean;
}

// Seed rows matching PMS/hr_pms-v9.sql lines 731–737:
// - `DIMENSIONAL_BSC (v2)` (framework id 6, editable): Level 4 -> 85.00%, Level 3 -> 75.00%, Level 2 -> 65.00%, Level 1 -> 0.00%
// - `DIMENSIONAL_BSC (v1)` (framework id 5, locked prior version): Level 4 -> 84.00%, Level 3 -> 74.00%, Level 2 -> 64.00%, Level 1 -> 0.00%
export const achievementBandsStore = ref<AchievementBandRecord[]>([
  // DIMENSIONAL_BSC (v2) — Editable current version (framework id 6)
  {
    id: 1,
    uuid: 'ab-dim-v2-lvl4',
    performance_framework_id: 6,
    rating_scale_point_id: 9, // FOUR_LEVEL -> Level 4 (value 4)
    min_achievement_percent: 85.0,
    state: 'active'
  },
  {
    id: 2,
    uuid: 'ab-dim-v2-lvl3',
    performance_framework_id: 6,
    rating_scale_point_id: 10, // FOUR_LEVEL -> Level 3 (value 3)
    min_achievement_percent: 75.0,
    state: 'active'
  },
  {
    id: 3,
    uuid: 'ab-dim-v2-lvl2',
    performance_framework_id: 6,
    rating_scale_point_id: 11, // FOUR_LEVEL -> Level 2 (value 2)
    min_achievement_percent: 65.0,
    state: 'active'
  },
  {
    id: 4,
    uuid: 'ab-dim-v2-lvl1',
    performance_framework_id: 6,
    rating_scale_point_id: 12, // FOUR_LEVEL -> Level 1 (value 1)
    min_achievement_percent: 0.0,
    state: 'active'
  },

  // DIMENSIONAL_BSC (v1) — Locked prior version (framework id 5)
  {
    id: 5,
    uuid: 'ab-dim-v1-lvl4',
    performance_framework_id: 5,
    rating_scale_point_id: 9, // FOUR_LEVEL -> Level 4 (value 4)
    min_achievement_percent: 84.0,
    state: 'active'
  },
  {
    id: 6,
    uuid: 'ab-dim-v1-lvl3',
    performance_framework_id: 5,
    rating_scale_point_id: 10, // FOUR_LEVEL -> Level 3 (value 3)
    min_achievement_percent: 74.0,
    state: 'active'
  },
  {
    id: 7,
    uuid: 'ab-dim-v1-lvl2',
    performance_framework_id: 5,
    rating_scale_point_id: 11, // FOUR_LEVEL -> Level 2 (value 2)
    min_achievement_percent: 64.0,
    state: 'active'
  },
  {
    id: 8,
    uuid: 'ab-dim-v1-lvl1',
    performance_framework_id: 5,
    rating_scale_point_id: 12, // FOUR_LEVEL -> Level 1 (value 1)
    min_achievement_percent: 0.0,
    state: 'active'
  }
]);

export function getFrameworkAchievementBands(frameworkId: number): AchievementBandRecord[] {
  return achievementBandsStore.value
    .filter((b) => b.performance_framework_id === frameworkId)
    .sort((a, b) => b.min_achievement_percent - a.min_achievement_percent);
}

export function nextAchievementBandId(): number {
  const max = achievementBandsStore.value.reduce((acc, b) => Math.max(acc, b.id), 0);
  return max + 1;
}

/**
 * Strictly filters `RatingScalePoint` picker options to points whose parent
 * `RatingScale` has `use_lookup_value_id === 'achievement_level'` (e.g. `FOUR_LEVEL`).
 */
export function getAchievementLevelScalePointOptions(): AchievementScalePointOption[] {
  const achievementScales = new Map<number, RatingScaleRecord>();
  for (const scale of ratingScalesStore.value) {
    if (scale.use_lookup_value_id === 'achievement_level' && scale.state === 'active') {
      achievementScales.set(scale.id, scale);
    }
  }

  const opts: AchievementScalePointOption[] = [];
  for (const pt of ratingScalePointsStore.value) {
    const parentScale = achievementScales.get(pt.rating_scale_id);
    if (!parentScale || pt.state !== 'active') continue;
    const ptsUnit = pt.value === 1 ? 'pt' : 'pts';
    opts.push({
      value: String(pt.id),
      label: `${pt.name} (${pt.value} ${ptsUnit} · ${parentScale.code})`,
      pointId: pt.id,
      pointName: pt.name,
      pointValue: pt.value,
      scorePercent: pt.score_percent,
      scaleId: parentScale.id,
      scaleCode: parentScale.code,
      scaleName: parentScale.name
    });
  }

  return opts.sort((a, b) => {
    if (a.scaleCode !== b.scaleCode) return a.scaleCode.localeCompare(b.scaleCode);
    return b.pointValue - a.pointValue;
  });
}

export function resolveAchievementPointMeta(pointId: number | string | null | undefined): {
  point: RatingScalePointRecord | null;
  scale: RatingScaleRecord | null;
} {
  const numId = Number(pointId);
  if (!Number.isFinite(numId) || numId <= 0) return { point: null, scale: null };
  const point = ratingScalePointsStore.value.find((p) => p.id === numId) ?? null;
  if (!point) return { point: null, scale: null };
  const scale = ratingScalesStore.value.find((s) => s.id === point.rating_scale_id) ?? null;
  return { point, scale };
}

export function formatPercentFixed(val: number): string {
  return `${val.toFixed(2)}%`;
}

/**
 * Computes the formatted `[min% – upper%]` range label for a band row given all
 * distinct starting thresholds in the same framework version:
 * - Top band: `85.00% – No cap (100%+)`
 * - Lower bands: `75.00% – 84.99%`, `65.00% – 74.99%`, `0.00% – 64.99%`
 */
export function computeAchievementRangeLabel(
  minPct: number | null,
  allValidThresholdsAsc: number[]
): string {
  if (minPct === null || !Number.isFinite(minPct)) return '—';
  const roundedMin = Math.round(minPct * 100) / 100;
  const nextHigher = allValidThresholdsAsc.find((t) => t > roundedMin);
  if (nextHigher === undefined) {
    return `${formatPercentFixed(roundedMin)} – No cap (100%+)`;
  }
  const upper = Math.max(roundedMin, Math.round((nextHigher - 0.01) * 100) / 100);
  return `${formatPercentFixed(roundedMin)} – ${formatPercentFixed(upper)}`;
}

/**
 * Builds proportional segments across a `0%–110%` visual horizon (representing `0%–100%+`)
 * so both `0%..top%`, `top%..100%+`, and any uncovered `0%..lowestFloor%` gap are clear.
 */
export function buildCoverageBarSegments(
  bands: Array<{
    key: string;
    label: string;
    min_achievement_percent: number;
  }>
): CoverageBarSegment[] {
  const sortedAsc = [...bands]
    .filter((b) => Number.isFinite(b.min_achievement_percent) && b.min_achievement_percent >= 0)
    .map((b) => ({
      ...b,
      min_achievement_percent: Math.round(b.min_achievement_percent * 100) / 100
    }))
    .sort((a, b) => a.min_achievement_percent - b.min_achievement_percent);

  // Deduplicate identical thresholds for segment geometry
  const uniqueAsc: typeof sortedAsc = [];
  for (const item of sortedAsc) {
    if (
      uniqueAsc.length === 0 ||
      uniqueAsc[uniqueAsc.length - 1].min_achievement_percent !== item.min_achievement_percent
    ) {
      uniqueAsc.push(item);
    }
  }

  if (uniqueAsc.length === 0) return [];

  const maxThreshold = uniqueAsc[uniqueAsc.length - 1].min_achievement_percent;
  const visualHorizon = Math.max(110, maxThreshold + 15);
  const allThresholds = uniqueAsc.map((u) => u.min_achievement_percent);
  const segments: CoverageBarSegment[] = [];

  // Uncovered `0.00% – X%` gap when no 0.00% floor exists
  if (uniqueAsc[0].min_achievement_percent > 0) {
    const firstMin = uniqueAsc[0].min_achievement_percent;
    const gapUpper = Math.max(0, Math.round((firstMin - 0.01) * 100) / 100);
    segments.push({
      key: 'uncovered-floor-gap',
      label: 'Uncovered Gap',
      rangeText: `0.00% – ${formatPercentFixed(gapUpper)}`,
      widthPercent: Math.max(8, (firstMin / visualHorizon) * 100),
      tone: 'gap',
      isGap: true
    });
  }

  const tones: Array<'low' | 'mid' | 'high' | 'top'> = ['low', 'mid', 'high', 'top'];

  uniqueAsc.forEach((band, idx) => {
    const next = uniqueAsc[idx + 1];
    const start = band.min_achievement_percent;
    const end = next ? next.min_achievement_percent : visualHorizon;
    const rawShare = ((end - start) / visualHorizon) * 100;
    let tone: 'low' | 'mid' | 'high' | 'top' = 'top';
    if (uniqueAsc.length === 1) {
      tone = 'top';
    } else if (idx === uniqueAsc.length - 1) {
      tone = 'top';
    } else if (idx === 0) {
      tone = 'low';
    } else if (idx === uniqueAsc.length - 2) {
      tone = 'high';
    } else {
      tone = tones[Math.min(idx, tones.length - 1)];
    }

    segments.push({
      key: band.key,
      label: band.label,
      rangeText: computeAchievementRangeLabel(start, allThresholds),
      widthPercent: Math.max(10, rawShare),
      tone,
      isGap: false
    });
  });

  // Normalize widths to 100%
  const sumWidth = segments.reduce((acc, s) => acc + s.widthPercent, 0);
  if (sumWidth > 0) {
    segments.forEach((s) => {
      s.widthPercent = Math.round((s.widthPercent / sumWidth) * 10000) / 100;
    });
  }

  return segments;
}

/**
 * Evaluates a sample achievement % against active bands (highest `min_achievement_percent <= pct`).
 */
export function evaluateSampleAchievementPercent(
  bands: Array<{
    rating_scale_point_id: number | string;
    min_achievement_percent: number;
    state?: 'active' | 'inactive';
  }>,
  samplePct: number
): {
  matched: boolean;
  pointLabel: string;
  pointValue: number | null;
  scaleCode: string | null;
  threshold: number | null;
} {
  if (!Number.isFinite(samplePct) || samplePct < 0) {
    return {
      matched: false,
      pointLabel: 'Enter a percentage >= 0',
      pointValue: null,
      scaleCode: null,
      threshold: null
    };
  }

  const roundedSample = Math.round(samplePct * 100) / 100;
  const activeValid = bands
    .filter(
      (b) =>
        (b.state ?? 'active') === 'active' &&
        Number.isFinite(b.min_achievement_percent) &&
        String(b.rating_scale_point_id ?? '').trim() !== ''
    )
    .sort((a, b) => b.min_achievement_percent - a.min_achievement_percent);

  const hit = activeValid.find(
    (b) => Math.round(b.min_achievement_percent * 100) / 100 <= roundedSample
  );
  if (!hit) {
    return {
      matched: false,
      pointLabel: 'Uncovered (below lowest active floor)',
      pointValue: null,
      scaleCode: null,
      threshold: null
    };
  }

  const { point, scale } = resolveAchievementPointMeta(hit.rating_scale_point_id);
  return {
    matched: true,
    pointLabel: point ? point.name : `Point #${hit.rating_scale_point_id}`,
    pointValue: point ? point.value : null,
    scaleCode: scale ? scale.code : null,
    threshold: Math.round(hit.min_achievement_percent * 100) / 100
  };
}

