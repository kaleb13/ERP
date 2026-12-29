import { ref } from 'vue';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import {
  ratingScalesStore,
  ratingScalePointsStore,
  isPickableReferenceRecord,
  lookupValueStatusOptions,
  getShareStatusLabel,
  getShareStatusBadgeColor,
  type LookupValueStatus,
  type RatingScaleUse,
  type LocalizedJsonb
} from './ratingScaleData';
import {
  performanceFrameworksStore,
  pmsEntitiesCatalog,
  getEntityById,
  isFrameworkVersionLocked
} from './performanceFrameworkData';
import {
  orderParentChildRows,
  hasChildHierarchyRows
} from '../../components/common/tables/hierarchyRows';

// ═════════════════════════════════════════════════════════════════════════════
// HR SECTION 14.1 — EVALUATION CRITERIA SETS (`EvaluationCriteriaSet` [REF] &
// `EvaluationCriterion` [LINE])
// Authoritative SQL: PMS/hr_pms-v9.sql (lines 153–154, 198–200, 739–781)
// ═════════════════════════════════════════════════════════════════════════════

export type EvaluationCriteriaUse =
  | 'employee_behaviour'
  | 'leadership'
  | 'stakeholder'
  | 'organisation_assessment'
  | 'customer_satisfaction'
  | 'employee_survey'
  | 'system_effectiveness'
  | 'readiness';

export type CompetencyCatalogKey =
  | 'customer_focus'
  | 'integrity'
  | 'teamwork'
  | 'communication'
  | 'accountability'
  | 'innovation'
  | 'leadership'
  | 'problem_solving'
  | 'adaptability'
  | 'technical_mastery'
  | 'service_excellence'
  | 'safety_awareness'
  | 'other';

export interface EvaluationCriteriaSetRecord {
  id: number;
  uuid: string;
  code: string;
  name: string;
  name_i18n?: LocalizedJsonb;
  description: string | null;
  description_i18n?: LocalizedJsonb | null;
  use_lookup_value_id: EvaluationCriteriaUse;
  rating_scale_id: number;
  performance_framework_id: number | null;
  entity_id: number | null;
  pass_score: number | null;
  status_lookup_value_id: LookupValueStatus;
  user_id: number;
  state: 'active' | 'inactive';
}

export interface EvaluationCriterionRecord {
  id: number;
  uuid: string;
  evaluation_criteria_set_id: number;
  parent_id: number | null;
  name: string;
  name_i18n?: LocalizedJsonb;
  description: string | null;
  description_i18n?: LocalizedJsonb | null;
  competency_lookup_value_id: CompetencyCatalogKey | null;
  weight_percent: number;
  order: number;
  state: 'active' | 'inactive';
}

export interface CriterionDraftRow {
  id: number;
  uuid?: string;
  parent_id: string;
  name: string;
  description: string;
  competency_lookup_value_id: CompetencyCatalogKey | '';
  weight_percent: string | number;
  state: 'active' | 'inactive';
  role_summary: string;
}

export function createDefaultCriterionDraftRow(parentId = ''): CriterionDraftRow {
  return {
    id: Date.now() + Math.random(),
    parent_id: parentId,
    name: '',
    description: '',
    competency_lookup_value_id: '',
    weight_percent: '',
    state: 'active',
    role_summary: 'Rated leaf'
  };
}

export function isCriterionDraftBlank(row: CriterionDraftRow): boolean {
  return (
    !String(row.name ?? '').trim() &&
    String(row.weight_percent ?? '').trim() === '' &&
    !String(row.competency_lookup_value_id ?? '').trim() &&
    !String(row.description ?? '').trim()
  );
}

export const evaluationCriteriaUseOptions: Array<{
  value: EvaluationCriteriaUse;
  label: string;
}> = [
  { value: 'employee_behaviour', label: 'Employee Behaviour' },
  { value: 'leadership', label: 'Leadership' },
  { value: 'stakeholder', label: 'Stakeholder' },
  { value: 'organisation_assessment', label: 'Organisation Assessment' },
  { value: 'customer_satisfaction', label: 'Customer Satisfaction' },
  { value: 'employee_survey', label: 'Employee Survey' },
  { value: 'system_effectiveness', label: 'System Effectiveness' },
  { value: 'readiness', label: 'Readiness' }
];

