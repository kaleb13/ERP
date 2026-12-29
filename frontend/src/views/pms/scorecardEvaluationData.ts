import { ref } from 'vue';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import { findPeriod, findEmployee, findCommittee, findParty, getFrameworkPolicy, resolveRatingLevel, getEmployees, getCommittees, getPeriods, partyRefs } from './evaluationSharedData';
import { scorecardsStore, getScorecardLevelById, getScorecardMeasures, pmsFormTemplatesCatalog, resolveScorecardSubjectDisplay } from './scorecardData';
import { scorecardMeasureActualsStore, computeMeasureAchievementPercent } from './measureActualData';
import { performanceAgreementsStore } from './performanceAgreementData';
import { ratingScalesStore, ratingScalePointsStore, isPickableReferenceRecord, getEntityLineageIds } from './ratingScaleData';
import { achievementBandsStore } from './achievementBandData';
import { performanceSurveysStore } from './performanceSurveyData';
import { evaluationSchemesStore, evaluationSchemeComponentsStore } from './evaluationSchemeData';
import type { SelectOption } from './evaluationSharedData';
import type { Appraisal } from './appraisalData';
import type { ScorecardRecord, ScorecardSubjectType } from './scorecardData';
import type { EvaluationSubject, EvaluationSchemeComponentRecord } from './evaluationSchemeData';

// ═════════════════════════════════════════════════════════════════════════════
// HR SECTION 14.8 EVALUATION — SCORECARD EVALUATIONS (5 SQL TABLES)
// Authoritative SQL: PMS/hr_pms-v9.sql (`#14.8 Evaluation`)
// Tables: ScorecardEvaluation, ScorecardEvaluationMeasure, …MeasureRating, …Activity, …Component
// ═════════════════════════════════════════════════════════════════════════════

export type EvaluationState = 'draft' | 'computed' | 'under_review' | 'verified' | 'approved' | 'reopened';
export type ActivityGroup = 'objective' | 'initiative' | 'learning_growth';
export type EvaluatorKind = 'employee' | 'committee' | 'party';

export interface AgreementStatus {
  requiresAgreement: boolean;
  hasSignedAgreement: boolean;
  agreementCode: string | null;
}

export interface ScorecardEvaluation {
  id: number;
  uuid: string;
  code: string;
  entity_id: number;
  scorecard_id: number;
  performance_period_id: number;
  evaluation_scheme_id: number;
  evaluation_state_lookup_value_id: EvaluationState;
  plan_score: number | null;
  total_score: number | null;
  rating_level_id: number | null;
  summary: string | null;
  verified_by_employee_id: number | null;
  verified_at: string | null;
  approved_by_employee_id: number | null;
  committee_id: number | null;
  discussed_in_review_id: number | null;
  evaluation_extension_request_id: number | null;
  legacy_import_batch_id: number | null;
  performance_framework_id: number;
  performance_form_template_id: number | null;
  agreement_exception_reason: string | null;
  agreement_exception_approved_by_employee_id: number | null;
  agreement_exception_approved_at: string | null;
  workflow_id: number | null;
  approved_at: string | null;
  user_id: number;
  state: 'active' | 'inactive';
}

export interface ScorecardEvaluationMeasure {
  id: number;
  uuid: string;
  entity_id: number;
  scorecard_evaluation_id: number;
  scorecard_measure_id: number;
  measure_label: string;
  unit_label: string | null;
  target_value: number | null;
  actual_value: number | null;
  rating_scale_point_id: number | null;
  level_value: number | null;
  achievement_percent: number | null;
  is_bonus: boolean;
  effective_weight_percent: number;
  weighted_score: number | null;
  evaluator_note: string | null;
  state: 'active' | 'inactive';
}

export interface ScorecardEvaluationMeasureRating {
  id: number;
  uuid: string;
  entity_id: number;
  scorecard_evaluation_measure_id: number;
  evaluator_employee_id: number | null;
  evaluator_committee_id: number | null;
  evaluator_party_id: number | null;
  rating_scale_point_id: number;
  comment: string | null;
  rated_at: string;
  state: 'active' | 'inactive';
}

export interface ScorecardEvaluationActivity {
  id: number;
  uuid: string;
  entity_id: number;
  scorecard_evaluation_id: number;
  scorecard_activity_id: number;
  activity_name: string;
  activity_group_lookup_value_id: ActivityGroup;
  target_value: number | null;
  actual_value: number | null;
  achievement_percent: number | null;
  rating_scale_point_id: number | null;
  level_value: number | null;
  weight_percent: number;
  weighted_score: number | null;
  evaluator_note: string | null;
  performance_survey_id: number | null;
  order: number;
  state: 'active' | 'inactive';
}

export interface ScorecardEvaluationComponent {
  id: number;
  uuid: string;
  entity_id: number;
  scorecard_evaluation_id: number;
  evaluation_scheme_component_id: number;
  component_label: string;
  performance_survey_id: number | null;
  weight_percent: number;
  raw_score: number | null;
  weighted_score: number | null;
  state: 'active' | 'inactive';
}

export const evaluationStateOptions: { value: EvaluationState; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'computed', label: 'Computed' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'verified', label: 'Verified' },
  { value: 'approved', label: 'Approved' },
  { value: 'reopened', label: 'Reopened' }
];

export function evaluationStateLabel(state: EvaluationState): string {
  return evaluationStateOptions.find(evaluationStateOption => evaluationStateOption.value === state)?.label ?? state;
}

export function evaluationStateColor(state: EvaluationState): BadgeColor {
  switch (state) {
    case 'approved': return 'success';
    case 'verified': return 'indigo';
    case 'under_review': return 'primary';
    case 'computed': return 'blue';
    case 'reopened': return 'error';
    case 'draft':
    default: return 'warning';
  }
}

export function activityGroupLabel(group: ActivityGroup): string {
  switch (group) {
    case 'objective': return 'Objective';
    case 'initiative': return 'Initiative';
    case 'learning_growth': return 'Learning & Growth';
  }
}

