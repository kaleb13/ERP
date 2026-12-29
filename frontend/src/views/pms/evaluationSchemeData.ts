import { ref } from 'vue';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import {
  performanceFrameworksStore,
  pmsEntitiesCatalog,
  getEntityById,
  periodTypeOptions,
  getPeriodTypeLabel,
  isFrameworkVersionLocked,
  type PerformancePeriodType
} from './performanceFrameworkData';
import {
  ratingLevelSetsStore
} from './ratingLevelSetData';
import {
  isPickableReferenceRecord,
  lookupValueStatusOptions,
  getShareStatusLabel,
  getShareStatusBadgeColor,
  type LookupValueStatus,
  type LocalizedJsonb
} from './ratingScaleData';
import {
  evaluatorSourceOptions,
  type EvaluatorSource
} from './outcomeRulesData';
import {
  evaluationCriteriaSetsStore,
  type EvaluationCriteriaUse
} from './evaluationCriteriaSetData';
import {
  orderParentChildRows,
  hasChildHierarchyRows,
  computeTwoLevelEffectiveShare
} from '../../components/common/tables/hierarchyRows';

// ═════════════════════════════════════════════════════════════════════════════
// HR SECTION 14.1 — EVALUATION SCHEMES (`EvaluationScheme` [REF] &
// `EvaluationSchemeComponent` [LINE])
// Authoritative SQL: PMS/hr_pms-v9.sql (lines 155–169, 782–841)
// ═════════════════════════════════════════════════════════════════════════════

export type EvaluationSubject =
  | 'organisation'
  | 'organization_unit'
  | 'unit_leader'
  | 'employee'
  | 'initiative'
  | 'team'
  | 'committee'
  | 'strategic_theme';

export type EvaluationComponentType =
  | 'plan_achievement'
  | 'criteria_rating'
  | 'unit_result'
  | 'stakeholder_rating'
  | 'survey_result';

export type ComponentMissingRule = 'block' | 'redistribute' | 'score_zero';

export interface EvaluationSchemeRecord {
  id: number;
  uuid: string;
  performance_framework_id: number;
  code: string;
  name: string;
  name_i18n?: LocalizedJsonb;
  subject_lookup_value_id: EvaluationSubject;
  entity_id: number | null;
  is_default: boolean;
  requires_subject_signature: boolean;
  evaluation_period_type_lookup_value_id: PerformancePeriodType | null;
  rating_level_set_id: number | null;
  status_lookup_value_id: LookupValueStatus;
  user_id: number;
  state: 'active' | 'inactive';
}

export interface EvaluationSchemeComponentRecord {
  id: number;
  uuid: string;
  evaluation_scheme_id: number;
  parent_id: number | null;
  component_type_lookup_value_id: EvaluationComponentType;
  evaluator_source_lookup_value_id: EvaluatorSource;
  evaluation_criteria_set_id: number | null;
  weight_percent: number;
  min_evaluators: number | null;
  is_anonymous: boolean;
  missing_rule_lookup_value_id: ComponentMissingRule;
  order: number;
  state: 'active' | 'inactive';
}

export interface SchemeComponentDraftRow {
  id: number;
  uuid?: string;
  parent_id: string;
  component_type_lookup_value_id: EvaluationComponentType | '';
  evaluator_source_lookup_value_id: EvaluatorSource | '';
  evaluation_criteria_set_id: string;
  weight_percent: string | number;
  min_evaluators: string | number;
  is_anonymous: boolean;
  missing_rule_lookup_value_id: ComponentMissingRule;
  state: 'active' | 'inactive';
  effective_share_summary: string;
  rater_policy_summary: string;
}

export function createDefaultSchemeComponentDraftRow(parentId = ''): SchemeComponentDraftRow {
  return {
    id: Date.now() + Math.random(),
    parent_id: parentId,
    component_type_lookup_value_id: '',
    evaluator_source_lookup_value_id: '',
    evaluation_criteria_set_id: '',
    weight_percent: '',
    min_evaluators: '',
    is_anonymous: false,
    missing_rule_lookup_value_id: 'block',
    state: 'active',
    effective_share_summary: '—',
    rater_policy_summary: 'Block if missing'
  };
}

