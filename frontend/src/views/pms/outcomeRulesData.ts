import { ref } from 'vue';
import {
  periodTypeOptions,
  getPeriodTypeLabel,
  type PerformancePeriodType
} from './performancePeriodData';
import {
  ratingLevelSetsStore,
  ratingLevelsStore,
  type RatingLevelRecord
} from './ratingLevelSetData';

// ═════════════════════════════════════════════════════════════════════════════
// HR SECTION 14.1 (TASK E5) — OUTCOME RULES (`PerformanceConsequenceRule` [LINE],
// `TopPerformerRule` [LINE], `AppealStageRule` [LINE])
// Authoritative SQL: PMS/hr_pms-v9.sql (lines 162–173, 842–912)
// ═════════════════════════════════════════════════════════════════════════════

export type ConsequenceType =
  | 'recognition'
  | 'bonus'
  | 'step_increment'
  | 'merit_increase'
  | 'promotion_eligibility'
  | 'capacity_building'
  | 'improvement_plan'
  | 'warning'
  | 'demotion'
  | 'dismissal'
  | 'none';

export type TopPerformerScope = 'team' | 'organization_unit' | 'entity';

export type RankingBasis = 'total' | 'plan_achievement' | 'criteria_rating';

export type EvaluatorSource =
  | 'system'
  | 'supervisor'
  | 'committee'
  | 'team'
  | 'self'
  | 'peer'
  | 'subordinate'
  | 'stakeholder'
  | 'external';

export type AppealStage =
  | 'supervisor'
  | 'next_level_head'
  | 'grievance_committee'
  | 'external_tribunal';

export type AppealFilingClock = 'subject_signature' | 'result_announcement';

export type OutcomeSubTabId = 'consequences' | 'top-performers' | 'appeals';

export type AddOutcomeRuleMode = 'consequence' | 'top-performer' | 'appeal';

/** Bilingual JSONB shape (`{ en, am? }`) used by backend persistence payloads. */
export interface LocalizedJsonb {
  en: string;
  am?: string;
}

export function toLocalizedJsonb(enText: string): LocalizedJsonb {
  return { en: enText.trim() };
}

export interface PerformanceConsequenceRuleRecord {
  id: number;
  uuid: string;
  performance_framework_id: number;
  code: string;
  name: string;
  rating_level_id: number;
  consecutive_count: number;
  requires_prior_capacity_building: boolean;
  consequence_type_lookup_value_id: ConsequenceType;
  description: string | null;
  is_automatic: boolean;
  state: 'active' | 'inactive';
}

export interface TopPerformerRuleRecord {
  id: number;
  uuid: string;
  performance_framework_id: number;
  code: string;
  name: string;
  period_type_lookup_value_id: PerformancePeriodType;
  scope_lookup_value_id: TopPerformerScope;
  ranking_basis_lookup_value_id: RankingBasis;
  winners_per_scope: number | null;
  min_rating_level_id: number | null;
  nominator_source_lookup_value_id: EvaluatorSource | null;
  consequence_type_lookup_value_id: ConsequenceType | null;
  order: number;
  state: 'active' | 'inactive';
}

export interface AppealStageRuleRecord {
  id: number;
  uuid: string;
  performance_framework_id: number;
  stage_lookup_value_id: AppealStage;
  order: number;
  filing_due_days: number | null;
  filing_clock_lookup_value_id: AppealFilingClock | null;
  decision_due_days: number | null;
  legal_basis: string | null;
  state: 'active' | 'inactive';
}

// ─── Draft Row Shapes for `<DynamicSubTable />` ──────────────────────────────
export interface ConsequenceRuleDraftRow {
  id: number;
  uuid?: string;
  code: string;
  name: string;
  rating_level_id: string;
  consecutive_count: string | number;
  requires_prior_capacity_building: boolean;
  consequence_type_lookup_value_id: ConsequenceType | '';
  description: string;
  is_automatic: boolean;
  state: 'active' | 'inactive';
  rule_preview: string;
  auto_note: string;
}