export function activityGroupColor(group: ActivityGroup): BadgeColor {
  switch (group) {
    case 'objective': return 'primary';
    case 'initiative': return 'purple';
    case 'learning_growth': return 'blue';
  }
}

export const scorecardEvaluationsStore = ref<ScorecardEvaluation[]>([
  {
    id: 1,
    uuid: 'sev-2018ec-0002',
    code: 'SEV-2018EC-0002',
    entity_id: 20,
    scorecard_id: 2,
    performance_period_id: 2,
    evaluation_scheme_id: 2,
    evaluation_state_lookup_value_id: 'approved',
    plan_score: 86.4,
    total_score: 86.4,
    rating_level_id: 2,
    summary: '<p>Licensing Directorate met 5-day turnaround targets and exceeded online renewal adoption benchmarks across H1.</p>',
    verified_by_employee_id: 202,
    verified_at: '2027-01-18',
    approved_by_employee_id: 201,
    committee_id: 21,
    discussed_in_review_id: 1,
    evaluation_extension_request_id: null,
    legacy_import_batch_id: null,
    performance_framework_id: 1,
    performance_form_template_id: 2,
    agreement_exception_reason: null,
    agreement_exception_approved_by_employee_id: null,
    agreement_exception_approved_at: null,
    workflow_id: 701,
    approved_at: '2027-01-20',
    user_id: 202,
    state: 'active'
  },
  {
    id: 3,
    uuid: 'sev-2018ec-0001',
    code: 'SEV-2018EC-0001',
    entity_id: 20,
    scorecard_id: 1,
    performance_period_id: 2,
    evaluation_scheme_id: 1,
    evaluation_state_lookup_value_id: 'under_review',
    plan_score: 82,
    total_score: 81.28,
    rating_level_id: 7,
    summary: '<p>Institutional H1 scorecard combines 82.00% verified KPI delivery (80% share) with 78.40% Trade Citizen Wing survey PSV-2018EC-0001 (20% share).</p>',
    verified_by_employee_id: null,
    verified_at: null,
    approved_by_employee_id: null,
    committee_id: 21,
    discussed_in_review_id: 1,
    evaluation_extension_request_id: null,
    legacy_import_batch_id: null,
    performance_framework_id: 1,
    performance_form_template_id: 1,
    agreement_exception_reason: null,
    agreement_exception_approved_by_employee_id: null,
    agreement_exception_approved_at: null,
    workflow_id: 701,
    approved_at: null,
    user_id: 201,
    state: 'active'
  },
  {
    id: 6,
    uuid: 'sev-2018ec-0042',
    code: 'SEV-2018EC-0042',
    entity_id: 20,
    scorecard_id: 3,
    performance_period_id: 2,
    evaluation_scheme_id: 4,
    evaluation_state_lookup_value_id: 'approved',
    plan_score: 93.6,
    total_score: null,
    rating_level_id: null,
    summary: '<p>Measured individual H1 task scorecard achievement verified by Licensing Director; feeds 70% plan_achievement slice on Appraisal APR-2018EC-0142.</p>',
    verified_by_employee_id: 202,
    verified_at: '2027-01-17',
    approved_by_employee_id: 202,
    committee_id: null,
    discussed_in_review_id: null,
    evaluation_extension_request_id: null,
    legacy_import_batch_id: null,
    performance_framework_id: 1,
    performance_form_template_id: 3,
    agreement_exception_reason: null,
    agreement_exception_approved_by_employee_id: null,
    agreement_exception_approved_at: null,
    workflow_id: null,
    approved_at: '2027-01-18',
    user_id: 202,
    state: 'active'
  },
  {
    id: 7,
    uuid: 'sev-2018ec-0048',
    code: 'SEV-2018EC-0048',
    entity_id: 20,
    scorecard_id: 4,
    performance_period_id: 2,
    evaluation_scheme_id: 4,
    evaluation_state_lookup_value_id: 'verified',
    plan_score: 86.43,
    total_score: null,
    rating_level_id: null,
    summary: '<p>Activity-backed H1 scorecard computed under late extension EXR-2018EC-0001 and unsigned-agreement exception authorization.</p>',
    verified_by_employee_id: 202,
    verified_at: '2027-01-25',
    approved_by_employee_id: null,
    committee_id: null,
    discussed_in_review_id: null,
    evaluation_extension_request_id: 1,
    legacy_import_batch_id: null,
    performance_framework_id: 1,
    performance_form_template_id: 3,
    agreement_exception_reason: 'Replacement agreement PAG-2018EC-0048 awaited batch TIN gateway provisioning; execution tracked continuously in weekly 1-to-5 logs.',
    agreement_exception_approved_by_employee_id: 201,
    agreement_exception_approved_at: '2027-01-24',
    workflow_id: 701,
    approved_at: null,
    user_id: 202,
    state: 'active'
  },
  {
    id: 5,
    uuid: 'sev-2026-0003',
    code: 'SEV-2026-0003',
    entity_id: 30,
    scorecard_id: 6,
    performance_period_id: 6,
    evaluation_scheme_id: 5,
    evaluation_state_lookup_value_id: 'computed',
    plan_score: 74,
    total_score: 74,
    rating_level_id: null,
    summary: '<p>Computed from verified borehole commissioning logframe actuals.</p>',
    verified_by_employee_id: null,
    verified_at: null,
    approved_by_employee_id: null,
    committee_id: null,
    discussed_in_review_id: null,
    evaluation_extension_request_id: null,
    legacy_import_batch_id: 2,
    performance_framework_id: 3,
    performance_form_template_id: null,
    agreement_exception_reason: null,
    agreement_exception_approved_by_employee_id: null,
    agreement_exception_approved_at: null,
    workflow_id: null,
    approved_at: null,
    user_id: 301,
    state: 'active'
  }
]);