export function isSchemeComponentDraftBlank(row: SchemeComponentDraftRow): boolean {
  return (
    !String(row.component_type_lookup_value_id ?? '').trim() &&
    !String(row.evaluator_source_lookup_value_id ?? '').trim() &&
    !String(row.evaluation_criteria_set_id ?? '').trim() &&
    String(row.weight_percent ?? '').trim() === '' &&
    String(row.min_evaluators ?? '').trim() === ''
  );
}

export const evaluationSubjectOptions: Array<{ value: EvaluationSubject; label: string }> = [
  { value: 'organisation', label: 'Organisation' },
  { value: 'organization_unit', label: 'Organization Unit' },
  { value: 'unit_leader', label: 'Unit Leader' },
  { value: 'employee', label: 'Employee' },
  { value: 'team', label: 'Team' },
  { value: 'committee', label: 'Committee' },
  { value: 'initiative', label: 'Initiative' },
  { value: 'strategic_theme', label: 'Strategic Theme' }
];

export const evaluationComponentTypeOptions: Array<{
  value: EvaluationComponentType;
  label: string;
}> = [
  { value: 'plan_achievement', label: 'Plan Achievement' },
  { value: 'criteria_rating', label: 'Criteria Rating' },
  { value: 'unit_result', label: 'Unit Result' },
  { value: 'stakeholder_rating', label: 'Stakeholder Rating' },
  { value: 'survey_result', label: 'Survey Result' }
];

export const componentMissingRuleOptions: Array<{
  value: ComponentMissingRule;
  label: string;
}> = [
  { value: 'block', label: 'Block Finalization' },
  { value: 'redistribute', label: 'Redistribute Weight' },
  { value: 'score_zero', label: 'Score Zero' }
];

/**
 * Per hr_pms-v9.sql (line 825):
 * "evaluation_criteria_set_id is required for criteria_rating, stakeholder_rating and survey_result"
 */
export function componentTypeRequiresCriteriaSet(
  compType: EvaluationComponentType | '' | null | undefined
): boolean {
  return (
    compType === 'criteria_rating' ||
    compType === 'stakeholder_rating' ||
    compType === 'survey_result'
  );
}

/**
 * Per hr_pms-v9.sql (lines 793, 802–806, 3343 `APPRAISAL_SUBJECT: employee | unit_leader`):
 * Personal subject signature (`Appraisal.employee_signed_at` — agree or disagree with reason)
 * applies only to person subjects (`employee` and `unit_leader`). Institutional/team/initiative
 * subjects evaluate via `ScorecardEvaluation` rather than personal `Appraisal`.
 */
export function subjectSupportsPersonalSignature(
  subject: EvaluationSubject | '' | null | undefined
): boolean {
  return subject === 'employee' || subject === 'unit_leader';
}

/**
 * System-computed slices (`evaluator_source === 'system'`) read directly from scorecard/unit
 * figures and have no human rater pool (`min_evaluators = NULL`, `is_anonymous = false`).
 */
export function evaluatorSourceUsesHumanRaters(
  source: EvaluatorSource | '' | null | undefined
): boolean {
  return Boolean(source) && source !== 'system';
}

/**
 * Only multi-person or external rater pools (`peer`, `subordinate`, `stakeholder`, `committee`,
 * `team`, `external`) can conceal individual rater identities from the subject (`is_anonymous = true`).
 * `system`, `self`, and single immediate `supervisor` cannot be anonymous.
 */
export function evaluatorSourceAllowsAnonymity(
  source: EvaluatorSource | '' | null | undefined
): boolean {
  return (
    Boolean(source) &&
    source !== 'system' &&
    source !== 'self' &&
    source !== 'supervisor'
  );
}

/**
 * The default scheme a new default would replace. Defaults are scoped by owner: one per
 * framework + subject + `entity_id`, so an entity's own default never clears the platform seed's.
 */