export const competencyCatalogOptions: Array<{
  value: CompetencyCatalogKey;
  label: string;
}> = [
  { value: 'accountability', label: 'Accountability' },
  { value: 'adaptability', label: 'Adaptability' },
  { value: 'communication', label: 'Communication' },
  { value: 'customer_focus', label: 'Customer Focus' },
  { value: 'innovation', label: 'Innovation' },
  { value: 'integrity', label: 'Integrity' },
  { value: 'leadership', label: 'Leadership' },
  { value: 'problem_solving', label: 'Problem Solving' },
  { value: 'safety_awareness', label: 'Safety Awareness' },
  { value: 'service_excellence', label: 'Service Excellence' },
  { value: 'teamwork', label: 'Teamwork' },
  { value: 'technical_mastery', label: 'Technical Mastery' },
  { value: 'other', label: 'Other' }
];

export function getCriteriaUseLabel(use: EvaluationCriteriaUse): string {
  return evaluationCriteriaUseOptions.find((o) => o.value === use)?.label ?? use;
}

export function getCriteriaUseBadgeColor(use: EvaluationCriteriaUse): BadgeColor {
  switch (use) {
    case 'employee_behaviour':
      return 'primary';
    case 'leadership':
      return 'indigo';
    case 'stakeholder':
      return 'purple';
    case 'system_effectiveness':
      return 'blue';
    case 'customer_satisfaction':
    case 'employee_survey':
      return 'success';
    default:
      return 'warning';
  }
}

export function getCompetencyLabel(key: CompetencyCatalogKey | '' | null | undefined): string {
  if (!key) return '';
  return competencyCatalogOptions.find((o) => o.value === key)?.label ?? key;
}

export function getCompetencyBadgeColor(key: CompetencyCatalogKey | '' | null | undefined): BadgeColor {
  switch (key) {
    case 'integrity':
      return 'indigo';
    case 'teamwork':
    case 'communication':
      return 'blue';
    case 'customer_focus':
    case 'service_excellence':
      return 'success';
    case 'leadership':
    case 'innovation':
      return 'purple';
    default:
      return 'primary';
  }
}

export function getCriteriaSetScaleLabel(scaleId: number): string {
  const s = ratingScalesStore.value.find((r) => r.id === scaleId);
  return s ? `${s.name} (${s.code})` : `Scale #${scaleId}`;
}

export function getCriteriaSetScaleCode(scaleId: number): string {
  return ratingScalesStore.value.find((r) => r.id === scaleId)?.code ?? `SCALE_${scaleId}`;
}

export function getCriteriaSetFrameworkDisplay(frameworkId: number | null): string {
  if (frameworkId === null) return 'All frameworks';
  const fw = performanceFrameworksStore.value.find((f) => f.id === frameworkId);
  if (!fw) return `Framework #${frameworkId}`;
  return `${fw.name} (v${fw.version})`;
}

export function getCriteriaSetScopeLabel(entityId: number | null): string {
  if (entityId === null) return 'Platform Seed';
  return getEntityById(entityId)?.name ?? `Entity #${entityId}`;
}

/**
 * Per hr_pms-v9.sql (line 382):
 * `RatingScale.use_lookup_value_id -- keeps a scale out of the wrong picker`
 * - Survey criteria sets (`customer_satisfaction`, `employee_survey`, `system_effectiveness`)
 *   accept `survey` and `criterion` scales.
 * - Behaviour, leadership, stakeholder, assessment, and readiness criteria sets accept
 *   `criterion` scales.
 * - `achievement_level`, `initiative_impact`, `qualitative_measure`, and `stakeholder_attribute`
 *   scales are excluded from `EvaluationCriteriaSet`.
 */
export function getAllowedScaleUsesForCriteriaUse(
  criteriaUse: EvaluationCriteriaUse | '' | null | undefined
): RatingScaleUse[] {
  if (
    criteriaUse === 'customer_satisfaction' ||
    criteriaUse === 'employee_survey' ||
    criteriaUse === 'system_effectiveness'
  ) {
    return ['survey', 'criterion'];
  }
  if (!criteriaUse) {
    return ['criterion', 'survey'];
  }
  return ['criterion'];
}