export const evaluationMeasuresStore = ref<ScorecardEvaluationMeasure[]>([
  {
    id: 1,
    uuid: 'sem-1',
    entity_id: 20,
    scorecard_evaluation_id: 6,
    scorecard_measure_id: 12,
    measure_label: 'Examiner Turnaround (IP01)',
    unit_label: 'days',
    target_value: 5,
    actual_value: 4.8,
    rating_scale_point_id: null,
    level_value: null,
    achievement_percent: 100,
    is_bonus: false,
    effective_weight_percent: 38,
    weighted_score: 38,
    evaluator_note: 'Verified from e-licensing timestamp extract.',
    state: 'active'
  },
  {
    id: 2,
    uuid: 'sem-2',
    entity_id: 20,
    scorecard_evaluation_id: 6,
    scorecard_measure_id: 13,
    measure_label: 'Verified Licence Files (IP05)',
    unit_label: 'files',
    target_value: 320,
    actual_value: 336,
    rating_scale_point_id: null,
    level_value: null,
    achievement_percent: 100,
    is_bonus: false,
    effective_weight_percent: 37,
    weighted_score: 37,
    evaluator_note: 'Exceeded H1 file quota by 16 files.',
    state: 'active'
  },
  {
    id: 6,
    uuid: 'sem-6',
    entity_id: 20,
    scorecard_evaluation_id: 6,
    scorecard_measure_id: 10,
    measure_label: 'Justified Complaints (Banded)',
    unit_label: 'complaints',
    target_value: 0,
    actual_value: 1,
    rating_scale_point_id: 10,
    level_value: 3,
    achievement_percent: 74.4,
    is_bonus: false,
    effective_weight_percent: 25,
    weighted_score: 18.6,
    evaluator_note: '1 minor inquiry resolved within 24 hours.',
    state: 'active'
  },
  {
    id: 3,
    uuid: 'sem-3',
    entity_id: 20,
    scorecard_evaluation_id: 1,
    scorecard_measure_id: 7,
    measure_label: 'Licence Turnaround (IP01)',
    unit_label: 'days',
    target_value: 5,
    actual_value: 4.9,
    rating_scale_point_id: 9,
    level_value: 4,
    achievement_percent: 100,
    is_bonus: false,
    effective_weight_percent: 40,
    weighted_score: 40,
    evaluator_note: 'All teams averaged below 5.0 working days.',
    state: 'active'
  },
  {
    id: 7,
    uuid: 'sem-7',
    entity_id: 20,
    scorecard_evaluation_id: 1,
    scorecard_measure_id: 8,
    measure_label: 'Verified Licence Files (IP05)',
    unit_label: 'files',
    target_value: 1280,
    actual_value: 1120,
    rating_scale_point_id: null,
    level_value: null,
    achievement_percent: 77.33,
    is_bonus: false,
    effective_weight_percent: 60,
    weighted_score: 46.4,
    evaluator_note: 'Q1 seasonal dip offset by strong Q2 online intake.',
    state: 'active'
  },
  {
    id: 4,
    uuid: 'sem-4',
    entity_id: 20,
    scorecard_evaluation_id: 3,
    scorecard_measure_id: 1,
    measure_label: 'Citizen Satisfaction (C01)',
    unit_label: '%',
    target_value: 75,
    actual_value: 72.75,
    rating_scale_point_id: 10,
    level_value: 3.33,
    achievement_percent: 83.33,
    is_bonus: false,
    effective_weight_percent: 40,
    weighted_score: 33.333,
    evaluator_note: 'Graded by 3-member executive review panel (mean 3.33).',
    state: 'active'
  },
  {
    id: 8,
    uuid: 'sem-8',
    entity_id: 20,
    scorecard_evaluation_id: 3,
    scorecard_measure_id: 3,
    measure_label: 'Institutional Turnaround (IP01)',
    unit_label: 'days',
    target_value: 5.5,
    actual_value: 5.2,
    rating_scale_point_id: null,
    level_value: null,
    achievement_percent: 81.11,
    is_bonus: false,
    effective_weight_percent: 60,
    weighted_score: 48.667,
    evaluator_note: 'Rolled up across Licensing and Inspection work processes.',
    state: 'active'
  },
  {
    id: 5,
    uuid: 'sem-5',
    entity_id: 30,
    scorecard_evaluation_id: 5,
    scorecard_measure_id: 22,
    measure_label: 'Water Points Built (OC1a)',
    unit_label: 'points',
    target_value: 32,
    actual_value: 24,
    rating_scale_point_id: 11,
    level_value: 2,
    achievement_percent: 74,
    is_bonus: false,
    effective_weight_percent: 100,
    weighted_score: 74,
    evaluator_note: 'Data from two woredas verified by management committee.',
    state: 'active'
  }
]);

export const measureRatingsStore = ref<ScorecardEvaluationMeasureRating[]>([
  {
    id: 1,
    uuid: 'semr-1',
    entity_id: 20,
    scorecard_evaluation_measure_id: 4,
    evaluator_employee_id: 201,
    evaluator_committee_id: null,
    evaluator_party_id: null,
    rating_scale_point_id: 10,
    comment: 'Survey sample too small in two branches.',
    rated_at: '2027-01-14',
    state: 'active'
  },
  {
    id: 2,
    uuid: 'semr-2',
    entity_id: 20,
    scorecard_evaluation_measure_id: 4,
    evaluator_employee_id: 202,
    evaluator_committee_id: null,
    evaluator_party_id: null,
    rating_scale_point_id: 9,
    comment: 'Strong charter compliance in central branches.',
    rated_at: '2027-01-14',
    state: 'active'
  },
  {
    id: 3,
    uuid: 'semr-3',
    entity_id: 20,
    scorecard_evaluation_measure_id: 4,
    evaluator_employee_id: 203,
    evaluator_committee_id: null,
    evaluator_party_id: null,
    rating_scale_point_id: 10,
    comment: null,
    rated_at: '2027-01-14',
    state: 'active'
  },
  {
    id: 4,
    uuid: 'semr-4',
    entity_id: 30,
    scorecard_evaluation_measure_id: 5,
    evaluator_employee_id: null,
    evaluator_committee_id: 21,
    evaluator_party_id: null,
    rating_scale_point_id: 11,
    comment: 'Data from two woredas still provisional.',
    rated_at: '2027-01-12',
    state: 'active'
  },
  {
    id: 5,
    uuid: 'semr-5',
    entity_id: 20,
    scorecard_evaluation_measure_id: 3,
    evaluator_employee_id: 207,
    evaluator_committee_id: null,
    evaluator_party_id: null,
    rating_scale_point_id: 9,
    comment: 'Cross-directorate audit confirmed sub-5-day cycle.',
    rated_at: '2027-01-15',
    state: 'active'
  }
]);