export interface TopPerformerRuleDraftRow {
  id: number;
  uuid?: string;
  code: string;
  name: string;
  period_type_lookup_value_id: PerformancePeriodType | '';
  scope_lookup_value_id: TopPerformerScope | '';
  ranking_basis_lookup_value_id: RankingBasis | '';
  winners_per_scope: string | number;
  min_rating_level_id: string;
  nominator_source_lookup_value_id: EvaluatorSource | '';
  consequence_type_lookup_value_id: ConsequenceType | '';
  order: string | number;
  state: 'active' | 'inactive';
  selection_summary: string;
}

export interface AppealStageRuleDraftRow {
  id: number;
  uuid?: string;
  stage_lookup_value_id: AppealStage | '';
  order: string | number;
  filing_due_days: string | number;
  filing_clock_lookup_value_id: AppealFilingClock | '';
  decision_due_days: string | number;
  legal_basis: string;
  state: 'active' | 'inactive';
  clock_and_step_summary: string;
}

export function createDefaultConsequenceDraftRow(): ConsequenceRuleDraftRow {
  return {
    id: Date.now() + Math.random(),
    code: '',
    name: '',
    rating_level_id: '',
    consecutive_count: '',
    requires_prior_capacity_building: false,
    consequence_type_lookup_value_id: '',
    description: '',
    is_automatic: true,
    state: 'active',
    rule_preview: '—',
    auto_note: ''
  };
}

export function createDefaultTopPerformerDraftRow(defaultOrder: string | number = ''): TopPerformerRuleDraftRow {
  return {
    id: Date.now() + Math.random(),
    code: '',
    name: '',
    period_type_lookup_value_id: '',
    scope_lookup_value_id: '',
    ranking_basis_lookup_value_id: '',
    winners_per_scope: '',
    min_rating_level_id: '',
    nominator_source_lookup_value_id: '',
    consequence_type_lookup_value_id: '',
    order: defaultOrder,
    state: 'active',
    selection_summary: '—'
  };
}

export function createDefaultAppealStageDraftRow(defaultOrder: string | number = ''): AppealStageRuleDraftRow {
  return {
    id: Date.now() + Math.random(),
    stage_lookup_value_id: '',
    order: defaultOrder,
    filing_due_days: '',
    filing_clock_lookup_value_id: '',
    decision_due_days: '',
    legal_basis: '',
    state: 'active',
    clock_and_step_summary: 'Subject signature'
  };
}

export function isConsequenceDraftBlank(row: ConsequenceRuleDraftRow): boolean {
  return (
    !String(row.code ?? '').trim() &&
    !String(row.name ?? '').trim() &&
    !String(row.rating_level_id ?? '').trim() &&
    String(row.consecutive_count ?? '').trim() === '' &&
    !String(row.consequence_type_lookup_value_id ?? '').trim() &&
    !String(row.description ?? '').trim()
  );
}

export function isTopPerformerDraftBlank(row: TopPerformerRuleDraftRow): boolean {
  return (
    !String(row.code ?? '').trim() &&
    !String(row.name ?? '').trim() &&
    !String(row.period_type_lookup_value_id ?? '').trim() &&
    !String(row.scope_lookup_value_id ?? '').trim() &&
    !String(row.ranking_basis_lookup_value_id ?? '').trim() &&
    String(row.winners_per_scope ?? '').trim() === '' &&
    !String(row.min_rating_level_id ?? '').trim() &&
    !String(row.nominator_source_lookup_value_id ?? '').trim() &&
    !String(row.consequence_type_lookup_value_id ?? '').trim()
  );
}

export function isAppealStageDraftBlank(row: AppealStageRuleDraftRow): boolean {
  return (
    !String(row.stage_lookup_value_id ?? '').trim() &&
    String(row.filing_due_days ?? '').trim() === '' &&
    !String(row.filing_clock_lookup_value_id ?? '').trim() &&
    String(row.decision_due_days ?? '').trim() === '' &&
    !String(row.legal_basis ?? '').trim()
  );
}