export function getExistingDefaultSchemeForSubject(
  frameworkId: number | string | null | undefined,
  subject: EvaluationSubject | '' | null | undefined,
  excludeSchemeId?: number | null,
  entityId?: number | string | null
): EvaluationSchemeRecord | null {
  const numFw = Number(frameworkId);
  if (!Number.isFinite(numFw) || numFw <= 0 || !subject) return null;
  const ownerId = entityId === undefined || entityId === null || entityId === '' ? null : Number(entityId);
  return (
    evaluationSchemesStore.value.find(
      (s) =>
        s.performance_framework_id === numFw &&
        s.subject_lookup_value_id === subject &&
        s.entity_id === ownerId &&
        s.is_default &&
        s.state === 'active' &&
        s.id !== excludeSchemeId
    ) ?? null
  );
}

export function getEvaluationSubjectLabel(subj: EvaluationSubject): string {
  return evaluationSubjectOptions.find((o) => o.value === subj)?.label ?? subj;
}

export function getEvaluationSubjectBadgeColor(subj: EvaluationSubject): BadgeColor {
  switch (subj) {
    case 'organisation':
      return 'indigo';
    case 'organization_unit':
      return 'primary';
    case 'unit_leader':
      return 'purple';
    case 'employee':
      return 'blue';
    case 'team':
    case 'committee':
      return 'success';
    default:
      return 'warning';
  }
}

export function getComponentTypeLabel(
  compType: EvaluationComponentType | '' | null | undefined
): string {
  if (!compType) return '—';
  return evaluationComponentTypeOptions.find((o) => o.value === compType)?.label ?? compType;
}

export function getEvaluatorSourceLabel(
  src: EvaluatorSource | '' | null | undefined
): string {
  if (!src) return '—';
  return evaluatorSourceOptions.find((o) => o.value === src)?.label ?? src;
}

export function getMissingRuleLabel(rule: ComponentMissingRule | '' | null | undefined): string {
  if (!rule) return 'Block Finalization';
  return componentMissingRuleOptions.find((o) => o.value === rule)?.label ?? rule;
}

export function getSchemeFrameworkRecord(frameworkId: number | null | undefined) {
  if (!frameworkId) return null;
  return performanceFrameworksStore.value.find((f) => f.id === frameworkId) ?? null;
}

export function getSchemeFrameworkDisplay(frameworkId: number): string {
  const fw = getSchemeFrameworkRecord(frameworkId);
  return fw ? `${fw.name} (v${fw.version})` : `Framework #${frameworkId}`;
}

export function getSchemeFrameworkScoreMax(frameworkId: number | string | null | undefined): number {
  const fw = getSchemeFrameworkRecord(Number(frameworkId));
  return fw ? fw.score_max : 100;
}

export function getSchemePeriodDisplay(
  periodType: PerformancePeriodType | null,
  frameworkId?: number | string | null
): string {
  if (!periodType) {
    const fw = getSchemeFrameworkRecord(Number(frameworkId));
    if (fw) {
      return `Framework default (${getPeriodTypeLabel(fw.evaluation_period_type_lookup_value_id)})`;
    }
    return 'Framework default';
  }
  return getPeriodTypeLabel(periodType);
}

export function getSchemeRatingLevelSetDisplay(
  setId: number | null,
  frameworkId?: number | string | null
): string {
  if (setId === null) {
    const numFw = Number(frameworkId);
    if (Number.isFinite(numFw) && numFw > 0) {
      const defSet = ratingLevelSetsStore.value.find(
        (r) => r.performance_framework_id === numFw && r.is_default && r.state === 'active'
      );
      if (defSet) {
        return `Framework default band set (${defSet.code})`;
      }
    }
    return 'Framework default band set';
  }
  const s = ratingLevelSetsStore.value.find((r) => r.id === setId);
  return s ? `${s.name} (${s.code})` : `Set #${setId}`;
}

export function getSchemeScopeLabel(entityId: number | null): string {
  if (entityId === null) return 'Platform Seed';
  return getEntityById(entityId)?.name ?? `Entity #${entityId}`;
}

export function isEvaluationSchemeLocked(scheme: EvaluationSchemeRecord | null | undefined): boolean {
  if (!scheme) return false;
  return isFrameworkVersionLocked(getSchemeFrameworkRecord(scheme.performance_framework_id));
}