export const evaluationActivitiesStore = ref<ScorecardEvaluationActivity[]>([
  {
    id: 1,
    uuid: 'sea-1',
    entity_id: 20,
    scorecard_evaluation_id: 7,
    scorecard_activity_id: 101,
    activity_name: 'Review 40 corporate files weekly',
    activity_group_lookup_value_id: 'objective',
    target_value: 40,
    actual_value: 38,
    achievement_percent: 95,
    rating_scale_point_id: 9,
    level_value: 4,
    weight_percent: 60,
    weighted_score: 57,
    evaluator_note: 'Consistent weekly throughput recorded in Form 4.',
    performance_survey_id: null,
    order: 1,
    state: 'active'
  },
  {
    id: 2,
    uuid: 'sea-2',
    entity_id: 20,
    scorecard_evaluation_id: 7,
    scorecard_activity_id: 102,
    activity_name: 'Draft one-window corporate SOP',
    activity_group_lookup_value_id: 'initiative',
    target_value: 1,
    actual_value: 1,
    achievement_percent: 100,
    rating_scale_point_id: 9,
    level_value: 4,
    weight_percent: 25,
    weighted_score: 25,
    evaluator_note: 'SOP adopted across all licensing counters.',
    performance_survey_id: 2,
    order: 2,
    state: 'active'
  },
  {
    id: 3,
    uuid: 'sea-3',
    entity_id: 20,
    scorecard_evaluation_id: 7,
    scorecard_activity_id: 103,
    activity_name: 'Complete service-charter clinic series',
    activity_group_lookup_value_id: 'learning_growth',
    target_value: 4,
    actual_value: 1,
    achievement_percent: 29.53,
    rating_scale_point_id: 12,
    level_value: 1,
    weight_percent: 15,
    weighted_score: 4.43,
    evaluator_note: '3 sessions deferred during gateway migration.',
    performance_survey_id: null,
    order: 3,
    state: 'active'
  }
]);

export const evaluationComponentsStore = ref<ScorecardEvaluationComponent[]>([
  {
    id: 1,
    uuid: 'sec-1',
    entity_id: 20,
    scorecard_evaluation_id: 3,
    evaluation_scheme_component_id: 1,
    component_label: 'Plan Achievement · System',
    performance_survey_id: null,
    weight_percent: 80,
    raw_score: 82,
    weighted_score: 65.6,
    state: 'active'
  },
  {
    id: 2,
    uuid: 'sec-2',
    entity_id: 20,
    scorecard_evaluation_id: 3,
    evaluation_scheme_component_id: 2,
    component_label: 'Criteria Rating · Stakeholder (Citizen Wing)',
    performance_survey_id: 1,
    weight_percent: 20,
    raw_score: 78.4,
    weighted_score: 15.68,
    state: 'active'
  },
  {
    id: 3,
    uuid: 'sec-3',
    entity_id: 20,
    scorecard_evaluation_id: 1,
    evaluation_scheme_component_id: 3,
    component_label: 'Plan Achievement · System',
    performance_survey_id: null,
    weight_percent: 100,
    raw_score: 86.4,
    weighted_score: 86.4,
    state: 'active'
  },
  {
    id: 5,
    uuid: 'sec-5',
    entity_id: 30,
    scorecard_evaluation_id: 5,
    evaluation_scheme_component_id: 1,
    component_label: 'Plan Achievement · System',
    performance_survey_id: null,
    weight_percent: 100,
    raw_score: 74,
    weighted_score: 74,
    state: 'active'
  }
]);

let evaluationSeq = 20;
let measureSeq = 30;
let ratingSeq = 30;
let componentSeq = 20;

export function nextEvaluationId() {
  evaluationSeq += 1;
  return evaluationSeq;
}

export function nextRatingId() {
  ratingSeq += 1;
  return ratingSeq;
}

/**
 * `SEV-<fiscal year>-<sequence>` (`SEV-2018EC-0002`): the fiscal-year key drops a half-year or
 * quarter suffix of the period code, and the sequence continues from the highest code in use, so a
 * deleted evaluation never frees a number that is then handed out twice.
 */
export function nextEvaluationCode(periodId: number): string {
  const period = findPeriod(periodId);
  const periodKey = period ? period.code.replace(/^PP-/, '').replace(/-(H|Q|M)\d+$/i, '') : 'GEN';
  const prefix = `SEV-${periodKey}-`;
  const highest = scorecardEvaluationsStore.value
    .filter(evaluation => evaluation.code.startsWith(prefix))
    .reduce((max, evaluation) => Math.max(max, Number(evaluation.code.slice(prefix.length)) || 0), 0);
  return `${prefix}${String(highest + 1).padStart(4, '0')}`;
}

export function findScorecard(scorecardId: number | null) {
  return scorecardsStore.value.find(scorecard => scorecard.id === scorecardId) || null;
}

export function isEmployeeScorecard(scorecard: ScorecardRecord | null): boolean {
  return scorecard ? getScorecardLevelById(scorecard.scorecard_level_id).subject === 'employee' : false;
}

export function isDuplicateEvaluation(scorecardId: number, periodId: number, excludeId?: number | null): boolean {
  return scorecardEvaluationsStore.value.some(scorecardEvaluation => scorecardEvaluation.id !== excludeId && scorecardEvaluation.scorecard_id === scorecardId && scorecardEvaluation.performance_period_id === periodId);
}