export function getCompatibleScaleOptionsForCriteriaUse(
  criteriaUse: EvaluationCriteriaUse | '' | null | undefined,
  preserveScaleId?: number | string | null,
  entityId?: number | string | null
): Array<{ value: string; label: string }> {
  const allowed = new Set<RatingScaleUse>(getAllowedScaleUsesForCriteriaUse(criteriaUse));
  const keepNum = Number(preserveScaleId);
  return ratingScalesStore.value
    .filter(
      (s) =>
        (isPickableReferenceRecord(s, entityId) && allowed.has(s.use_lookup_value_id)) ||
        (Number.isFinite(keepNum) && keepNum > 0 && s.id === keepNum)
    )
    .map((s) => ({ value: String(s.id), label: `${s.name} (${s.code})` }));
}

/**
 * Computes the achievable normalized score range (`minScorePercent` .. `maxScorePercent`)
 * on a 0–100 basis from the selected `RatingScale`'s active `RatingScalePoint`s, used to
 * validate `EvaluationCriteriaSet.pass_score` (`hr_pms-v9.sql` L749, L3032).
 */
export function getScaleNormalizedScoreBounds(
  scaleId: number | string | null | undefined
): { minScore: number; maxScore: number; topPointValue: number | null } {
  const numId = Number(scaleId);
  if (!Number.isFinite(numId) || numId <= 0) {
    return { minScore: 0, maxScore: 100, topPointValue: null };
  }
  const activePts = ratingScalePointsStore.value.filter(
    (p) => p.rating_scale_id === numId && p.state === 'active'
  );
  if (activePts.length === 0) {
    return { minScore: 0, maxScore: 100, topPointValue: null };
  }
  const scores = activePts.map((p) => p.score_percent);
  const values = activePts.map((p) => p.value);
  return {
    minScore: Math.round(Math.min(...scores) * 100) / 100,
    maxScore: Math.max(0.01, Math.round(Math.max(...scores) * 100) / 100),
    topPointValue: Math.max(...values)
  };
}

/**
 * Per hr_pms-v9.sql (line 512):
 * "an EvaluationCriteriaSet used by a locked version is read-only; changing its form means a new set"
 */
export function isCriteriaSetLocked(setRec: EvaluationCriteriaSetRecord | null | undefined): boolean {
  if (!setRec || setRec.performance_framework_id === null) return false;
  const fw = performanceFrameworksStore.value.find(
    (f) => f.id === setRec.performance_framework_id
  );
  return isFrameworkVersionLocked(fw);
}