export function getFrameworkScopedRatingLevelSetOptions(
  frameworkId: number | string | null | undefined,
  entityId?: number | string | null,
  preserveSetId?: number | string | null
): Array<{ value: string; label: string }> {
  const numFw = Number(frameworkId);
  if (!Number.isFinite(numFw) || numFw <= 0) return [];
  const keepNum = Number(preserveSetId);
  return ratingLevelSetsStore.value
    .filter(
      (s) =>
        s.performance_framework_id === numFw &&
        (isPickableReferenceRecord(s, entityId) ||
          (Number.isFinite(keepNum) && keepNum > 0 && s.id === keepNum))
    )
    .map((s) => ({
      value: String(s.id),
      label: `${s.name} (${s.code})${s.is_default ? ' · Default' : ''}`
    }));
}

export function getAllowedCriteriaUsesForComponentType(
  compType: EvaluationComponentType | '' | null | undefined
): EvaluationCriteriaUse[] {
  switch (compType) {
    case 'stakeholder_rating':
      return ['stakeholder', 'customer_satisfaction'];
    case 'survey_result':
      return [
        'customer_satisfaction',
        'employee_survey',
        'system_effectiveness',
        'stakeholder'
      ];
    case 'criteria_rating':
      return [
        'employee_behaviour',
        'leadership',
        'stakeholder',
        'organisation_assessment',
        'readiness'
      ];
    default:
      return [];
  }
}

/**
 * Criteria sets a scheme component may rate. Same entity + status rule as the Performance Survey
 * picker (`isPickableReferenceRecord`), so a rejected or out-of-entity set cannot be picked.
 * `preserveSetIds` keeps sets already saved on the scheme visible so an edit never drops them.
 */
export function getCompatibleCriteriaSetOptions(
  frameworkId: number | string | null | undefined,
  compType?: EvaluationComponentType | '' | null,
  entityId?: number | string | null,
  preserveSetIds?: Array<number | string>
): Array<{ value: string; label: string; code: string }> {
  const numFw = Number(frameworkId);
  const allowedUses = compType
    ? new Set<EvaluationCriteriaUse>(getAllowedCriteriaUsesForComponentType(compType))
    : null;
  const keep = new Set((preserveSetIds ?? []).map((id) => Number(id)).filter((n) => n > 0));

  return evaluationCriteriaSetsStore.value
    .filter(
      (s) =>
        (isPickableReferenceRecord(s, entityId) || keep.has(s.id)) &&
        (s.performance_framework_id === null ||
          !Number.isFinite(numFw) ||
          numFw <= 0 ||
          s.performance_framework_id === numFw) &&
        (!allowedUses || allowedUses.size === 0 || allowedUses.has(s.use_lookup_value_id))
    )
    .map((s) => ({
      value: String(s.id),
      label: `${s.name} (${s.code})`,
      code: s.code
    }));
}

export function getCriteriaSetCodeById(setId: number | string | null | undefined): string {
  const num = Number(setId);
  if (!Number.isFinite(num) || num <= 0) return '—';
  return evaluationCriteriaSetsStore.value.find((s) => s.id === num)?.code ?? `SET_${num}`;
}