export function getAgreementStatus(scorecardId: number): AgreementStatus {
  const scorecard = findScorecard(scorecardId);
  if (!scorecard) {
    return { requiresAgreement: false, hasSignedAgreement: true, agreementCode: null };
  }
  if (!getScorecardLevelById(scorecard.scorecard_level_id).requires_agreement) {
    return { requiresAgreement: false, hasSignedAgreement: true, agreementCode: null };
  }
  const performanceAgreement = performanceAgreementsStore.value.find(performanceAgreement => performanceAgreement.scorecard_id === scorecardId && performanceAgreement.agreement_state === 'signed' && performanceAgreement.state === 'active');
  return {
    requiresAgreement: true,
    hasSignedAgreement: !!performanceAgreement,
    agreementCode: performanceAgreement?.code ?? null
  };
}

export function getEvaluationMeasures(evaluationId: number) {
  return evaluationMeasuresStore.value.filter(evaluationMeasure => evaluationMeasure.scorecard_evaluation_id === evaluationId && evaluationMeasure.state === 'active');
}

export function getEvaluationActivities(evaluationId: number) {
  return evaluationActivitiesStore.value.filter(evaluationActivity => evaluationActivity.scorecard_evaluation_id === evaluationId && evaluationActivity.state === 'active').sort((a, b) => a.order - b.order);
}

export function getEvaluationComponents(evaluationId: number) {
  return evaluationComponentsStore.value.filter(evaluationComponent => evaluationComponent.scorecard_evaluation_id === evaluationId && evaluationComponent.state === 'active');
}

export function getMeasureRatings(measureId: number) {
  return measureRatingsStore.value.filter(measureRating => measureRating.scorecard_evaluation_measure_id === measureId && measureRating.state === 'active');
}

/**
 * The achievement-level scale a panel rates on, resolved from data instead of a fixed id:
 * 1) the scale whose points the evaluation's framework uses in its `AchievementBand` rows;
 * 2) otherwise the first active `achievement_level` scale the evaluation's entity may use.
 */
export function resolvePanelScaleId(evaluation?: Pick<ScorecardEvaluation, 'performance_framework_id' | 'entity_id'> | null): number | null {
  if (evaluation) {
    const frameworkPointIds = new Set(achievementBandsStore.value.filter(achievementBand => achievementBand.performance_framework_id === evaluation.performance_framework_id && achievementBand.state === 'active').map(achievementBand => achievementBand.rating_scale_point_id));
    const bandPoint = ratingScalePointsStore.value.find(ratingScalePoint => frameworkPointIds.has(ratingScalePoint.id));
    if (bandPoint) {
      return bandPoint.rating_scale_id;
    }
  }
  const fallbackScale = ratingScalesStore.value.find(ratingScale => ratingScale.use_lookup_value_id === 'achievement_level' && isPickableReferenceRecord(ratingScale, evaluation ? evaluation.entity_id : undefined));
  return fallbackScale?.id ?? null;
}

export function getPanelPoints(evaluation?: Pick<ScorecardEvaluation, 'performance_framework_id' | 'entity_id'> | null) {
  const scaleId = resolvePanelScaleId(evaluation);
  if (scaleId === null) {
    return [];
  }
  return ratingScalePointsStore.value.filter(ratingScalePoint => ratingScalePoint.rating_scale_id === scaleId && ratingScalePoint.state === 'active').sort((a, b) => b.value - a.value);
}

/**
 * The scored (leaf) components of a scheme with the share each one carries in the result:
 * a top-level component keeps its weight; a sub-row of a grouping block gets
 * block weight x its weight / the sum of its siblings (`hr_pms-v9.sql` L826-827).
 * Grouping blocks themselves are not scored.
 */
export function getScoredSchemeComponents(schemeId: number) {
  const active = evaluationSchemeComponentsStore.value.filter(evaluationSchemeComponent => evaluationSchemeComponent.evaluation_scheme_id === schemeId && evaluationSchemeComponent.state === 'active').sort((a, b) => a.order - b.order);
  const scored: { component: EvaluationSchemeComponentRecord; effectiveWeight: number }[] = [];
  for (const component of active) {
    if (active.some(child => child.parent_id === component.id)) {
      continue;
    }
    if (component.parent_id === null) {
      scored.push({ component, effectiveWeight: component.weight_percent });
      continue;
    }
    const block = active.find(parent => parent.id === component.parent_id);
    const siblings = active.filter(sibling => sibling.parent_id === component.parent_id);
    const siblingSum = siblings.reduce((sum, sibling) => sum + sibling.weight_percent, 0);
    if (!block || siblingSum <= 0) {
      scored.push({ component, effectiveWeight: 0 });
      continue;
    }
    // Weights are stored to 2 decimals. Each sub-row is rounded on its own; the last sub-row of
    // the block takes what is left, so the sub-rows always add up to the block weight exactly
    // (three equal sub-rows of a 10.00 block give 3.33 + 3.33 + 3.34, never 9.99).
    const isLast = siblings[siblings.length - 1].id === component.id;
    const share = (sibling: EvaluationSchemeComponentRecord) => Math.round(block.weight_percent * sibling.weight_percent / siblingSum * 100) / 100;
    const effectiveWeight = isLast
      ? Math.round((block.weight_percent - siblings.slice(0, -1).reduce((sum, sibling) => sum + share(sibling), 0)) * 100) / 100
      : share(component);
    scored.push({ component, effectiveWeight });
  }
  return scored;
}

const PLAN_DRIVEN_TYPES = ['plan_achievement'];

function findSchemeComponent(componentId: number) {
  return evaluationSchemeComponentsStore.value.find(schemeComponent => schemeComponent.id === componentId) || null;
}