// ─── Seed `EvaluationCriteriaSet` Rows (`hr_pms-v9.sql` L754–761) ────────────
export const evaluationCriteriaSetsStore = ref<EvaluationCriteriaSetRecord[]>([
  {
    id: 1,
    uuid: 'ecs-et404-f14-behaviour',
    code: 'ET404_F14_BEHAVIOUR',
    name: 'Directive 404 Form 14 Behaviour',
    description:
      'Civil-service behavioural and ethical competency evaluation instrument under Directive 404.',
    use_lookup_value_id: 'employee_behaviour',
    rating_scale_id: 1, // FIVE_POINT
    performance_framework_id: 7, // ET_DIRECTIVE_404 (editable platform seed)
    entity_id: null,
    pass_score: 35,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 'active'
  },
  {
    id: 2,
    uuid: 'ecs-et404-f17-leadership',
    code: 'ET404_F17_LEADERSHIP',
    name: 'Directive 404 Form 17 Leadership',
    description:
      'Leadership accountability, coaching, and team mobilization assessment for process and unit leaders.',
    use_lookup_value_id: 'leadership',
    rating_scale_id: 1, // FIVE_POINT
    performance_framework_id: 7, // ET_DIRECTIVE_404
    entity_id: null,
    pass_score: 40,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 'active'
  },
  {
    id: 3,
    uuid: 'ecs-et404-f18-citizen',
    code: 'ET404_F18_CITIZEN_WING',
    name: 'Directive 404 Citizen Wing Rating',
    description:
      'External public-wing and service beneficiary evaluation questionnaire (20% share of institutional score).',
    use_lookup_value_id: 'stakeholder',
    rating_scale_id: 1, // FIVE_POINT
    performance_framework_id: 7, // ET_DIRECTIVE_404
    entity_id: null,
    pass_score: null,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 'active'
  },
  {
    id: 4,
    uuid: 'ecs-bsc-effectiveness',
    code: 'BSC_EFFECTIVENESS',
    name: 'BSC System Effectiveness Survey',
    description:
      'Cross-framework governance survey measuring scorecard clarity, alignment, and review cadence health.',
    use_lookup_value_id: 'system_effectiveness',
    rating_scale_id: 4, // AGREE_5
    performance_framework_id: null, // All frameworks
    entity_id: null,
    pass_score: 70,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 'active'
  },
  {
    id: 5,
    uuid: 'ecs-haleta-values',
    code: 'HALETA_VALUES',
    name: 'Haleta Core Values Assessment',
    description:
      'Corporate values behaviour set pinned to Corporate BSC v1 for Haleta Group HQ.',
    use_lookup_value_id: 'employee_behaviour',
    rating_scale_id: 1, // FIVE_POINT
    performance_framework_id: 2, // CORPORATE_BSC (locked v1)
    entity_id: 3, // Haleta Group HQ
    pass_score: 60,
    status_lookup_value_id: 'ACCEPT_FOR_THIS',
    user_id: 1,
    state: 'active'
  },
  {
    id: 6,
    uuid: 'ecs-dim-behaviour',
    code: 'DIM_BEHAVIOUR',
    name: 'Dimensional Behavioural Competencies',
    description:
      'Four-point behavioural competency criteria rated alongside dimensional task scorecards.',
    use_lookup_value_id: 'employee_behaviour',
    rating_scale_id: 6, // FOUR_POINT
    performance_framework_id: 6, // DIMENSIONAL_BSC (v2 editable)
    entity_id: null,
    pass_score: 50,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 'active'
  },
  {
    id: 7,
    uuid: 'ecs-aau-attitude',
    code: 'AAU_ATTITUDE',
    name: 'Academic Professional Attitude',
    description:
      '360-degree collegiality, ethics, and student mentorship form used by supervisor, peer, and self raters.',
    use_lookup_value_id: 'employee_behaviour',
    rating_scale_id: 1, // FIVE_POINT
    performance_framework_id: 6, // DIMENSIONAL_BSC (v2 editable)
    entity_id: null,
    pass_score: 50,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 'active'
  },
  {
    id: 8,
    uuid: 'ecs-service-satisfaction',
    code: 'SERVICE_SATISFACTION',
    name: 'Service Satisfaction Survey',
    description: 'Short customer, guest and partner questionnaire usable under any framework.',
    use_lookup_value_id: 'customer_satisfaction',
    rating_scale_id: 1, // FIVE_POINT
    performance_framework_id: null, // All frameworks
    entity_id: null,
    pass_score: 60,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 'active'
  }
]);

