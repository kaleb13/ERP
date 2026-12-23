import { ref } from 'vue';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import {
  pmsEntitiesCatalog,
  pmsFrameworksCatalog,
  getEntityById,
  getFrameworkById
} from './performancePeriodData';
import type { LookupValueStatus } from './ratingScaleData';
import {
  lookupValueStatusOptions,
  getShareStatusLabel,
  getShareStatusBadgeColor,
  type LocalizedJsonb
} from './ratingScaleData';
import { performanceFrameworksStore } from './performanceFrameworkData';

// ═════════════════════════════════════════════════════════════════════════════
// HR SECTION 14.1 — RATING LEVEL SETS (`RatingLevelSet` [REF] & `RatingLevel` [LINE])
// Authoritative SQL: PMS/hr_pms-v9.sql (lines 643–689)
// ═════════════════════════════════════════════════════════════════════════════

export interface RatingLevelSetRecord {
  id: number;
  uuid?: string;
  performance_framework_id: number;
  code: string;
  name: string;
  name_i18n?: LocalizedJsonb;
  description: string | null;
  description_i18n?: LocalizedJsonb | null;
  is_default: boolean;
  entity_id: number | null;
  status_lookup_value_id: LookupValueStatus;
  user_id?: number;
  state: 'active' | 'inactive';
}

export interface RatingLevelRecord {
  id: number;
  uuid?: string;
  rating_level_set_id: number;
  code: string;
  name: string;
  name_i18n?: LocalizedJsonb;
  min_score: number;
  guide_percent: number | null;
  is_reward_eligible: boolean;
  is_underperformance: boolean;
  description: string | null;
  description_i18n?: LocalizedJsonb | null;
  colour: string | null;
  order: number;
  state: 'active' | 'inactive';
}

// Seed rows matching PMS/hr_pms-v9.sql lines 656–662
export const ratingLevelSetsStore = ref<RatingLevelSetRecord[]>([
  {
    id: 1,
    performance_framework_id: 1, // FTB_404
    code: 'ET404_STAFF',
    name: 'Directive 404 Staff Bands',
    description: 'Applies to individual staff, change-army teams, and unit leader evaluations under Directive 404.',
    is_default: true,
    entity_id: null,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    state: 'active'
  },
  {
    id: 2,
    performance_framework_id: 1, // FTB_404
    code: 'ET404_ORG',
    name: 'Directive 404 Unit Bands',
    description: 'Used for bureau-level and directorate work-process scorecards without forced distribution guides.',
    is_default: false,
    entity_id: null,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    state: 'active'
  },
  {
    id: 3,
    performance_framework_id: 2, // CORPORATE_BSC
    code: 'BSC_FIVE',
    name: 'Five-Band Corporate Scale',
    description: 'Standard five-band corporate scorecard rating scale.',
    is_default: true,
    entity_id: null,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    state: 'active'
  },
  {
    id: 4,
    performance_framework_id: 2, // CORPORATE_BSC
    code: 'BSC_SIX',
    name: 'Six-Band Executive Scale',
    description: 'Adds a top Extra ordinary tier for executive and high-impact commercial teams.',
    is_default: false,
    entity_id: null,
    status_lookup_value_id: 'ACCEPT_FOR_THIS',
    state: 'active'
  },
  {
    id: 5,
    performance_framework_id: 4, // SIMPLE_KPI
    code: 'KPI_THREE',
    name: 'Three-Band KPI Scale',
    description: 'Simplified three-band scale for basic KPI tracking.',
    is_default: true,
    entity_id: null,
    status_lookup_value_id: 'PENDING',
    state: 'active'
  },
  {
    id: 6,
    performance_framework_id: 7, // ET_DIRECTIVE_404 (Platform Seed)
    code: 'ET404_SEED_STAFF',
    name: 'Directive 404 Staff Bands (Seed)',
    description: 'Platform seed five-tier staff result bands for Directive 404 consequence and recognition rules.',
    is_default: true,
    entity_id: null,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    state: 'active'
  },
  {
    id: 7,
    performance_framework_id: 6, // DIMENSIONAL_BSC (v2)
    code: 'DIM_V2_BANDS',
    name: 'Dimensional Four-Tier Bands (v2)',
    description: 'Final evaluation bands for Dimensional BSC v2 top-performer and outcome rules.',
    is_default: true,
    entity_id: null,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    state: 'active'
  },
  {
    id: 8,
    performance_framework_id: 5, // DIMENSIONAL_BSC (v1 locked)
    code: 'DIM_V1_BANDS',
    name: 'Dimensional Four-Tier Bands (v1)',
    description: 'Prior-version evaluation bands frozen with Dimensional BSC v1.',
    is_default: true,
    entity_id: null,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    state: 'active'
  }
]);