// ─── Lookup Options (`hr_pms-v9.sql` §14.0.1) ────────────────────────────────
export const consequenceTypeOptions: Array<{ value: ConsequenceType; label: string }> = [
  { value: 'recognition', label: 'Recognition' },
  { value: 'bonus', label: 'Bonus' },
  { value: 'step_increment', label: 'Step Increment' },
  { value: 'merit_increase', label: 'Merit Increase' },
  { value: 'promotion_eligibility', label: 'Promotion Eligibility' },
  { value: 'capacity_building', label: 'Capacity Building' },
  { value: 'improvement_plan', label: 'Improvement Plan' },
  { value: 'warning', label: 'Warning' },
  { value: 'demotion', label: 'Demotion' },
  { value: 'dismissal', label: 'Dismissal' },
  { value: 'none', label: 'None' }
];

export const topPerformerScopeOptions: Array<{ value: TopPerformerScope; label: string }> = [
  { value: 'team', label: 'Team' },
  { value: 'organization_unit', label: 'Organization Unit' },
  { value: 'entity', label: 'Entity' }
];

export const rankingBasisOptions: Array<{ value: RankingBasis; label: string }> = [
  { value: 'total', label: 'Total Score' },
  { value: 'plan_achievement', label: 'Plan Achievement' },
  { value: 'criteria_rating', label: 'Criteria Rating' }
];

export const evaluatorSourceOptions: Array<{ value: EvaluatorSource; label: string }> = [
  { value: 'system', label: 'System' },
  { value: 'supervisor', label: 'Supervisor' },
  { value: 'committee', label: 'Committee' },
  { value: 'team', label: 'Team' },
  { value: 'self', label: 'Self' },
  { value: 'peer', label: 'Peer' },
  { value: 'subordinate', label: 'Subordinate' },
  { value: 'stakeholder', label: 'Stakeholder' },
  { value: 'external', label: 'External' }
];

export const appealStageOptions: Array<{ value: AppealStage; label: string }> = [
  { value: 'supervisor', label: 'Supervisor' },
  { value: 'next_level_head', label: 'Next-Level Head' },
  { value: 'grievance_committee', label: 'Grievance Committee' },
  { value: 'external_tribunal', label: 'External Tribunal' }
];

export const appealFilingClockOptions: Array<{ value: AppealFilingClock; label: string }> = [
  { value: 'subject_signature', label: 'Subject signature' },
  { value: 'result_announcement', label: 'Result announcement' }
];

export function getConsequenceTypeLabel(val: ConsequenceType | '' | null | undefined): string {
  if (!val) return '—';
  return consequenceTypeOptions.find((o) => o.value === val)?.label ?? val;
}

export function getTopPerformerScopeLabel(val: TopPerformerScope | '' | null | undefined): string {
  if (!val) return '—';
  return topPerformerScopeOptions.find((o) => o.value === val)?.label ?? val;
}

export function getRankingBasisLabel(val: RankingBasis | '' | null | undefined): string {
  if (!val) return '—';
  return rankingBasisOptions.find((o) => o.value === val)?.label ?? val;
}

export function getNominatorSourceDisplay(val: EvaluatorSource | '' | null | undefined): string {
  if (!val) return 'System ranked';
  return evaluatorSourceOptions.find((o) => o.value === val)?.label ?? val;
}

export function getAppealStageLabel(val: AppealStage | '' | null | undefined): string {
  if (!val) return '—';
  return appealStageOptions.find((o) => o.value === val)?.label ?? val;
}

export function getFilingClockDisplay(val: AppealFilingClock | '' | null | undefined): string {
  if (!val) return 'Subject signature';
  return appealFilingClockOptions.find((o) => o.value === val)?.label ?? val;
}

/**
 * Strictly filters `RatingLevel` picker options to bands belonging to the
 * selected framework's `RatingLevelSet`s (`set.performance_framework_id === frameworkId`).
 */