/** True when the component takes its score from the measured plan instead of raters. */
export function isPlanDrivenComponent(component: ScorecardEvaluationComponent): boolean {
  const schemeComponent = findSchemeComponent(component.evaluation_scheme_component_id);
  // A stored row whose scheme component no longer exists is read by its saved label.
  return schemeComponent ? PLAN_DRIVEN_TYPES.includes(schemeComponent.component_type_lookup_value_id) : component.component_label.toLowerCase().includes('plan');
}

/**
 * Why a stored component row no longer matches its scheme, or `null` when it does. The row is
 * shown with this note and kept exactly as stored: it is never rewritten to fit the scheme.
 */
export function getComponentMismatch(component: ScorecardEvaluationComponent, schemeId: number): string | null {
  const schemeComponent = findSchemeComponent(component.evaluation_scheme_component_id);
  if (!schemeComponent || schemeComponent.state !== 'active') {
    return 'This component is no longer in the scheme.';
  }
  if (schemeComponent.evaluation_scheme_id !== schemeId) {
    return 'This component belongs to a different scheme than the evaluation.';
  }
  const scored = getScoredSchemeComponents(schemeId).find(item => item.component.id === schemeComponent.id);
  if (!scored) {
    return 'The scheme now treats this row as a block header, which is not scored.';
  }
  if (Math.abs(scored.effectiveWeight - component.weight_percent) > 0.005) {
    return `Stored weight ${component.weight_percent.toFixed(2)}% differs from the scheme's ${scored.effectiveWeight.toFixed(2)}%.`;
  }
  return null;
}

/** Scored components that still have no result. The total cannot be computed while any exist. */
export function getPendingComponents(evaluationId: number) {
  return getEvaluationComponents(evaluationId).filter(component => component.raw_score === null);
}

/** Measure rows with no actual yet: they add nothing to the plan score. */
export function getUnmeasuredRows(evaluationId: number) {
  return getEvaluationMeasures(evaluationId).filter(measure => measure.achievement_percent === null);
}