// ─── Seed `EvaluationScheme` Rows (`hr_pms-v9.sql` L798–806 + `AAU_EMPLOYEE`) ─
export const evaluationSchemesStore = ref<EvaluationSchemeRecord[]>([
  {
    id: 1,
    uuid: 'es-et404-institution',
    performance_framework_id: 7, // ET_DIRECTIVE_404 (editable platform seed)
    code: 'ET404_INSTITUTION',
    name: 'Directive 404 Institution Scheme',
    subject_lookup_value_id: 'organisation',
    entity_id: null,
    is_default: true,
    requires_subject_signature: false,
    evaluation_period_type_lookup_value_id: 'half_year',
    rating_level_set_id: null, // Framework default
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 'active'
  },
  {
    id: 2,
    uuid: 'es-et404-process',
    performance_framework_id: 7, // ET_DIRECTIVE_404
    code: 'ET404_PROCESS',
    name: 'Directive 404 Work-Process Scheme',
    subject_lookup_value_id: 'organization_unit',
    entity_id: null,
    is_default: true,
    requires_subject_signature: false,
    evaluation_period_type_lookup_value_id: 'half_year',
    rating_level_set_id: null,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 'active'
  },
  {
    id: 3,
    uuid: 'es-et404-leader',
    performance_framework_id: 7, // ET_DIRECTIVE_404
    code: 'ET404_LEADER',
    name: 'Directive 404 Unit Leader Scheme',
    subject_lookup_value_id: 'unit_leader',
    entity_id: null,
    is_default: true,
    requires_subject_signature: true,
    evaluation_period_type_lookup_value_id: 'half_year',
    rating_level_set_id: 6, // ET404_SEED_STAFF
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 'active'
  },
  {
    id: 4,
    uuid: 'es-et404-employee',
    performance_framework_id: 7, // ET_DIRECTIVE_404
    code: 'ET404_EMPLOYEE',
    name: 'Directive 404 Employee Scheme',
    subject_lookup_value_id: 'employee',
    entity_id: null,
    is_default: true,
    requires_subject_signature: true,
    evaluation_period_type_lookup_value_id: 'half_year',
    rating_level_set_id: 6, // ET404_SEED_STAFF
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 'active'
  },
  {
    id: 7,
    uuid: 'es-bsc-employee-360',
    performance_framework_id: 2, // CORPORATE_BSC (locked v1)
    code: 'BSC_EMPLOYEE_360',
    name: 'Corporate BSC 360 Employee Scheme',
    subject_lookup_value_id: 'employee',
    entity_id: null,
    is_default: true,
    requires_subject_signature: true,
    evaluation_period_type_lookup_value_id: null, // Framework default
    rating_level_set_id: null, // Framework default
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 'active'
  },
  {
    id: 8,
    uuid: 'es-aau-employee',
    performance_framework_id: 6, // DIMENSIONAL_BSC (v2 editable)
    code: 'AAU_EMPLOYEE',
    name: 'Dimensional Multi-Rater Employee Scheme',
    subject_lookup_value_id: 'employee',
    entity_id: null,
    is_default: true,
    requires_subject_signature: true,
    evaluation_period_type_lookup_value_id: null,
    rating_level_set_id: 7, // DIM_V2_BANDS
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 'active'
  }
]);