// ─── Seed `EvaluationCriterion` Rows (`hr_pms-v9.sql` L774–780 + Parent→Sub Example)
export const evaluationCriteriaStore = ref<EvaluationCriterionRecord[]>([
  // Set 1: ET404_F14_BEHAVIOUR — 5 exact SQL rows (10 + 5 + 15 + 15 + 10 = 55%) +
  // 1 parent group header (30% -> 15% + 15% leaf sub-criteria) + 1 leaf (15%) = 100.00% leaf total!
  {
    id: 1,
    uuid: 'ec-1',
    evaluation_criteria_set_id: 1,
    parent_id: null,
    name: "Works guided by the institution's vision and values",
    description: 'Aligns daily decisions and conduct with institutional mission and public service ethics.',
    competency_lookup_value_id: 'accountability',
    weight_percent: 10,
    order: 1,
    state: 'active'
  },
  {
    id: 2,
    uuid: 'ec-2',
    evaluation_criteria_set_id: 1,
    parent_id: null,
    name: 'Performs duties without waiting for the supervisor',
    description: 'Demonstrates proactive ownership and timely execution of assigned responsibilities.',
    competency_lookup_value_id: 'accountability',
    weight_percent: 5,
    order: 2,
    state: 'active'
  },
  {
    id: 3,
    uuid: 'ec-3',
    evaluation_criteria_set_id: 1,
    parent_id: null,
    name: 'Works in team spirit with the change army',
    description: 'Shares knowledge openly and collaborates constructively in 1-to-5 peer reviews.',
    competency_lookup_value_id: 'teamwork',
    weight_percent: 15,
    order: 3,
    state: 'active'
  },
  // Group Header (30% — NOT directly rated; splits into id 6 [15%] + id 7 [15%])
  {
    id: 4,
    uuid: 'ec-4-group',
    evaluation_criteria_set_id: 1,
    parent_id: null,
    name: 'Citizen-centred service delivery',
    description: 'Main criterion grouping responsiveness and impartial citizen service sub-criteria.',
    competency_lookup_value_id: 'service_excellence',
    weight_percent: 30,
    order: 4,
    state: 'active'
  },
  {
    id: 6,
    uuid: 'ec-6-sub1',
    evaluation_criteria_set_id: 1,
    parent_id: 4,
    name: 'Delivers citizen services within charter turnaround standards',
    description: 'Meets published service-delivery time and quality benchmarks consistently.',
    competency_lookup_value_id: 'service_excellence',
    weight_percent: 15,
    order: 5,
    state: 'active'
  },
  {
    id: 7,
    uuid: 'ec-7-sub2',
    evaluation_criteria_set_id: 1,
    parent_id: 4,
    name: 'Treats service recipients courteously and impartially',
    description: 'Provides clear guidance and equitable treatment to every citizen.',
    competency_lookup_value_id: 'customer_focus',
    weight_percent: 15,
    order: 6,
    state: 'active'
  },
  {
    id: 5,
    uuid: 'ec-5',
    evaluation_criteria_set_id: 1,
    parent_id: null,
    name: 'Plans and carries out own capacity-building',
    description: 'Identifies skill gaps and completes agreed learning actions on schedule.',
    competency_lookup_value_id: 'adaptability',
    weight_percent: 15,
    order: 7,
    state: 'active'
  },
  {
    id: 8,
    uuid: 'ec-8',
    evaluation_criteria_set_id: 1,
    parent_id: null,
    name: 'Communicates progress and handovers clearly',
    description: 'Maintains accurate operational documentation and clear status reporting.',
    competency_lookup_value_id: 'communication',
    weight_percent: 15,
    order: 8,
    state: 'active'
  },
  {
    id: 10,
    uuid: 'ec-10',
    evaluation_criteria_set_id: 1,
    parent_id: null,
    name: 'Free of rent-seeking attitude and practice',
    description: 'Upholds zero tolerance for favouritism, conflict of interest, or improper benefit.',
    competency_lookup_value_id: 'integrity',
    weight_percent: 10,
    order: 10,
    state: 'active'
  },

  // Set 2: ET404_F17_LEADERSHIP (100% leaf total)
  {
    id: 11,
    uuid: 'ec-11',
    evaluation_criteria_set_id: 2,
    parent_id: null,
    name: 'Cascades unit goals transparently and coaches team members',
    description: 'Translates directorate objectives into balanced individual agreements.',
    competency_lookup_value_id: 'leadership',
    weight_percent: 40,
    order: 1,
    state: 'active'
  },
  {
    id: 12,
    uuid: 'ec-12',
    evaluation_criteria_set_id: 2,
    parent_id: null,
    name: 'Conducts evidence-based periodic reviews and timely feedback',
    description: 'Chairs scheduled review sittings with verified performance data.',
    competency_lookup_value_id: 'accountability',
    weight_percent: 35,
    order: 2,
    state: 'active'
  },
  {
    id: 13,
    uuid: 'ec-13',
    evaluation_criteria_set_id: 2,
    parent_id: null,
    name: 'Models institutional integrity and resolves bottlenecks',
    description: 'Addresses escalated operational blockers decisively and fairly.',
    competency_lookup_value_id: 'problem_solving',
    weight_percent: 25,
    order: 3,
    state: 'active'
  },

  // Set 3: ET404_F18_CITIZEN_WING (100% leaf total; first five match the PerformanceSurveyAnswer examples)
  {
    id: 14,
    uuid: 'ec-14',
    evaluation_criteria_set_id: 3,
    parent_id: null,
    name: 'Citizen wing involvement',
    description: 'Invites the wing to planning and quarterly reviews.',
    competency_lookup_value_id: 'customer_focus',
    weight_percent: 10,
    order: 1,
    state: 'active'
  },
  {
    id: 15,
    uuid: 'ec-15',
    evaluation_criteria_set_id: 3,
    parent_id: null,
    name: 'Public interest first',
    description: 'Decides in favour of the public in daily service.',
    competency_lookup_value_id: 'service_excellence',
    weight_percent: 15,
    order: 2,
    state: 'active'
  },
  {
    id: 28,
    uuid: 'ec-28',
    evaluation_criteria_set_id: 3,
    parent_id: null,
    name: "Citizens' charter",
    description: 'Displays the charter and meets its standards.',
    competency_lookup_value_id: 'accountability',
    weight_percent: 15,
    order: 3,
    state: 'active'
  },
  {
    id: 29,
    uuid: 'ec-29',
    evaluation_criteria_set_id: 3,
    parent_id: null,
    name: 'Citizen feedback',
    description: 'Answers suggestions and shows what changed.',
    competency_lookup_value_id: 'customer_focus',
    weight_percent: 10,
    order: 4,
    state: 'active'
  },
  {
    id: 30,
    uuid: 'ec-30',
    evaluation_criteria_set_id: 3,
    parent_id: null,
    name: 'Governance problem resolution',
    description: 'Closes agreed governance issues on schedule.',
    competency_lookup_value_id: 'problem_solving',
    weight_percent: 15,
    order: 5,
    state: 'active'
  },
  {
    id: 31,
    uuid: 'ec-31',
    evaluation_criteria_set_id: 3,
    parent_id: null,
    name: 'Service information',
    description: 'Explains requirements, fees and turnaround.',
    competency_lookup_value_id: 'communication',
    weight_percent: 12,
    order: 6,
    state: 'active'
  },
  {
    id: 32,
    uuid: 'ec-32',
    evaluation_criteria_set_id: 3,
    parent_id: null,
    name: 'Complaint handling',
    description: 'Investigates and answers every complaint.',
    competency_lookup_value_id: 'integrity',
    weight_percent: 13,
    order: 7,
    state: 'active'
  },
  {
    id: 33,
    uuid: 'ec-33',
    evaluation_criteria_set_id: 3,
    parent_id: null,
    name: 'Public reporting',
    description: 'Shares performance results openly.',
    competency_lookup_value_id: 'accountability',
    weight_percent: 10,
    order: 8,
    state: 'active'
  },

  // Set 4: BSC_EFFECTIVENESS (100% leaf total)
  {
    id: 16,
    uuid: 'ec-16',
    evaluation_criteria_set_id: 4,
    parent_id: null,
    name: 'Measure clarity',
    description: 'Survey item on strategic line-of-sight clarity.',
    competency_lookup_value_id: 'communication',
    weight_percent: 50,
    order: 1,
    state: 'active'
  },
  {
    id: 17,
    uuid: 'ec-17',
    evaluation_criteria_set_id: 4,
    parent_id: null,
    name: 'Review follow-through',
    description: 'Survey item on review cadence usefulness.',
    competency_lookup_value_id: 'adaptability',
    weight_percent: 50,
    order: 2,
    state: 'active'
  },

  // Set 5: HALETA_VALUES (Locked Corporate BSC v1 — 100% leaf total)
  {
    id: 18,
    uuid: 'ec-18',
    evaluation_criteria_set_id: 5,
    parent_id: null,
    name: 'Delivers hospitality and commercial service excellence',
    description: 'Consistently delights guests and internal partners.',
    competency_lookup_value_id: 'service_excellence',
    weight_percent: 50,
    order: 1,
    state: 'active'
  },
  {
    id: 19,
    uuid: 'ec-19',
    evaluation_criteria_set_id: 5,
    parent_id: null,
    name: 'Acts with financial stewardship and integrity',
    description: 'Protects company assets and complies with policy controls.',
    competency_lookup_value_id: 'integrity',
    weight_percent: 50,
    order: 2,
    state: 'active'
  },

  // Set 6: DIM_BEHAVIOUR (100% leaf total)
  {
    id: 20,
    uuid: 'ec-20',
    evaluation_criteria_set_id: 6,
    parent_id: null,
    name: 'Cross-functional collaboration and reliability',
    description: 'Supports peer deliverables reliably across units.',
    competency_lookup_value_id: 'teamwork',
    weight_percent: 50,
    order: 1,
    state: 'active'
  },
  {
    id: 21,
    uuid: 'ec-21',
    evaluation_criteria_set_id: 6,
    parent_id: null,
    name: 'Continuous innovation and technical mastery',
    description: 'Applies modern methods to improve quality and turnaround.',
    competency_lookup_value_id: 'technical_mastery',
    weight_percent: 50,
    order: 2,
    state: 'active'
  },

  // Set 7: AAU_ATTITUDE (100% leaf total)
  {
    id: 22,
    uuid: 'ec-22',
    evaluation_criteria_set_id: 7,
    parent_id: null,
    name: 'Collegial peer collaboration and mentorship',
    description: 'Constructive academic citizenship and peer support.',
    competency_lookup_value_id: 'teamwork',
    weight_percent: 60,
    order: 1,
    state: 'active'
  },
  {
    id: 23,
    uuid: 'ec-23',
    evaluation_criteria_set_id: 7,
    parent_id: null,
    name: 'Professional ethics and student responsiveness',
    description: 'Timely advising and adherence to academic standards.',
    competency_lookup_value_id: 'integrity',
    weight_percent: 40,
    order: 2,
    state: 'active'
  },
  // Set 8: SERVICE_SATISFACTION (100% leaf total)
  {
    id: 24,
    uuid: 'ec-24',
    evaluation_criteria_set_id: 8,
    parent_id: null,
    name: 'Service quality',
    description: 'The service met the need.',
    competency_lookup_value_id: 'service_excellence',
    weight_percent: 25,
    order: 1,
    state: 'active'
  },
  {
    id: 25,
    uuid: 'ec-25',
    evaluation_criteria_set_id: 8,
    parent_id: null,
    name: 'Speed of service',
    description: 'The service was delivered on time.',
    competency_lookup_value_id: 'service_excellence',
    weight_percent: 25,
    order: 2,
    state: 'active'
  },
  {
    id: 26,
    uuid: 'ec-26',
    evaluation_criteria_set_id: 8,
    parent_id: null,
    name: 'Staff conduct',
    description: 'Staff were helpful and respectful.',
    competency_lookup_value_id: 'customer_focus',
    weight_percent: 25,
    order: 3,
    state: 'active'
  },
  {
    id: 27,
    uuid: 'ec-27',
    evaluation_criteria_set_id: 8,
    parent_id: null,
    name: 'Clarity of information',
    description: 'Steps and costs were clear.',
    competency_lookup_value_id: 'communication',
    weight_percent: 25,
    order: 4,
    state: 'active'
  }
]);