export function getFrameworkRatingLevelOptions(
  frameworkId: number | null | undefined
): Array<{ value: string; label: string; code: string; name: string; setCode: string }> {
  if (!frameworkId) return [];
  const sets = ratingLevelSetsStore.value.filter(
    (s) => s.performance_framework_id === frameworkId && s.state === 'active'
  );
  const setById = new Map(sets.map((s) => [s.id, s]));
  const levels = ratingLevelsStore.value
    .filter((l) => setById.has(l.rating_level_set_id) && l.state === 'active')
    .sort((a, b) => {
      if (a.rating_level_set_id !== b.rating_level_set_id) {
        return a.rating_level_set_id - b.rating_level_set_id;
      }
      return a.order - b.order;
    });

  return levels.map((lvl) => {
    const parentSet = setById.get(lvl.rating_level_set_id)!;
    return {
      value: String(lvl.id),
      label:
        sets.length > 1
          ? `${lvl.name} (${lvl.code} · ${parentSet.code})`
          : `${lvl.name} (${lvl.code})`,
      code: lvl.code,
      name: lvl.name,
      setCode: parentSet.code
    };
  });
}

export function resolveRatingLevelById(
  levelId: number | string | null | undefined
): RatingLevelRecord | null {
  const num = Number(levelId);
  if (!Number.isFinite(num) || num <= 0) return null;
  return ratingLevelsStore.value.find((l) => l.id === num) ?? null;
}

/**
 * Plain-language consequence rule preview:
 * e.g., `"LOW × 2 in a row (after closed PIP) → Auto-draft: Demotion"`
 */
export function buildConsequencePreviewText(input: {
  rating_level_id: number | string | null | undefined;
  consecutive_count: number | string | null | undefined;
  requires_prior_capacity_building: boolean;
  consequence_type_lookup_value_id: ConsequenceType | '' | null | undefined;
  is_automatic: boolean;
}): string {
  const lvl = resolveRatingLevelById(input.rating_level_id);
  const rawCount = String(input.consecutive_count ?? '').trim();
  const count = rawCount === '' ? NaN : Number(rawCount);
  const consLabel = getConsequenceTypeLabel(input.consequence_type_lookup_value_id);
  if (!lvl || !Number.isFinite(count) || count < 1 || !input.consequence_type_lookup_value_id) {
    return '—';
  }
  const streakPart = count > 1 ? `${lvl.code} × ${count} in a row` : `${lvl.code} × 1`;
  const pipPart = input.requires_prior_capacity_building ? ' (after closed PIP)' : '';
  const modePart = input.is_automatic ? 'Auto-draft' : 'Manual';
  return `${streakPart}${pipPart} → ${modePart}: ${consLabel}`;
}

export function buildTopPerformerSummaryText(input: {
  winners_per_scope: number | string | null | undefined;
  nominator_source_lookup_value_id: EvaluatorSource | '' | null | undefined;
  ranking_basis_lookup_value_id: RankingBasis | '' | null | undefined;
}): string {
  const rawWinners = String(input.winners_per_scope ?? '').trim();
  const numWinners = rawWinners === '' || input.winners_per_scope === null ? null : Number(rawWinners);
  const winnersLabel =
    numWinners !== null && Number.isFinite(numWinners) && numWinners > 0
      ? `${numWinners} ${numWinners === 1 ? 'winner' : 'winners'}`
      : 'All qualifying';
  const nominatorLabel = getNominatorSourceDisplay(input.nominator_source_lookup_value_id);
  const basisLabel = input.ranking_basis_lookup_value_id
    ? getRankingBasisLabel(input.ranking_basis_lookup_value_id)
    : 'Unset basis';
  return `${winnersLabel} · ${nominatorLabel} · ${basisLabel}`;
}