/** Readable name of a scheme component (`Criteria Rating · Supervisor`). */
function schemeComponentLabel(component: EvaluationSchemeComponentRecord): string {
  const words = (value: string) => value.replace(/_/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
  return `${words(component.component_type_lookup_value_id)} · ${words(component.evaluator_source_lookup_value_id)}`;
}

export function findScalePoint(pointId: number | null) {
  return pointId && ratingScalePointsStore.value.find(ratingScalePoint => ratingScalePoint.id === pointId) || null;
}

export function averagePanelRatings(pointIds: number[], points = getPanelPoints()) {
  if (pointIds.length === 0 || points.length === 0) {
    return { meanLevelValue: null, nearestPoint: null };
  }
  const levels = [];
  for (const pointId of pointIds) {
    const ratingScalePoint = ratingScalePointsStore.value.find(ratingScalePoint => ratingScalePoint.id === pointId);
    if (ratingScalePoint) {
      levels.push(ratingScalePoint.value);
    }
  }
  if (levels.length === 0) {
    return { meanLevelValue: null, nearestPoint: null };
  }
  const meanLevelValue = Math.round(levels.reduce((sum, level) => sum + level, 0) / levels.length * 100) / 100;
  const orderedPoints = [...points].sort((a, b) => a.value - b.value);
  let rating = orderedPoints[0];
  let nearest = Math.abs(rating.value - meanLevelValue);
  for (const point of orderedPoints.slice(1)) {
    const smallestGap = Math.abs(point.value - meanLevelValue);
    if (smallestGap < nearest - 1e-9) {
      rating = point;
      nearest = smallestGap;
    }
  }
  return { meanLevelValue: meanLevelValue, nearestPoint: rating };
}

export function describeEvaluator(rating: ScorecardEvaluationMeasureRating) {
  if (rating.evaluator_employee_id) {
    const employee = findEmployee(rating.evaluator_employee_id);
    return {
      label: employee ? `${employee.name} (${employee.code})` : `Employee #${rating.evaluator_employee_id}`,
      kindLabel: 'Employee'
    };
  }
  if (rating.evaluator_committee_id) {
    const committee = findCommittee(rating.evaluator_committee_id);
    return {
      label: committee ? `${committee.name} (${committee.code})` : `Committee #${rating.evaluator_committee_id}`,
      kindLabel: 'Committee'
    };
  }
  if (rating.evaluator_party_id) {
    const party = findParty(rating.evaluator_party_id);
    return {
      label: party ? `${party.name} (${party.code})` : `Party #${rating.evaluator_party_id}`,
      kindLabel: 'External Reviewer'
    };
  }
  return { label: 'Evaluator', kindLabel: '—' };
}

export function recomputeEvaluation(evaluation: ScorecardEvaluation): void {
  const scorecard = findScorecard(evaluation.scorecard_id);
  const frameworkPolicy = getFrameworkPolicy(evaluation.performance_framework_id);
  const evaluationMeasures = getEvaluationMeasures(evaluation.id);
  const evaluationActivities = getEvaluationActivities(evaluation.id);
  let earned = 0;
  let bonus = 0;
  if (evaluationMeasures.length > 0) {
    for (const evaluationMeasure of evaluationMeasures) {
      const weighted = evaluationMeasure.achievement_percent !== null ? Math.round(evaluationMeasure.achievement_percent * evaluationMeasure.effective_weight_percent / 100 * 1000) / 1000 : 0;
      evaluationMeasure.weighted_score = evaluationMeasure.achievement_percent !== null ? weighted : null;
      if (evaluationMeasure.is_bonus) {
        bonus += weighted;
      }
      else {
        earned += weighted;
      }
    }
  }
  else if (evaluationActivities.length > 0) {
    for (const evaluationActivity of evaluationActivities) {
      const weighted = evaluationActivity.achievement_percent !== null ? Math.round(evaluationActivity.achievement_percent * evaluationActivity.weight_percent / 100 * 1000) / 1000 : 0;
      evaluationActivity.weighted_score = evaluationActivity.achievement_percent !== null ? weighted : null;
      earned += weighted;
    }
  }
  const weighted = Math.min(bonus, frameworkPolicy.bonus_cap_percent);
  evaluation.plan_score = Math.round((earned + weighted) * 100) / 100;
  if (isEmployeeScorecard(scorecard)) {
    evaluation.total_score = null;
    evaluation.rating_level_id = null;
    return;
  }
  const evaluationComponents = getEvaluationComponents(evaluation.id);
  if (evaluationComponents.length > 0) {
    let total = 0;
    let pending = 0;
    for (const evaluationComponent of evaluationComponents) {
      if (isPlanDrivenComponent(evaluationComponent)) {
        evaluationComponent.raw_score = evaluation.plan_score;
      }
      else if (evaluationComponent.performance_survey_id) {
        const performanceSurvey = performanceSurveysStore.value.find(performanceSurvey => performanceSurvey.id === evaluationComponent.performance_survey_id);
        if (performanceSurvey?.result_score !== null && performanceSurvey?.result_score !== undefined) {
          evaluationComponent.raw_score = performanceSurvey.result_score;
        }
      }
      // A rated component with no result stays unrated (no borrowed or default score). The
      // total and its level are then left empty until every scored component has a result.
      if (evaluationComponent.raw_score === null) {
        evaluationComponent.weighted_score = null;
        pending += 1;
        continue;
      }
      evaluationComponent.weighted_score = Math.round(evaluationComponent.raw_score * evaluationComponent.weight_percent / 100 * 100) / 100;
      total += evaluationComponent.weighted_score;
    }
    evaluation.total_score = pending > 0 ? null : Math.round(total * 100) / 100;
  }
  else {
    evaluation.total_score = evaluation.plan_score;
  }
  const evaluationScheme = evaluationSchemesStore.value.find(evaluationScheme => evaluationScheme.id === evaluation.evaluation_scheme_id);
  const ratingLevel = resolveRatingLevel(evaluation.total_score, evaluation.performance_framework_id, evaluationScheme?.rating_level_set_id ?? null);
  evaluation.rating_level_id = ratingLevel?.id ?? null;
}

/**
 * The latest recorded actual of a measure inside the evaluated window. A `missing` entry or one
 * outside the window does not count.
 */
function findWindowActual(scorecardMeasureId: number, periodId: number) {
  const period = findPeriod(periodId);
  return scorecardMeasureActualsStore.value
    .filter(actual => actual.scorecard_measure_id === scorecardMeasureId
      && actual.state === 'active'
      && actual.data_state !== 'missing'
      && actual.actual_value !== null
      && (!period || (actual.bucket_start >= period.period_start && actual.bucket_end <= period.period_end)))
    .sort((a, b) => b.bucket_end.localeCompare(a.bucket_end))[0] || null;
}

export function seedEvaluationLines(evaluation: ScorecardEvaluation): void {
  const scorecard = findScorecard(evaluation.scorecard_id);
  if (scorecard && getEvaluationMeasures(evaluation.id).length === 0) {
    // One row per measure placed on the evaluated scorecard, with its own weight. Target and
    // actual come from the recorded actuals of the window; a measure with no actual stays
    // unmeasured (empty achievement) instead of being assumed on target.
    for (const measure of getScorecardMeasures(scorecard.id)) {
      const windowActual = findWindowActual(measure.id, evaluation.performance_period_id);
      const target = windowActual?.target_value ?? measure.target_value;
      const actual = windowActual?.actual_value ?? null;
      const achievement = computeMeasureAchievementPercent(actual, target, measure.polarity);
      const capped = achievement === null ? null : Math.min(100, Math.max(0, achievement));
      measureSeq += 1;
      evaluationMeasuresStore.value.push({
        id: measureSeq,
        uuid: `sem-${measureSeq}`,
        entity_id: evaluation.entity_id,
        scorecard_evaluation_id: evaluation.id,
        scorecard_measure_id: measure.id,
        measure_label: measure.name,
        unit_label: measure.unit,
        target_value: target,
        actual_value: actual,
        rating_scale_point_id: null,
        level_value: null,
        achievement_percent: capped,
        is_bonus: measure.is_bonus,
        effective_weight_percent: measure.weight_percent,
        weighted_score: capped === null ? null : Math.round(capped * measure.weight_percent / 100 * 1000) / 1000,
        evaluator_note: null,
        state: 'active'
      });
    }
  }
  if (!isEmployeeScorecard(scorecard) && getEvaluationComponents(evaluation.id).length === 0) {
    // Every scored component of the scheme, including sub-rows inside grouping blocks.
    // A scheme with no components seeds nothing: recomputeEvaluation then uses the plan score.
    for (const { component, effectiveWeight } of getScoredSchemeComponents(evaluation.evaluation_scheme_id)) {
      // Rated components start unrated (null) until a survey or panel result arrives;
      // recomputeEvaluation fills the plan-driven ones from the plan score.
      componentSeq += 1;
      evaluationComponentsStore.value.push({
        id: componentSeq,
        uuid: `sec-${componentSeq}`,
        entity_id: evaluation.entity_id,
        scorecard_evaluation_id: evaluation.id,
        evaluation_scheme_component_id: component.id,
        component_label: schemeComponentLabel(component),
        performance_survey_id: null,
        weight_percent: effectiveWeight,
        raw_score: null,
        weighted_score: null,
        state: 'active'
      });
    }
  }
  recomputeEvaluation(evaluation);
}

/** Removes an evaluation together with its measure rows, panel grades, activities and components. */
export function removeEvaluation(evaluationId: number): void {
  const measureIds = new Set(evaluationMeasuresStore.value.filter(measure => measure.scorecard_evaluation_id === evaluationId).map(measure => measure.id));
  measureRatingsStore.value = measureRatingsStore.value.filter(rating => !measureIds.has(rating.scorecard_evaluation_measure_id));
  evaluationMeasuresStore.value = evaluationMeasuresStore.value.filter(measure => measure.scorecard_evaluation_id !== evaluationId);
  evaluationActivitiesStore.value = evaluationActivitiesStore.value.filter(activity => activity.scorecard_evaluation_id !== evaluationId);
  evaluationComponentsStore.value = evaluationComponentsStore.value.filter(component => component.scorecard_evaluation_id !== evaluationId);
  scorecardEvaluationsStore.value = scorecardEvaluationsStore.value.filter(evaluation => evaluation.id !== evaluationId);
}

/** True once measure, activity or component rows exist: scorecard and scheme can no longer change. */
export function hasEvaluationLines(evaluationId: number): boolean {
  return getEvaluationMeasures(evaluationId).length > 0 || getEvaluationActivities(evaluationId).length > 0 || getEvaluationComponents(evaluationId).length > 0;
}

// ─── Pickers: one filter for the quick-create modal and the full form ────────
// Active, not rejected, platform seed or inside the record's entity lineage; a value already
// saved on the record (`keepId`) stays listed.

const SCHEME_SUBJECT_BY_SCORECARD: Record<ScorecardSubjectType, EvaluationSubject[]> = {
  entity: ['organisation'],
  organization_unit: ['organization_unit'],
  committee: ['committee'],
  team: ['team'],
  initiative: ['initiative'],
  employee: ['employee', 'unit_leader'],
  strategic_theme: ['strategic_theme']
};

const keyOf = (value: number | string | null | undefined) => value === null || value === undefined || value === '' ? null : Number(value);
const inLineage = (entityId: number | null, recordEntityId: number) => entityId === null || getEntityLineageIds(entityId).includes(recordEntityId);

export function getEvaluationScorecardOptions(entityId: number | string | null | undefined, keepId?: number | string | null): SelectOption[] {
  const entity = keyOf(entityId);
  const keep = keyOf(keepId);
  return scorecardsStore.value
    .filter(scorecard => scorecard.id === keep || (scorecard.state === 'active' && (entity === null || scorecard.entity_id === entity)))
    .map(scorecard => ({ value: String(scorecard.id), label: `${scorecard.name} (${scorecard.code})` }));
}

export function getEvaluationPeriodOptions(entityId: number | string | null | undefined, keepId?: number | string | null): SelectOption[] {
  const entity = keyOf(entityId);
  const keep = keyOf(keepId);
  return getPeriods()
    .filter(period => period.id === keep || (period.state === 'active' && inLineage(entity, period.entity_id)))
    .map(period => ({ value: String(period.id), label: `${period.name} (${period.code})` }));
}

/** Schemes the scorecard's kind of subject can be scored with. */
export function getEvaluationSchemeOptions(entityId: number | string | null | undefined, scorecardId: number | string | null | undefined, keepId?: number | string | null): SelectOption[] {
  const keep = keyOf(keepId);
  const scorecard = findScorecard(keyOf(scorecardId));
  const subjects = scorecard ? SCHEME_SUBJECT_BY_SCORECARD[getScorecardLevelById(scorecard.scorecard_level_id).subject] : null;
  return evaluationSchemesStore.value
    .filter(scheme => scheme.id === keep || (isPickableReferenceRecord(scheme, keyOf(entityId) ?? undefined) && (!subjects || subjects.includes(scheme.subject_lookup_value_id))))
    .map(scheme => ({ value: String(scheme.id), label: `${scheme.name} (${scheme.code})` }));
}

export function getEvaluationCommitteeOptions(entityId: number | string | null | undefined, keepId?: number | string | null): SelectOption[] {
  const entity = keyOf(entityId);
  const keep = keyOf(keepId);
  return getCommittees()
    .filter(committee => committee.id === keep || inLineage(entity, committee.entity_id))
    .map(committee => ({ value: String(committee.id), label: `${committee.name} (${committee.code})` }));
}

export function getEvaluationEmployeeOptions(entityId: number | string | null | undefined, keepId?: number | string | null): SelectOption[] {
  const entity = keyOf(entityId);
  const keep = keyOf(keepId);
  return getEmployees()
    .filter(employee => employee.id === keep || entity === null || employee.entity_id === entity)
    .map(employee => ({ value: String(employee.id), label: `${employee.name} (${employee.code})` }));
}

export function getEvaluationTemplateOptions(): SelectOption[] {
  return pmsFormTemplatesCatalog.map(template => ({ value: String(template.id), label: `${template.name} (${template.code})` }));
}

export function isEvaluationOptionListed(options: SelectOption[], value: number | string | null | undefined): boolean {
  return value === null || value === undefined || value === '' ? true : options.some(option => option.value === String(value));
}

/** Valid moves between evaluation statuses (`SCORECARD_EVALUATION_STATE`). */
export const EVALUATION_TRANSITIONS: Record<EvaluationState, EvaluationState[]> = {
  draft: ['computed'],
  computed: ['under_review', 'verified', 'reopened'],
  under_review: ['verified', 'reopened'],
  verified: ['approved', 'reopened'],
  approved: ['reopened'],
  reopened: ['computed', 'verified']
};

export function describeSubject(evaluation: ScorecardEvaluation) {
  const scorecard = findScorecard(evaluation.scorecard_id);
  return scorecard ? resolveScorecardSubjectDisplay(scorecard) : {
    subjectKindLabel: 'Scorecard',
    subjectName: `Scorecard #${evaluation.scorecard_id}`,
    subjectSub: evaluation.code
  };
}

export function getEvaluatorOptions(kind: EvaluatorKind, entityId?: number | null): SelectOption[] {
  return kind === 'employee' ? getEmployees().filter(employee => !entityId || employee.entity_id === entityId).map(employee => ({ value: String(employee.id), label: `${employee.name} (${employee.code})` })) : kind === 'committee' ? getCommittees().filter(committee => !entityId || committee.entity_id === entityId).map(committee => ({ value: String(committee.id), label: `${committee.name} (${committee.code})` })) : partyRefs.map(party => ({ value: String(party.id), label: `${party.name} (${party.code})` }));
}