// Seed bands matching PMS/hr_pms-v9.sql lines 678–689
export const ratingLevelsStore = ref<RatingLevelRecord[]>([
  // 1: ET404_STAFF
  {
    id: 1,
    rating_level_set_id: 1,
    code: 'VERY_HIGH',
    name: 'Very high',
    min_score: 95,
    guide_percent: 5,
    is_reward_eligible: true,
    is_underperformance: false,
    description: 'Consistently exceeds all scorecard targets.',
    colour: '#009966',
    order: 1,
    state: 'active'
  },
  {
    id: 2,
    rating_level_set_id: 1,
    code: 'HIGH',
    name: 'High',
    min_score: 80,
    guide_percent: 15,
    is_reward_eligible: true,
    is_underperformance: false,
    description: 'Exceeds expected performance across key measures.',
    colour: '#0B529C',
    order: 2,
    state: 'active'
  },
  {
    id: 3,
    rating_level_set_id: 1,
    code: 'MEDIUM',
    name: 'Medium',
    min_score: 65,
    guide_percent: 60,
    is_reward_eligible: true,
    is_underperformance: false,
    description: 'Fully meets expected performance standard.',
    colour: '#0069A8',
    order: 3,
    state: 'active'
  },
  {
    id: 4,
    rating_level_set_id: 1,
    code: 'LOW',
    name: 'Low',
    min_score: 55,
    guide_percent: 15,
    is_reward_eligible: false,
    is_underperformance: true,
    description: 'Below standard; initiates coaching and improvement plan.',
    colour: '#E17100',
    order: 4,
    state: 'active'
  },
  {
    id: 5,
    rating_level_set_id: 1,
    code: 'VERY_LOW',
    name: 'Very low',
    min_score: 0,
    guide_percent: 5,
    is_reward_eligible: false,
    is_underperformance: true,
    description: 'Significantly below standard; triggers formal review.',
    colour: '#E7000B',
    order: 5,
    state: 'active'
  },
  // 2: ET404_ORG
  {
    id: 6,
    rating_level_set_id: 2,
    code: 'OUTSTANDING',
    name: 'Outstanding',
    min_score: 91,
    guide_percent: null,
    is_reward_eligible: true,
    is_underperformance: false,
    description: 'Exemplary institutional delivery.',
    colour: '#009966',
    order: 1,
    state: 'active'
  },
  {
    id: 7,
    rating_level_set_id: 2,
    code: 'ABOVE_SATISF',
    name: 'Above satisfactory',
    min_score: 76,
    guide_percent: null,
    is_reward_eligible: true,
    is_underperformance: false,
    description: 'Exceeds core organisational targets.',
    colour: '#0B529C',
    order: 2,
    state: 'active'
  },
  {
    id: 8,
    rating_level_set_id: 2,
    code: 'SATISFACTORY',
    name: 'Satisfactory',
    min_score: 60,
    guide_percent: null,
    is_reward_eligible: true,
    is_underperformance: false,
    description: 'Meets core organisational targets.',
    colour: '#0069A8',
    order: 3,
    state: 'active'
  },
  {
    id: 9,
    rating_level_set_id: 2,
    code: 'BELOW_SATISF',
    name: 'Below satisfactory',
    min_score: 0,
    guide_percent: null,
    is_reward_eligible: false,
    is_underperformance: true,
    description: 'Falls below required institutional benchmark.',
    colour: '#E7000B',
    order: 4,
    state: 'active'
  },
  // 3: BSC_FIVE
  {
    id: 10,
    rating_level_set_id: 3,
    code: 'EXCEPTIONAL',
    name: 'Exceptional',
    min_score: 95,
    guide_percent: 10,
    is_reward_eligible: true,
    is_underperformance: false,
    description: 'Far exceeds annual scorecard targets.',
    colour: '#009966',
    order: 1,
    state: 'active'
  },
  {
    id: 11,
    rating_level_set_id: 3,
    code: 'EXCEEDS',
    name: 'Exceeds',
    min_score: 85,
    guide_percent: 20,
    is_reward_eligible: true,
    is_underperformance: false,
    description: 'Surpasses expected results.',
    colour: '#0B529C',
    order: 2,
    state: 'active'
  },
  {
    id: 12,
    rating_level_set_id: 3,
    code: 'MEETS',
    name: 'Meets',
    min_score: 70,
    guide_percent: 50,
    is_reward_eligible: true,
    is_underperformance: false,
    description: 'Meets agreed performance standards.',
    colour: '#0069A8',
    order: 3,
    state: 'active'
  },
  {
    id: 13,
    rating_level_set_id: 3,
    code: 'DEVELOPING',
    name: 'Developing',
    min_score: 50,
    guide_percent: 15,
    is_reward_eligible: false,
    is_underperformance: true,
    description: 'Partially meets agreed expectations.',
    colour: '#E17100',
    order: 4,
    state: 'active'
  },
  {
    id: 14,
    rating_level_set_id: 3,
    code: 'UNSATISFACTORY',
    name: 'Unsatisfactory',
    min_score: 0,
    guide_percent: 5,
    is_reward_eligible: false,
    is_underperformance: true,
    description: 'Does not meet minimum performance threshold.',
    colour: '#E7000B',
    order: 5,
    state: 'active'
  },
  // 4: BSC_SIX
  {
    id: 15,
    rating_level_set_id: 4,
    code: 'EXTRA_ORDINARY',
    name: 'Extra ordinary',
    min_score: 98,
    guide_percent: 2,
    is_reward_eligible: true,
    is_underperformance: false,
    description: 'Sustained breakthrough performance.',
    colour: '#432DD7',
    order: 1,
    state: 'active'
  },
  {
    id: 16,
    rating_level_set_id: 4,
    code: 'EXCEPTIONAL',
    name: 'Exceptional',
    min_score: 90,
    guide_percent: 8,
    is_reward_eligible: true,
    is_underperformance: false,
    description: 'Clearly exceeds corporate targets.',
    colour: '#009966',
    order: 2,
    state: 'active'
  },
  {
    id: 17,
    rating_level_set_id: 4,
    code: 'STRONG',
    name: 'Strong',
    min_score: 80,
    guide_percent: 20,
    is_reward_eligible: true,
    is_underperformance: false,
    description: 'Consistently above target expectations.',
    colour: '#0B529C',
    order: 3,
    state: 'active'
  },
  {
    id: 18,
    rating_level_set_id: 4,
    code: 'SOLID',
    name: 'Solid',
    min_score: 65,
    guide_percent: 50,
    is_reward_eligible: true,
    is_underperformance: false,
    description: 'Delivers expected core outcomes.',
    colour: '#0069A8',
    order: 4,
    state: 'active'
  },
  {
    id: 19,
    rating_level_set_id: 4,
    code: 'NEEDS_FOCUS',
    name: 'Needs focus',
    min_score: 50,
    guide_percent: 15,
    is_reward_eligible: false,
    is_underperformance: true,
    description: 'Below expected trajectory.',
    colour: '#E17100',
    order: 5,
    state: 'active'
  },
  {
    id: 20,
    rating_level_set_id: 4,
    code: 'BELOW_MIN',
    name: 'Below minimum',
    min_score: 0,
    guide_percent: 5,
    is_reward_eligible: false,
    is_underperformance: true,
    description: 'Fails to meet baseline performance.',
    colour: '#E7000B',
    order: 6,
    state: 'active'
  },
  // 5: KPI_THREE
  {
    id: 21,
    rating_level_set_id: 5,
    code: 'ON_TRACK',
    name: 'On track',
    min_score: 80,
    guide_percent: null,
    is_reward_eligible: true,
    is_underperformance: false,
    description: 'Meets or exceeds KPI target.',
    colour: '#009966',
    order: 1,
    state: 'active'
  },
  {
    id: 22,
    rating_level_set_id: 5,
    code: 'WATCH',
    name: 'Watch',
    min_score: 60,
    guide_percent: null,
    is_reward_eligible: false,
    is_underperformance: false,
    description: 'Slightly behind target; monitor closely.',
    colour: '#E17100',
    order: 2,
    state: 'active'
  },
  {
    id: 23,
    rating_level_set_id: 5,
    code: 'AT_RISK',
    name: 'At risk',
    min_score: 0,
    guide_percent: null,
    is_reward_eligible: false,
    is_underperformance: true,
    description: 'Significantly behind KPI target.',
    colour: '#E7000B',
    order: 3,
    state: 'active'
  },
  // 6: ET404_SEED_STAFF (ET_DIRECTIVE_404 framework_id = 7)
  {
    id: 24,
    rating_level_set_id: 6,
    code: 'VERY_HIGH',
    name: 'Very high',
    min_score: 95,
    guide_percent: 5,
    is_reward_eligible: true,
    is_underperformance: false,
    description: 'Consistently exceeds all scorecard targets.',
    colour: '#009966',
    order: 1,
    state: 'active'
  },
  {
    id: 25,
    rating_level_set_id: 6,
    code: 'HIGH',
    name: 'High',
    min_score: 80,
    guide_percent: 15,
    is_reward_eligible: true,
    is_underperformance: false,
    description: 'Exceeds expected performance across key measures.',
    colour: '#0B529C',
    order: 2,
    state: 'active'
  },
  {
    id: 26,
    rating_level_set_id: 6,
    code: 'MEDIUM',
    name: 'Medium',
    min_score: 65,
    guide_percent: 60,
    is_reward_eligible: true,
    is_underperformance: false,
    description: 'Fully meets expected performance standard.',
    colour: '#0069A8',
    order: 3,
    state: 'active'
  },
  {
    id: 27,
    rating_level_set_id: 6,
    code: 'LOW',
    name: 'Low',
    min_score: 55,
    guide_percent: 15,
    is_reward_eligible: false,
    is_underperformance: true,
    description: 'Below standard; initiates coaching and improvement plan.',
    colour: '#E17100',
    order: 4,
    state: 'active'
  },
  {
    id: 28,
    rating_level_set_id: 6,
    code: 'VERY_LOW',
    name: 'Very low',
    min_score: 0,
    guide_percent: 5,
    is_reward_eligible: false,
    is_underperformance: true,
    description: 'Significantly below standard; triggers formal review.',
    colour: '#E7000B',
    order: 5,
    state: 'active'
  },
  // 7: DIM_V2_BANDS (DIMENSIONAL_BSC v2 framework_id = 6)
  {
    id: 29,
    rating_level_set_id: 7,
    code: 'DISTINGUISHED',
    name: 'Distinguished',
    min_score: 85,
    guide_percent: 10,
    is_reward_eligible: true,
    is_underperformance: false,
    description: 'Top dimensional task and behavioural score.',
    colour: '#009966',
    order: 1,
    state: 'active'
  },
  {
    id: 30,
    rating_level_set_id: 7,
    code: 'PROFICIENT',
    name: 'Proficient',
    min_score: 75,
    guide_percent: 65,
    is_reward_eligible: true,
    is_underperformance: false,
    description: 'Solid delivery across dimensional measures.',
    colour: '#0B529C',
    order: 2,
    state: 'active'
  },
  {
    id: 31,
    rating_level_set_id: 7,
    code: 'MARGINAL',
    name: 'Marginal',
    min_score: 65,
    guide_percent: 20,
    is_reward_eligible: false,
    is_underperformance: true,
    description: 'Requires targeted coaching.',
    colour: '#E17100',
    order: 3,
    state: 'active'
  },
  {
    id: 32,
    rating_level_set_id: 7,
    code: 'UNSATISFACTORY',
    name: 'Unsatisfactory',
    min_score: 0,
    guide_percent: 5,
    is_reward_eligible: false,
    is_underperformance: true,
    description: 'Below dimensional minimum threshold.',
    colour: '#E7000B',
    order: 4,
    state: 'active'
  },
  // 8: DIM_V1_BANDS (DIMENSIONAL_BSC v1 locked framework_id = 5)
  {
    id: 33,
    rating_level_set_id: 8,
    code: 'DISTINGUISHED',
    name: 'Distinguished',
    min_score: 84,
    guide_percent: 10,
    is_reward_eligible: true,
    is_underperformance: false,
    description: 'Top dimensional score under v1 threshold.',
    colour: '#009966',
    order: 1,
    state: 'active'
  },
  {
    id: 34,
    rating_level_set_id: 8,
    code: 'PROFICIENT',
    name: 'Proficient',
    min_score: 74,
    guide_percent: 65,
    is_reward_eligible: true,
    is_underperformance: false,
    description: 'Meets dimensional expectations under v1.',
    colour: '#0B529C',
    order: 2,
    state: 'active'
  },
  {
    id: 35,
    rating_level_set_id: 8,
    code: 'UNSATISFACTORY',
    name: 'Unsatisfactory',
    min_score: 0,
    guide_percent: 25,
    is_reward_eligible: false,
    is_underperformance: true,
    description: 'Below v1 minimum threshold.',
    colour: '#E7000B',
    order: 3,
    state: 'active'
  }
]);