// ═════════════════════════════════════════════════════════════════════════════
// 1. `PerformanceConsequenceRule [LINE]` Seed Store (`hr_pms-v9.sql` L856–862)
// ═════════════════════════════════════════════════════════════════════════════
export const consequenceRulesStore = ref<PerformanceConsequenceRuleRecord[]>([
  // ET_DIRECTIVE_404 (editable platform seed, framework_id = 7; RatingLevels 24..28)
  {
    id: 1,
    uuid: 'pcr-et404-reward',
    performance_framework_id: 7,
    code: 'ET404_REWARD',
    name: 'Directive 404 Recognition',
    rating_level_id: 26, // MEDIUM
    consecutive_count: 1,
    requires_prior_capacity_building: false,
    consequence_type_lookup_value_id: 'recognition',
    description: 'Directive 404 recognition eligibility upon reaching Medium or higher.',
    is_automatic: true,
    state: 'active'
  },
  {
    id: 2,
    uuid: 'pcr-et404-capacity',
    performance_framework_id: 7,
    code: 'ET404_CAPACITY',
    name: 'Capacity Building Plan',
    rating_level_id: 27, // LOW
    consecutive_count: 1,
    requires_prior_capacity_building: false,
    consequence_type_lookup_value_id: 'capacity_building',
    description: 'Mandatory coaching and capacity-building support after first Low appraisal.',
    is_automatic: true,
    state: 'active'
  },
  {
    id: 3,
    uuid: 'pcr-et404-demote',
    performance_framework_id: 7,
    code: 'ET404_DEMOTE',
    name: 'Repeated Low Demotion',
    rating_level_id: 27, // LOW
    consecutive_count: 2,
    requires_prior_capacity_building: true,
    consequence_type_lookup_value_id: 'demotion',
    description: 'Two consecutive Low results following a closed improvement plan propose demotion.',
    is_automatic: true,
    state: 'active'
  },
  {
    id: 4,
    uuid: 'pcr-et404-dismiss',
    performance_framework_id: 7,
    code: 'ET404_DISMISS',
    name: 'Sustained Very Low Dismissal',
    rating_level_id: 28, // VERY_LOW
    consecutive_count: 3,
    requires_prior_capacity_building: true,
    consequence_type_lookup_value_id: 'dismissal',
    description: 'Three consecutive Very Low evaluations after prior capacity building propose dismissal.',
    is_automatic: true,
    state: 'active'
  },

  // FTB_404 (locked tenant clone, framework_id = 1; RatingLevels 1..5)
  {
    id: 5,
    uuid: 'pcr-ftb404-reward',
    performance_framework_id: 1,
    code: 'ET404_REWARD',
    name: 'Directive 404 Recognition',
    rating_level_id: 3, // MEDIUM
    consecutive_count: 1,
    requires_prior_capacity_building: false,
    consequence_type_lookup_value_id: 'recognition',
    description: 'Recognition upon reaching Medium or higher.',
    is_automatic: true,
    state: 'active'
  },
  {
    id: 6,
    uuid: 'pcr-ftb404-demote',
    performance_framework_id: 1,
    code: 'ET404_DEMOTE',
    name: 'Repeated Low Demotion',
    rating_level_id: 4, // LOW
    consecutive_count: 2,
    requires_prior_capacity_building: true,
    consequence_type_lookup_value_id: 'demotion',
    description: 'Two consecutive Low results after closed PIP propose demotion.',
    is_automatic: true,
    state: 'active'
  },

  // CORPORATE_BSC (framework_id = 2; RatingLevel 11 = EXCEEDS)
  {
    id: 8,
    uuid: 'pcr-bsc-merit',
    performance_framework_id: 2,
    code: 'BSC_MERIT',
    name: 'Annual Merit Increase',
    rating_level_id: 11, // EXCEEDS
    consecutive_count: 1,
    requires_prior_capacity_building: false,
    consequence_type_lookup_value_id: 'merit_increase',
    description: 'Qualifies Exceeds and Exceptional performers for annual HR merit review.',
    is_automatic: true,
    state: 'active'
  },

  // DIMENSIONAL_BSC v1 (locked prior version, framework_id = 5; RatingLevel 35 = UNSATISFACTORY)
  {
    id: 9,
    uuid: 'pcr-dim-v1-pip',
    performance_framework_id: 5,
    code: 'DIM_V1_PIP',
    name: 'Dimensional Improvement Plan',
    rating_level_id: 35, // UNSATISFACTORY
    consecutive_count: 1,
    requires_prior_capacity_building: false,
    consequence_type_lookup_value_id: 'improvement_plan',
    description: 'Frozen v1 consequence rule initiating a formal improvement plan.',
    is_automatic: true,
    state: 'active'
  }
]);