export function getSetCriteriaOrdered(setId: number): EvaluationCriterionRecord[] {
  const raw = evaluationCriteriaStore.value
    .filter((c) => c.evaluation_criteria_set_id === setId)
    .sort((a, b) => a.order - b.order);
  return orderParentChildRows(raw);
}

/**
 * Sums ONLY active leaf criteria (`!hasChildHierarchyRows(c.id, activeRows)`):
 * "only leaf criteria are rated: a main criterion of 30 % splits into sub-criteria of 15 % + 15 %"
 */
export function getSetLeafWeightStats(setId: number): {
  totalCriteria: number;
  leafCount: number;
  groupCount: number;
  leafWeightTotal: number;
} {
  const all = getSetCriteriaOrdered(setId);
  const active = all.filter((c) => c.state === 'active');
  const leaves = active.filter((c) => !hasChildHierarchyRows(c.id, active));
  const groups = active.filter((c) => hasChildHierarchyRows(c.id, active));
  const sum = leaves.reduce((acc, c) => acc + c.weight_percent, 0);
  return {
    totalCriteria: all.length,
    leafCount: leaves.length,
    groupCount: groups.length,
    leafWeightTotal: Math.round(sum * 100) / 100
  };
}

export function nextEvaluationCriteriaSetId(): number {
  return evaluationCriteriaSetsStore.value.reduce((acc, s) => Math.max(acc, s.id), 0) + 1;
}

export function mintCriteriaSetCode(rawName: string, excludeSetId?: number | null): string {
  const taken = new Set(
    evaluationCriteriaSetsStore.value
      .filter((s) => s.id !== excludeSetId)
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
      .replace(/_+$/g, '') || 'CRITERIA_SET';
  if (!taken.has(base)) return base;
  let seq = 2;
  while (taken.has(`${base}_${seq}`)) seq += 1;
  return `${base}_${seq}`;
}

export function nextEvaluationCriterionId(): number {
  return evaluationCriteriaStore.value.reduce((acc, c) => Math.max(acc, c.id), 0) + 1;
}

export {
  ratingScalesStore,
  performanceFrameworksStore,
  pmsEntitiesCatalog,
  lookupValueStatusOptions,
  getShareStatusLabel,
  getShareStatusBadgeColor
};
export type { LookupValueStatus };