export function getSetLevels(setId: number): RatingLevelRecord[] {
  return ratingLevelsStore.value
    .filter((l) => l.rating_level_set_id === setId)
    .sort((a, b) => a.order - b.order);
}

export function getGuideTotal(setId: number): number | null {
  const levels = getSetLevels(setId);
  const withGuide = levels.filter((l) => l.guide_percent !== null);
  if (withGuide.length === 0) return null;
  return withGuide.reduce((sum, l) => sum + (l.guide_percent ?? 0), 0);
}

export function getSetScopeLabel(entityId: number | null): string {
  if (entityId === null) return 'Platform Seed';
  return getEntityById(entityId)?.name ?? `Entity #${entityId}`;
}

export function getFrameworkDisplayForSet(frameworkId: number): string {
  const fw = performanceFrameworksStore.value.find((f) => f.id === frameworkId);
  if (fw) return `${fw.name} (v${fw.version})`;
  return getFrameworkById(frameworkId)?.name ?? `Framework #${frameworkId}`;
}

export function getFrameworkScoreMaxForSet(frameworkId: number | string | null | undefined): number {
  const num = Number(frameworkId);
  if (!Number.isFinite(num) || num <= 0) return 100;
  const fw = performanceFrameworksStore.value.find((f) => f.id === num);
  return fw ? fw.score_max : 100;
}