// ─── Seed `EvaluationSchemeComponent` Rows (`hr_pms-v9.sql` L831–840) ─────────
export const evaluationSchemeComponentsStore = ref<EvaluationSchemeComponentRecord[]>([
  // Scheme 1: ET404_INSTITUTION (80 plan_achievement system, 20 criteria_rating stakeholder -> ET404_F18_CITIZEN_WING)
  {
    id: 1,
    uuid: 'esc-1',
    evaluation_scheme_id: 1,
    parent_id: null,
    component_type_lookup_value_id: 'plan_achievement',
    evaluator_source_lookup_value_id: 'system',
    evaluation_criteria_set_id: null,
    weight_percent: 80,
    min_evaluators: null,
    is_anonymous: false,
    missing_rule_lookup_value_id: 'block',
    order: 1,
    state: 'active'
  },
  {
    id: 2,
    uuid: 'esc-2',
    evaluation_scheme_id: 1,
    parent_id: null,
    component_type_lookup_value_id: 'criteria_rating',
    evaluator_source_lookup_value_id: 'stakeholder',
    evaluation_criteria_set_id: 3, // ET404_F18_CITIZEN_WING
    weight_percent: 20,
    min_evaluators: 5,
    is_anonymous: false,
    missing_rule_lookup_value_id: 'block',
    order: 2,
    state: 'active'
  },

  // Scheme 2: ET404_PROCESS
  {
    id: 3,
    uuid: 'esc-3',
    evaluation_scheme_id: 2,
    parent_id: null,
    component_type_lookup_value_id: 'plan_achievement',
    evaluator_source_lookup_value_id: 'system',
    evaluation_criteria_set_id: null,
    weight_percent: 85,
    min_evaluators: null,
    is_anonymous: false,
    missing_rule_lookup_value_id: 'block',
    order: 1,
    state: 'active'
  },
  {
    id: 4,
    uuid: 'esc-4',
    evaluation_scheme_id: 2,
    parent_id: null,
    component_type_lookup_value_id: 'criteria_rating',
    evaluator_source_lookup_value_id: 'stakeholder',
    evaluation_criteria_set_id: 3, // ET404_F18_CITIZEN_WING
    weight_percent: 15,
    min_evaluators: 3,
    is_anonymous: false,
    missing_rule_lookup_value_id: 'redistribute',
    order: 2,
    state: 'active'
  },

  // Scheme 3: ET404_LEADER
  {
    id: 5,
    uuid: 'esc-5',
    evaluation_scheme_id: 3,
    parent_id: null,
    component_type_lookup_value_id: 'plan_achievement',
    evaluator_source_lookup_value_id: 'supervisor',
    evaluation_criteria_set_id: null,
    weight_percent: 60,
    min_evaluators: null,
    is_anonymous: false,
    missing_rule_lookup_value_id: 'block',
    order: 1,
    state: 'active'
  },
  {
    id: 6,
    uuid: 'esc-6',
    evaluation_scheme_id: 3,
    parent_id: null,
    component_type_lookup_value_id: 'unit_result',
    evaluator_source_lookup_value_id: 'system',
    evaluation_criteria_set_id: null,
    weight_percent: 25,
    min_evaluators: null,
    is_anonymous: false,
    missing_rule_lookup_value_id: 'block',
    order: 2,
    state: 'active'
  },
  {
    id: 7,
    uuid: 'esc-7',
    evaluation_scheme_id: 3,
    parent_id: null,
    component_type_lookup_value_id: 'criteria_rating',
    evaluator_source_lookup_value_id: 'supervisor',
    evaluation_criteria_set_id: 2, // ET404_F17_LEADERSHIP
    weight_percent: 15,
    min_evaluators: 1,
    is_anonymous: false,
    missing_rule_lookup_value_id: 'block',
    order: 3,
    state: 'active'
  },

  // Scheme 4: ET404_EMPLOYEE (70 plan_achievement team, 15 committee, 10 supervisor, 5 self -> ET404_F14_BEHAVIOUR)
  {
    id: 10,
    uuid: 'esc-10',
    evaluation_scheme_id: 4,
    parent_id: null,
    component_type_lookup_value_id: 'plan_achievement',
    evaluator_source_lookup_value_id: 'team',
    evaluation_criteria_set_id: null,
    weight_percent: 70,
    min_evaluators: null,
    is_anonymous: false,
    missing_rule_lookup_value_id: 'block',
    order: 1,
    state: 'active'
  },
  {
    id: 11,
    uuid: 'esc-11',
    evaluation_scheme_id: 4,
    parent_id: null,
    component_type_lookup_value_id: 'criteria_rating',
    evaluator_source_lookup_value_id: 'committee',
    evaluation_criteria_set_id: 1, // ET404_F14_BEHAVIOUR
    weight_percent: 15,
    min_evaluators: 3,
    is_anonymous: false,
    missing_rule_lookup_value_id: 'block',
    order: 2,
    state: 'active'
  },
  {
    id: 12,
    uuid: 'esc-12',
    evaluation_scheme_id: 4,
    parent_id: null,
    component_type_lookup_value_id: 'criteria_rating',
    evaluator_source_lookup_value_id: 'supervisor',
    evaluation_criteria_set_id: 1, // ET404_F14_BEHAVIOUR
    weight_percent: 10,
    min_evaluators: 1,
    is_anonymous: false,
    missing_rule_lookup_value_id: 'block',
    order: 3,
    state: 'active'
  },
  {
    id: 13,
    uuid: 'esc-13',
    evaluation_scheme_id: 4,
    parent_id: null,
    component_type_lookup_value_id: 'criteria_rating',
    evaluator_source_lookup_value_id: 'self',
    evaluation_criteria_set_id: 1, // ET404_F14_BEHAVIOUR
    weight_percent: 5,
    min_evaluators: 1,
    is_anonymous: false,
    missing_rule_lookup_value_id: 'score_zero',
    order: 4,
    state: 'active'
  },

  // Scheme 7: BSC_EMPLOYEE_360 (Locked Corporate BSC v1)
  {
    id: 20,
    uuid: 'esc-20',
    evaluation_scheme_id: 7,
    parent_id: null,
    component_type_lookup_value_id: 'plan_achievement',
    evaluator_source_lookup_value_id: 'supervisor',
    evaluation_criteria_set_id: null,
    weight_percent: 70,
    min_evaluators: null,
    is_anonymous: false,
    missing_rule_lookup_value_id: 'block',
    order: 1,
    state: 'active'
  },
  {
    id: 21,
    uuid: 'esc-21',
    evaluation_scheme_id: 7,
    parent_id: null,
    component_type_lookup_value_id: 'criteria_rating',
    evaluator_source_lookup_value_id: 'supervisor',
    evaluation_criteria_set_id: 5, // HALETA_VALUES
    weight_percent: 15,
    min_evaluators: 1,
    is_anonymous: false,
    missing_rule_lookup_value_id: 'block',
    order: 2,
    state: 'active'
  },
  {
    id: 22,
    uuid: 'esc-22',
    evaluation_scheme_id: 7,
    parent_id: null,
    component_type_lookup_value_id: 'criteria_rating',
    evaluator_source_lookup_value_id: 'peer',
    evaluation_criteria_set_id: 5, // HALETA_VALUES
    weight_percent: 15,
    min_evaluators: 3,
    is_anonymous: true,
    missing_rule_lookup_value_id: 'redistribute',
    order: 3,
    state: 'active'
  },

  // Scheme 8: AAU_EMPLOYEE — Demonstrates SQL Nested Block `34` (30% top-level block)
  // with children 35 (supervisor 15), 36 (peer 30, anonymous, min 3), 37 (self 10) -> AAU_ATTITUDE!
  // Raw child sum = 55 != 100 -> Effective shares: 8.18% + 16.36% + 5.45% = 30.00%!
  {
    id: 33,
    uuid: 'esc-33',
    evaluation_scheme_id: 8,
    parent_id: null,
    component_type_lookup_value_id: 'plan_achievement',
    evaluator_source_lookup_value_id: 'supervisor',
    evaluation_criteria_set_id: null,
    weight_percent: 70,
    min_evaluators: null,
    is_anonymous: false,
    missing_rule_lookup_value_id: 'block',
    order: 1,
    state: 'active'
  },
  {
    id: 34,
    uuid: 'esc-34-block',
    evaluation_scheme_id: 8,
    parent_id: null,
    component_type_lookup_value_id: 'criteria_rating',
    evaluator_source_lookup_value_id: 'system',
    evaluation_criteria_set_id: 7, // AAU_ATTITUDE
    weight_percent: 30,
    min_evaluators: null,
    is_anonymous: false,
    missing_rule_lookup_value_id: 'redistribute',
    order: 2,
    state: 'active'
  },
  {
    id: 35,
    uuid: 'esc-35',
    evaluation_scheme_id: 8,
    parent_id: 34,
    component_type_lookup_value_id: 'criteria_rating',
    evaluator_source_lookup_value_id: 'supervisor',
    evaluation_criteria_set_id: 7, // AAU_ATTITUDE
    weight_percent: 15,
    min_evaluators: 1,
    is_anonymous: false,
    missing_rule_lookup_value_id: 'block',
    order: 3,
    state: 'active'
  },
  {
    id: 36,
    uuid: 'esc-36',
    evaluation_scheme_id: 8,
    parent_id: 34,
    component_type_lookup_value_id: 'criteria_rating',
    evaluator_source_lookup_value_id: 'peer',
    evaluation_criteria_set_id: 7, // AAU_ATTITUDE
    weight_percent: 30,
    min_evaluators: 3,
    is_anonymous: true,
    missing_rule_lookup_value_id: 'redistribute',
    order: 4,
    state: 'active'
  },
  {
    id: 37,
    uuid: 'esc-37',
    evaluation_scheme_id: 8,
    parent_id: 34,
    component_type_lookup_value_id: 'criteria_rating',
    evaluator_source_lookup_value_id: 'self',
    evaluation_criteria_set_id: 7, // AAU_ATTITUDE
    weight_percent: 10,
    min_evaluators: 1,
    is_anonymous: false,
    missing_rule_lookup_value_id: 'score_zero',
    order: 5,
    state: 'active'
  }
]);