// ═════════════════════════════════════════════════════════════════════════════
// 2. `TopPerformerRule [LINE]` Seed Store (`hr_pms-v9.sql` L882–888)
// ═════════════════════════════════════════════════════════════════════════════
export const topPerformerRulesStore = ref<TopPerformerRuleRecord[]>([
  // ET_DIRECTIVE_404 (editable platform seed, framework_id = 7)
  {
    id: 1,
    uuid: 'tpr-et404-monthly',
    performance_framework_id: 7,
    code: 'MONTHLY_BEST',
    name: 'Monthly Best Performer',
    period_type_lookup_value_id: 'month',
    scope_lookup_value_id: 'organization_unit',
    ranking_basis_lookup_value_id: 'total',
    winners_per_scope: 1,
    min_rating_level_id: 25, // HIGH
    nominator_source_lookup_value_id: null, // System ranked
    consequence_type_lookup_value_id: 'recognition',
    order: 1,
    state: 'active'
  },
  {
    id: 2,
    uuid: 'tpr-et404-frontrunner',
    performance_framework_id: 7,
    code: 'FRONT_RUNNER',
    name: 'Half-Year Front Runner',
    period_type_lookup_value_id: 'half_year',
    scope_lookup_value_id: 'entity',
    ranking_basis_lookup_value_id: 'total',
    winners_per_scope: null, // All qualifying
    min_rating_level_id: 24, // VERY_HIGH
    nominator_source_lookup_value_id: null, // System ranked
    consequence_type_lookup_value_id: 'recognition',
    order: 2,
    state: 'active'
  },

  // DIMENSIONAL_BSC v2 (editable, framework_id = 6)
  {
    id: 3,
    uuid: 'tpr-dim-v2-task',
    performance_framework_id: 6,
    code: 'BEST_TASK',
    name: 'Best Task Achievement',
    period_type_lookup_value_id: 'half_year',
    scope_lookup_value_id: 'organization_unit',
    ranking_basis_lookup_value_id: 'plan_achievement',
    winners_per_scope: 3,
    min_rating_level_id: 29, // DISTINGUISHED
    nominator_source_lookup_value_id: null,
    consequence_type_lookup_value_id: 'recognition',
    order: 1,
    state: 'active'
  },
  {
    id: 4,
    uuid: 'tpr-dim-v2-behaviour',
    performance_framework_id: 6,
    code: 'BEST_BEHAVIOUR',
    name: 'Best Behavioural Role Model',
    period_type_lookup_value_id: 'half_year',
    scope_lookup_value_id: 'organization_unit',
    ranking_basis_lookup_value_id: 'criteria_rating',
    winners_per_scope: 3,
    min_rating_level_id: 29, // DISTINGUISHED
    nominator_source_lookup_value_id: null,
    consequence_type_lookup_value_id: 'recognition',
    order: 2,
    state: 'active'
  },

  // CORPORATE_BSC (framework_id = 2)
  {
    id: 5,
    uuid: 'tpr-bsc-eom',
    performance_framework_id: 2,
    code: 'EMPLOYEE_OF_MONTH',
    name: 'Employee of the Month',
    period_type_lookup_value_id: 'month',
    scope_lookup_value_id: 'organization_unit',
    ranking_basis_lookup_value_id: 'total',
    winners_per_scope: 1,
    min_rating_level_id: 11, // EXCEEDS
    nominator_source_lookup_value_id: null,
    consequence_type_lookup_value_id: 'bonus',
    order: 1,
    state: 'active'
  },

  // DIMENSIONAL_BSC v1 (locked prior version, framework_id = 5)
  {
    id: 6,
    uuid: 'tpr-dim-v1-task',
    performance_framework_id: 5,
    code: 'BEST_TASK',
    name: 'Best Task Achievement',
    period_type_lookup_value_id: 'half_year',
    scope_lookup_value_id: 'organization_unit',
    ranking_basis_lookup_value_id: 'plan_achievement',
    winners_per_scope: 3,
    min_rating_level_id: 33, // DISTINGUISHED (v1)
    nominator_source_lookup_value_id: null,
    consequence_type_lookup_value_id: 'recognition',
    order: 1,
    state: 'active'
  },
  {
    id: 7,
    uuid: 'tpr-dim-v1-behaviour',
    performance_framework_id: 5,
    code: 'BEST_BEHAVIOUR',
    name: 'Best Behavioural Role Model',
    period_type_lookup_value_id: 'half_year',
    scope_lookup_value_id: 'organization_unit',
    ranking_basis_lookup_value_id: 'criteria_rating',
    winners_per_scope: 3,
    min_rating_level_id: 33,
    nominator_source_lookup_value_id: null,
    consequence_type_lookup_value_id: 'recognition',
    order: 2,
    state: 'active'
  }
]);