export function getExistingDefaultSetForFramework(
  frameworkId: number | string | null | undefined,
  excludeSetId?: number | null
): RatingLevelSetRecord | null {
  const num = Number(frameworkId);
  if (!Number.isFinite(num) || num <= 0) return null;
  return (
    ratingLevelSetsStore.value.find(
      (s) =>
        s.performance_framework_id === num &&
        s.is_default &&
        s.state === 'active' &&
        s.id !== excludeSetId
    ) ?? null
  );
}

export function getFrameworkBadgeColor(frameworkId: number): BadgeColor {
  switch (frameworkId) {
    case 1:
      return 'indigo';
    case 2:
      return 'primary';
    case 3:
      return 'purple';
    default:
      return 'blue';
  }
}

export function nextRatingLevelSetId(): number {
  const max = ratingLevelSetsStore.value.reduce((acc, s) => Math.max(acc, s.id), 0);
  return max + 1;
}

export function nextRatingLevelId(): number {
  const max = ratingLevelsStore.value.reduce((acc, l) => Math.max(acc, l.id), 0);
  return max + 1;
}

export {
  pmsEntitiesCatalog,
  pmsFrameworksCatalog,
  getEntityById,
  getFrameworkById,
  lookupValueStatusOptions,
  getShareStatusLabel,
  getShareStatusBadgeColor
};
export type { LookupValueStatus };