export function getSchemeComponentsOrdered(
  schemeId: number
): EvaluationSchemeComponentRecord[] {
  const raw = evaluationSchemeComponentsStore.value
    .filter((c) => c.evaluation_scheme_id === schemeId)
    .sort((a, b) => a.order - b.order);
  return orderParentChildRows(raw);
}

export function getSchemeWeightStats(schemeId: number): {
  totalComponents: number;
  topLevelTotal: number;
  blockCount: number;
} {
  const all = getSchemeComponentsOrdered(schemeId);
  const active = all.filter((c) => c.state === 'active');
  const topLevel = active.filter((c) => c.parent_id === null);
  const blocks = topLevel.filter((c) => hasChildHierarchyRows(c.id, active));
  const topSum = topLevel.reduce((acc, c) => acc + c.weight_percent, 0);
  return {
    totalComponents: all.length,
    topLevelTotal: Math.round(topSum * 100) / 100,
    blockCount: blocks.length
  };
}

export function formatComponentDisplayLabel(comp: {
  component_type_lookup_value_id: EvaluationComponentType | '';
  evaluator_source_lookup_value_id: EvaluatorSource | '';
}): string {
  const t = getComponentTypeLabel(comp.component_type_lookup_value_id);
  const s = getEvaluatorSourceLabel(comp.evaluator_source_lookup_value_id);
  if (!comp.component_type_lookup_value_id && !comp.evaluator_source_lookup_value_id) {
    return 'Unconfigured component';
  }
  return `${t} · ${s}`;
}