// ═════════════════════════════════════════════════════════════════════════════
// 3. `AppealStageRule [LINE]` Seed Store (`hr_pms-v9.sql` L905–911)
// ═════════════════════════════════════════════════════════════════════════════
export const appealStageRulesStore = ref<AppealStageRuleRecord[]>([
  // ET_DIRECTIVE_404 (editable platform seed, framework_id = 7)
  {
    id: 1,
    uuid: 'asr-et404-1',
    performance_framework_id: 7,
    stage_lookup_value_id: 'supervisor',
    order: 1,
    filing_due_days: null,
    filing_clock_lookup_value_id: null, // Subject signature
    decision_due_days: null,
    legal_basis: 'Directive 404/2013 art. 12.1',
    state: 'active'
  },
  {
    id: 2,
    uuid: 'asr-et404-2',
    performance_framework_id: 7,
    stage_lookup_value_id: 'grievance_committee',
    order: 2,
    filing_due_days: null,
    filing_clock_lookup_value_id: null,
    decision_due_days: null,
    legal_basis: 'Proc. 1064/2010 art. 77/5',
    state: 'active'
  },
  {
    id: 3,
    uuid: 'asr-et404-3',
    performance_framework_id: 7,
    stage_lookup_value_id: 'external_tribunal',
    order: 3,
    filing_due_days: null,
    filing_clock_lookup_value_id: null,
    decision_due_days: null,
    legal_basis: 'Reg. 77/94 art. 35.1',
    state: 'active'
  },

  // CORPORATE_BSC (framework_id = 2)
  {
    id: 4,
    uuid: 'asr-bsc-1',
    performance_framework_id: 2,
    stage_lookup_value_id: 'supervisor',
    order: 1,
    filing_due_days: 10,
    filing_clock_lookup_value_id: null, // Subject signature
    decision_due_days: 5,
    legal_basis: 'Company grievance policy s.4',
    state: 'active'
  },
  {
    id: 5,
    uuid: 'asr-bsc-2',
    performance_framework_id: 2,
    stage_lookup_value_id: 'grievance_committee',
    order: 2,
    filing_due_days: 10,
    filing_clock_lookup_value_id: null,
    decision_due_days: 20,
    legal_basis: 'Company grievance policy s.5',
    state: 'active'
  },

  // DIMENSIONAL_BSC v1 (locked prior version, framework_id = 5)
  {
    id: 6,
    uuid: 'asr-dim-v1-1',
    performance_framework_id: 5,
    stage_lookup_value_id: 'supervisor',
    order: 1,
    filing_due_days: 7,
    filing_clock_lookup_value_id: null,
    decision_due_days: 5,
    legal_basis: 'Dimensional appraisal handbook s.8.1',
    state: 'active'
  },
  {
    id: 7,
    uuid: 'asr-dim-v1-2',
    performance_framework_id: 5,
    stage_lookup_value_id: 'grievance_committee',
    order: 2,
    filing_due_days: 10,
    filing_clock_lookup_value_id: null,
    decision_due_days: 15,
    legal_basis: 'Dimensional appraisal handbook s.8.2',
    state: 'active'
  }
]);