export function formatRaterPolicySummary(comp: {
  min_evaluators: number | string | null | undefined;
  is_anonymous: boolean;
  missing_rule_lookup_value_id: ComponentMissingRule | '' | null | undefined;
}): string {
  const parts: string[] = [];
  const rawMin = String(comp.min_evaluators ?? '').trim();
  if (rawMin !== '' && Number(rawMin) > 0) {
    const n = Number(rawMin);
    parts.push(`Min ${n} ${n === 1 ? 'rater' : 'raters'}`);
  }
  if (comp.is_anonymous) {
    parts.push('Anonymous');
  }
  parts.push(getMissingRuleLabel(comp.missing_rule_lookup_value_id));
  return parts.join(' · ');
}

export function computeSavedComponentEffectiveShare(
  comp: EvaluationSchemeComponentRecord,
  allActiveInScheme: EvaluationSchemeComponentRecord[]
): number {
  return computeTwoLevelEffectiveShare(comp, allActiveInScheme) ?? comp.weight_percent;
}

export function nextEvaluationSchemeId(): number {
  return evaluationSchemesStore.value.reduce((acc, s) => Math.max(acc, s.id), 0) + 1;
}

export function mintEvaluationSchemeCode(
  rawName: string,
  frameworkId: number,
  excludeSchemeId?: number | null
): string {
  const taken = new Set(
    evaluationSchemesStore.value
      .filter((s) => s.performance_framework_id === frameworkId && s.id !== excludeSchemeId)
      .map((s) => s.code.toUpperCase())
  );
  const base =
    rawName
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      // Code is unique per framework and unbounded text in hr_pms-v9.sql: 64 keeps whole names readable.
      .slice(0, 64)
      .replace(/_+$/g, '') || 'SCHEME';
  if (!taken.has(base)) return base;
  let seq = 2;
  while (taken.has(`${base}_${seq}`)) seq += 1;
  return `${base}_${seq}`;
}

export function nextEvaluationSchemeComponentId(): number {
  return evaluationSchemeComponentsStore.value.reduce((acc, c) => Math.max(acc, c.id), 0) + 1;
}

export {
  performanceFrameworksStore,
  pmsEntitiesCatalog,
  periodTypeOptions,
  evaluatorSourceOptions,
  lookupValueStatusOptions,
  getShareStatusLabel,
  getShareStatusBadgeColor
};
export type { PerformancePeriodType, LookupValueStatus, EvaluatorSource };