export function getFrameworkConsequenceRules(
  frameworkId: number
): PerformanceConsequenceRuleRecord[] {
  return consequenceRulesStore.value.filter(
    (r) => r.performance_framework_id === frameworkId
  );
}

export function getFrameworkTopPerformerRules(
  frameworkId: number
): TopPerformerRuleRecord[] {
  return topPerformerRulesStore.value
    .filter((r) => r.performance_framework_id === frameworkId)
    .sort((a, b) => a.order - b.order);
}

export function getFrameworkAppealStageRules(
  frameworkId: number
): AppealStageRuleRecord[] {
  return appealStageRulesStore.value
    .filter((r) => r.performance_framework_id === frameworkId)
    .sort((a, b) => a.order - b.order);
}

export function getFrameworkOutcomeRulesTotalCount(frameworkId: number): number {
  return (
    getFrameworkConsequenceRules(frameworkId).length +
    getFrameworkTopPerformerRules(frameworkId).length +
    getFrameworkAppealStageRules(frameworkId).length
  );
}

/**
 * Tracks framework versions that own an Outcome Rules configuration entry on `/pms/outcome-rules`
 * (seeded automatically with frameworks 1, 2, 5, 6, 7 that own SQL outcome rules).
 */
export const configuredOutcomeFrameworkIdsStore = ref<number[]>([7, 6, 5, 2, 1]);

export function hasOutcomeRuleConfiguration(frameworkId: number | null | undefined): boolean {
  if (!frameworkId) return false;
  return (
    configuredOutcomeFrameworkIdsStore.value.includes(frameworkId) ||
    getFrameworkOutcomeRulesTotalCount(frameworkId) > 0
  );
}

export function registerOutcomeRuleConfiguration(frameworkId: number): void {
  if (!configuredOutcomeFrameworkIdsStore.value.includes(frameworkId)) {
    configuredOutcomeFrameworkIdsStore.value = [
      frameworkId,
      ...configuredOutcomeFrameworkIdsStore.value
    ];
  }
}

export function removeOutcomeRuleConfiguration(frameworkId: number): void {
  configuredOutcomeFrameworkIdsStore.value = configuredOutcomeFrameworkIdsStore.value.filter(
    (id) => id !== frameworkId
  );
  consequenceRulesStore.value = consequenceRulesStore.value.filter(
    (c) => c.performance_framework_id !== frameworkId
  );
  topPerformerRulesStore.value = topPerformerRulesStore.value.filter(
    (t) => t.performance_framework_id !== frameworkId
  );
  appealStageRulesStore.value = appealStageRulesStore.value.filter(
    (a) => a.performance_framework_id !== frameworkId
  );
}

export function nextConsequenceRuleId(): number {
  return consequenceRulesStore.value.reduce((acc, r) => Math.max(acc, r.id), 0) + 1;
}

export function nextTopPerformerRuleId(): number {
  return topPerformerRulesStore.value.reduce((acc, r) => Math.max(acc, r.id), 0) + 1;
}

export function nextAppealStageRuleId(): number {
  return appealStageRulesStore.value.reduce((acc, r) => Math.max(acc, r.id), 0) + 1;
}

export { periodTypeOptions, getPeriodTypeLabel };
export type { PerformancePeriodType };
