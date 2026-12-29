import { ref } from 'vue';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import type { UploadedDocumentFile } from '../../components/common/forms/FormFileUpload.vue';
import { makeAttachment, findPeriod, findEmployee, findCommittee, findParty, resolveRatingLevel, getPeriods, getEmployees } from './evaluationSharedData';
import { isPickableReferenceRecord, getEntityLineageIds } from './ratingScaleData';
import { evaluationSchemeComponentsStore, evaluationSchemesStore } from './evaluationSchemeData';
import { pmsTeamsCatalog, scorecardsStore } from './scorecardData';
import { scorecardEvaluationsStore, getScoredSchemeComponents } from './scorecardEvaluationData';
import { summariseAppliedCases, specialCasesStore, type CaseTreatment } from './evaluationExceptionData';

// ═════════════════════════════════════════════════════════════════════════════
// HR SECTION 14.8 EVALUATION — APPRAISALS (4 SQL TABLES)
// Authoritative SQL: PMS/hr_pms-v9.sql (`#14.8 Evaluation`)
// Tables: Appraisal, AppraisalComponent, AppraisalCriterionRating, PerformanceFinding
// ═════════════════════════════════════════════════════════════════════════════

export type AppraisalState = 'not_started' | 'self_review' | 'team_review' | 'supervisor_review' | 'calibration' | 'awaiting_acknowledgment' | 'acknowledged' | 'disputed' | 'completed';
export type AppraisalSubject = 'employee' | 'unit_leader';
export type EvaluationBasis = 'normal' | 'partial_service' | 'carried_forward' | 'probation' | 'transferred_in' | 'not_evaluated';
export type ComponentState = 'pending' | 'submitted' | 'waived';
export type FindingKind = 'strength' | 'gap';
export type FindingDomain = 'attitude' | 'skill' | 'knowledge' | 'process' | 'organization' | 'resource';
export type FindingSource = 'self' | 'supervisor' | 'committee';
export type EmployeeAgreement = 'agreed' | 'disagreed';

export interface RaterDisplay {
  raterLabel: string;
  isAnonymousMasked: boolean;
  commentText: string;
}

export interface Appraisal {
  id: number;
  uuid: string;
  code: string;
  entity_id: number;
  performance_period_id: number;
  employee_id: number;
  scorecard_id: number | null;
  evaluation_scheme_id: number;
  subject_lookup_value_id: AppraisalSubject;
  organization_unit_id: number;
  job_position_id: number | null;
  job_grade_id: number | null;
  appraiser_employee_id: number | null;
  appraisal_state_lookup_value_id: AppraisalState;
  evaluation_basis_lookup_value_id: EvaluationBasis;
  months_in_service: number | null;
  carried_from_appraisal_id: number | null;
  external_result_note: string | null;
  plan_score: number | null;
  criteria_score: number | null;
  total_score: number | null;
  calibrated_score: number | null;
  appraisal_calibration_id: number | null;
  calibration_note: string | null;
  rating_level_id: number | null;
  improvement_note: string | null;
  appraiser_summary: string | null;
  employee_agreement_lookup_value_id: EmployeeAgreement | null;
  exceptional_accomplishments: string | null;
  employee_comment: string | null;
  disagreement_reason: string | null;
  employee_signed_at: string | null;
  appraiser_signed_at: string | null;
  approved_by_employee_id: number | null;
  approved_at: string | null;
  evaluation_extension_request_id: number | null;
  performance_special_case_id: number | null;
  performance_framework_id: number;
  performance_form_template_id: number | null;
  is_distribution_exception: boolean;
  distribution_exception_reason: string | null;
  distribution_exception_approved_by_employee_id: number | null;
  distribution_exception_approved_at: string | null;
  legacy_import_batch_id: number | null;
  workflow_id: number | null;
  signed_sheet_attachments: UploadedDocumentFile[];
  user_id: number;
  state: 'active' | 'inactive';
}

export interface AppraisalComponent {
  id: number;
  uuid: string;
  entity_id: number;
  appraisal_id: number;
  evaluation_scheme_component_id: number;
  evaluator_employee_id: number | null;
  performance_team_id: number | null;
  evaluator_committee_id: number | null;
  evaluator_party_id: number | null;
  scorecard_evaluation_id: number | null;
  component_state_lookup_value_id: ComponentState;
  weight_percent: number;
  raw_score: number | null;
  weighted_score: number | null;
  comments: string | null;
  submitted_at: string | null;
  state: 'active' | 'inactive';
}

export interface AppraisalCriterionRating {
  id: number;
  uuid: string;
  entity_id: number;
  appraisal_component_id: number;
  evaluation_criterion_id: number;
  rating_scale_point_id: number;
  weight_percent: number;
  weighted_score: number;
  comment: string | null;
  state: 'active' | 'inactive';
}

export interface PerformanceFinding {
  id: number;
  uuid: string;
  entity_id: number;
  scorecard_id: number | null;
  appraisal_id: number | null;
  source_lookup_value_id: FindingSource;
  kind_lookup_value_id: FindingKind;
  domain_lookup_value_id: FindingDomain | null;
  competency_lookup_value_id: string | null;
  description: string;
  order: number;
  user_id: number;
  state: 'active' | 'inactive';
}

export const appraisalStateOptions: { value: AppraisalState; label: string }[] = [
  { value: 'not_started', label: 'Not Started' },
  { value: 'self_review', label: 'Self Review' },
  { value: 'team_review', label: 'Team Review' },
  { value: 'supervisor_review', label: 'Supervisor Review' },
  { value: 'calibration', label: 'Calibration' },
  { value: 'awaiting_acknowledgment', label: 'Awaiting Acknowledgment' },
  { value: 'acknowledged', label: 'Acknowledged' },
  { value: 'disputed', label: 'Disputed' },
  { value: 'completed', label: 'Completed' }
];

export const appraisalSubjectOptions: { value: AppraisalSubject; label: string }[] = [{ value: 'employee', label: 'Employee' }, { value: 'unit_leader', label: 'Unit Leader' }];

export const evaluationBasisOptions: { value: EvaluationBasis; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'partial_service', label: 'Partial Service' },
  { value: 'carried_forward', label: 'Carried Forward' },
  { value: 'probation', label: 'Probation' },
  { value: 'transferred_in', label: 'Transferred In' },
  { value: 'not_evaluated', label: 'Not Evaluated' }
];

export const componentStateOptions: { value: ComponentState; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'waived', label: 'Waived' }
];

export const findingKindOptions: { value: FindingKind; label: string }[] = [{ value: 'strength', label: 'Strength' }, { value: 'gap', label: 'Gap' }];

export const findingDomainOptions: { value: FindingDomain; label: string }[] = [
  { value: 'attitude', label: 'Attitude' },
  { value: 'skill', label: 'Skill' },
  { value: 'knowledge', label: 'Knowledge' },
  { value: 'process', label: 'Process' },
  { value: 'organization', label: 'Organization' },
  { value: 'resource', label: 'Resource' }
];

export function appraisalStateLabel(state: AppraisalState): string {
  return appraisalStateOptions.find(appraisalStateOption => appraisalStateOption.value === state)?.label ?? state;
}

export function appraisalStateColor(state: AppraisalState): BadgeColor {
  switch (state) {
    case 'completed': return 'success';
    case 'acknowledged': return 'indigo';
    case 'disputed': return 'error';
    case 'awaiting_acknowledgment':
    case 'calibration': return 'warning';
    case 'supervisor_review':
    case 'team_review':
    case 'self_review': return 'primary';
    case 'not_started':
    default: return 'blue';
  }
}

export function evaluationBasisLabel(basis: EvaluationBasis): string {
  return evaluationBasisOptions.find(evaluationBasisOption => evaluationBasisOption.value === basis)?.label ?? basis;
}

export function evaluationBasisColor(basis: EvaluationBasis): BadgeColor {
  switch (basis) {
    case 'normal': return 'primary';
    case 'partial_service': return 'blue';
    case 'carried_forward':
    case 'transferred_in': return 'indigo';
    case 'probation': return 'purple';
    case 'not_evaluated': return 'warning';
  }
}

export function componentStateLabel(state: ComponentState): string {
  return componentStateOptions.find(componentStateOption => componentStateOption.value === state)?.label ?? state;
}

export function componentStateColor(state: ComponentState): BadgeColor {
  switch (state) {
    case 'submitted': return 'success';
    case 'waived': return 'purple';
    case 'pending':
    default: return 'warning';
  }
}

export function findingDomainLabel(domain: FindingDomain | null): string {
  return domain ? findingDomainOptions.find(findingDomainOption => findingDomainOption.value === domain)?.label ?? domain : 'Unclassified';
}

export function basisFromTreatment(treatment: CaseTreatment): EvaluationBasis {
  switch (treatment) {
    case 'prorate': return 'partial_service';
    case 'carry_forward_previous': return 'carried_forward';
    case 'use_probation_result': return 'probation';
    case 'import_previous_office': return 'transferred_in';
    case 'not_evaluated': return 'not_evaluated';
    case 'evaluate_normally':
    default: return 'normal';
  }
}

/** The employee's latest appraisal with a result in a period that started before this one. */
export function findPreviousAppraisal(employeeId: number, periodId: number): Appraisal | null {
  const start = findPeriod(periodId)?.period_start;
  if (!start) return null;
  return appraisalsStore.value
    .filter(appraisal => appraisal.employee_id === employeeId && appraisal.state === 'active' && getFinalScore(appraisal) !== null)
    .map(appraisal => ({ appraisal, start: findPeriod(appraisal.performance_period_id)?.period_start ?? '' }))
    .filter(row => row.start !== '' && row.start < start)
    .sort((a, b) => b.start.localeCompare(a.start))[0]?.appraisal ?? null;
}

/** Appraisal states after sign-off: the record is frozen and exception changes no longer reach it. */
export const SIGNED_OFF_APPRAISAL_STATES: AppraisalState[] = ['acknowledged', 'completed'];

/**
 * Carries the employee's applied special cases onto their appraisals for one period: the last
 * applied case sets the evaluation basis, the qualifying months and the case link.
 * Signed-off appraisals are left alone (`frozen`). When no applied case is left, appraisals that
 * still point at a withdrawn case are returned as `stale` and NOT changed: what they fall back to
 * is a business decision, not something to guess here.
 */
export function writeAppliedCasesToAppraisals(employeeId: number, periodId: number) {
  const last = summariseAppliedCases(employeeId, periodId).lastAppliedCase;
  const updated: Appraisal[] = [];
  const frozen: Appraisal[] = [];
  const stale: Appraisal[] = [];
  const missingPrevious: Appraisal[] = [];
  const unlinked: Appraisal[] = [];
  for (const appraisal of appraisalsStore.value) {
    if (appraisal.employee_id !== employeeId || appraisal.performance_period_id !== periodId) continue;
    if (!last) {
      const linked = specialCasesStore.value.find(specialCase => specialCase.id === appraisal.performance_special_case_id);
      if (linked && linked.case_state_lookup_value_id !== 'applied') stale.push(appraisal);
      continue;
    }
    if (SIGNED_OFF_APPRAISAL_STATES.includes(appraisal.appraisal_state_lookup_value_id)) {
      if (appraisal.performance_special_case_id !== last.id) frozen.push(appraisal);
      continue;
    }
    appraisal.evaluation_basis_lookup_value_id = basisFromTreatment(last.treatment_lookup_value_id);
    if (last.qualifying_service_months !== null) appraisal.months_in_service = last.qualifying_service_months;
    appraisal.performance_special_case_id = last.id;
    // A carried-forward result points at the employee's latest earlier appraisal that has a
    // result. A link already chosen by hand is kept; with no earlier result it stays empty.
    if (last.treatment_lookup_value_id === 'carry_forward_previous') {
      if (appraisal.carried_from_appraisal_id === null) {
        const earlier = findPreviousAppraisal(employeeId, periodId);
        if (earlier) appraisal.carried_from_appraisal_id = earlier.id;
        else missingPrevious.push(appraisal);
      }
    } else if (appraisal.carried_from_appraisal_id !== null) {
      // The link belongs to a carried-forward result only; any other treatment removes it.
      appraisal.carried_from_appraisal_id = null;
      unlinked.push(appraisal);
    }
    updated.push(appraisal);
  }
  return { last, updated, frozen, stale, missingPrevious, unlinked };
}

/** Tells the user what an applied or withdrawn case did to the employee's appraisal. */
export function describeAppraisalEffect(employeeId: number, periodId: number): string {
  const effect = writeAppliedCasesToAppraisals(employeeId, periodId);
  const codes = (rows: { code: string }[]) => rows.map((row) => row.code).join(', ');
  const notes: string[] = [];
  if (effect.updated.length > 0) notes.push(`Appraisal ${codes(effect.updated)} now uses the treatment of ${effect.last?.code}.`);
  if (effect.unlinked.length > 0) notes.push(`The carried-forward link on ${codes(effect.unlinked)} was removed.`);
  if (effect.missingPrevious.length > 0) notes.push(`${codes(effect.missingPrevious)} has no earlier appraisal to carry forward; pick one on the appraisal.`);
  if (effect.frozen.length > 0) notes.push(`${codes(effect.frozen)} is signed off and was not changed.`);
  if (effect.stale.length > 0) notes.push(`${codes(effect.stale)} still shows the withdrawn case; review its evaluation basis.`);
  if (notes.length === 0 && effect.last) notes.push('No appraisal exists yet; the treatment is used when one is created.');
  return notes.join(' ');
}

export const appraisalsStore = ref<Appraisal[]>([
  {
    id: 142,
    uuid: 'apr-2018ec-0142',
    code: 'APR-2018EC-0142',
    entity_id: 20,
    performance_period_id: 2,
    employee_id: 204,
    scorecard_id: 3,
    evaluation_scheme_id: 4,
    subject_lookup_value_id: 'employee',
    organization_unit_id: 51,
    job_position_id: 83,
    job_grade_id: 3,
    appraiser_employee_id: 202,
    appraisal_state_lookup_value_id: 'completed',
    evaluation_basis_lookup_value_id: 'normal',
    months_in_service: 6,
    carried_from_appraisal_id: null,
    external_result_note: null,
    plan_score: 93.6,
    criteria_score: 88,
    total_score: 91.92,
    calibrated_score: null,
    appraisal_calibration_id: 1,
    calibration_note: null,
    rating_level_id: 2,
    improvement_note: '<p>Mentor junior examiners on multi-branch corporate filings in H2.</p>',
    appraiser_summary: '<p>Consistently exceeded H1 file turnaround and quality targets with strong 1-to-5 peer collaboration.</p>',
    employee_agreement_lookup_value_id: 'agreed',
    exceptional_accomplishments: 'Authored quick-reference TIN validation checklist adopted across all licensing counters.',
    employee_comment: 'Agree with the H1 evaluation and H2 coaching focus.',
    disagreement_reason: null,
    employee_signed_at: '2027-01-21',
    appraiser_signed_at: '2027-01-20',
    approved_by_employee_id: 201,
    approved_at: '2027-01-22',
    evaluation_extension_request_id: null,
    performance_special_case_id: null,
    performance_framework_id: 1,
    performance_form_template_id: 3,
    is_distribution_exception: false,
    distribution_exception_reason: null,
    distribution_exception_approved_by_employee_id: null,
    distribution_exception_approved_at: null,
    legacy_import_batch_id: null,
    workflow_id: 703,
    signed_sheet_attachments: [makeAttachment(931, 'APR-2018EC-0142_Signed_Appraisal_Form14.pdf', 'Selamawit Kebede', '2027-01-21')],
    user_id: 202,
    state: 'active'
  },
  {
    id: 143,
    uuid: 'apr-2018ec-0143',
    code: 'APR-2018EC-0143',
    entity_id: 20,
    performance_period_id: 2,
    employee_id: 205,
    scorecard_id: null,
    evaluation_scheme_id: 4,
    subject_lookup_value_id: 'employee',
    organization_unit_id: 51,
    job_position_id: 83,
    job_grade_id: 4,
    appraiser_employee_id: 202,
    appraisal_state_lookup_value_id: 'disputed',
    evaluation_basis_lookup_value_id: 'partial_service',
    months_in_service: 5,
    carried_from_appraisal_id: null,
    external_result_note: null,
    plan_score: 58,
    criteria_score: 66,
    total_score: 60.4,
    calibrated_score: null,
    appraisal_calibration_id: null,
    calibration_note: null,
    rating_level_id: 4,
    improvement_note: '<p>Enroll in H2 remedial coaching plan on weekly file backlog closure and written refusal notices.</p>',
    appraiser_summary: '<p>Prorated for 22 certified medical leave days (PSC-2018EC-0032); unclosed Q2 file backlog lowered task delivery below 65%.</p>',
    employee_agreement_lookup_value_id: 'disagreed',
    exceptional_accomplishments: null,
    employee_comment: 'Request review of October target proration denominator.',
    disagreement_reason: 'October portal downtime days coincided with my return from certified medical leave and were not excluded from weekly quota.',
    employee_signed_at: '2027-01-22',
    appraiser_signed_at: '2027-01-21',
    approved_by_employee_id: null,
    approved_at: null,
    evaluation_extension_request_id: null,
    performance_special_case_id: 2,
    performance_framework_id: 1,
    performance_form_template_id: 3,
    is_distribution_exception: false,
    distribution_exception_reason: null,
    distribution_exception_approved_by_employee_id: null,
    distribution_exception_approved_at: null,
    legacy_import_batch_id: null,
    workflow_id: 703,
    signed_sheet_attachments: [],
    user_id: 202,
    state: 'active'
  },
  {
    id: 144,
    uuid: 'apr-2018ec-0144',
    code: 'APR-2018EC-0144',
    entity_id: 20,
    performance_period_id: 2,
    employee_id: 206,
    scorecard_id: null,
    evaluation_scheme_id: 4,
    subject_lookup_value_id: 'employee',
    organization_unit_id: 51,
    job_position_id: 83,
    job_grade_id: 3,
    appraiser_employee_id: 202,
    appraisal_state_lookup_value_id: 'completed',
    evaluation_basis_lookup_value_id: 'carried_forward',
    months_in_service: 2,
    carried_from_appraisal_id: 1106,
    external_result_note: null,
    plan_score: null,
    criteria_score: null,
    total_score: 84,
    calibrated_score: null,
    appraisal_calibration_id: 1,
    calibration_note: null,
    rating_level_id: 2,
    improvement_note: null,
    appraiser_summary: '<p>Qualifying service 2.0 months (< 3.0 minimum) due to maternity leave PSC-2018EC-0031; prior half-year score 84.00 carried forward per Directive 404.</p>',
    employee_agreement_lookup_value_id: 'agreed',
    exceptional_accomplishments: null,
    employee_comment: 'Acknowledged statutory maternity carry-forward.',
    disagreement_reason: null,
    employee_signed_at: '2027-01-20',
    appraiser_signed_at: '2027-01-19',
    approved_by_employee_id: 201,
    approved_at: '2027-01-22',
    evaluation_extension_request_id: null,
    performance_special_case_id: 1,
    performance_framework_id: 1,
    performance_form_template_id: 3,
    is_distribution_exception: false,
    distribution_exception_reason: null,
    distribution_exception_approved_by_employee_id: null,
    distribution_exception_approved_at: null,
    legacy_import_batch_id: null,
    workflow_id: 703,
    signed_sheet_attachments: [],
    user_id: 202,
    state: 'active'
  },
  {
    id: 145,
    uuid: 'apr-2018ec-0145',
    code: 'APR-2018EC-0145',
    entity_id: 20,
    performance_period_id: 2,
    employee_id: 202,
    scorecard_id: 2,
    evaluation_scheme_id: 3,
    subject_lookup_value_id: 'unit_leader',
    organization_unit_id: 51,
    job_position_id: 82,
    job_grade_id: 2,
    appraiser_employee_id: 201,
    appraisal_state_lookup_value_id: 'acknowledged',
    evaluation_basis_lookup_value_id: 'normal',
    months_in_service: 6,
    carried_from_appraisal_id: null,
    external_result_note: null,
    plan_score: 86.4,
    criteria_score: 90,
    total_score: 87.48,
    calibrated_score: 85.5,
    appraisal_calibration_id: 1,
    calibration_note: 'Calibrated from 87.48 to 85.50 during directorate leadership alignment panel while retaining High band.',
    rating_level_id: 2,
    improvement_note: '<p>Accelerate H2 e-licensing API integration across regional desks.</p>',
    appraiser_summary: '<p>Strong directorate leadership reflected in 86.40% approved Licensing Directorate scorecard SEV-2018EC-0002.</p>',
    employee_agreement_lookup_value_id: 'agreed',
    exceptional_accomplishments: 'Led zero-downtime migration of 42,000 commercial registry files.',
    employee_comment: 'Agreed and signed.',
    disagreement_reason: null,
    employee_signed_at: '2027-01-22',
    appraiser_signed_at: '2027-01-21',
    approved_by_employee_id: null,
    approved_at: null,
    evaluation_extension_request_id: null,
    performance_special_case_id: null,
    performance_framework_id: 1,
    performance_form_template_id: 2,
    is_distribution_exception: false,
    distribution_exception_reason: null,
    distribution_exception_approved_by_employee_id: null,
    distribution_exception_approved_at: null,
    legacy_import_batch_id: null,
    workflow_id: 703,
    signed_sheet_attachments: [],
    user_id: 201,
    state: 'active'
  },
  {
    id: 107,
    uuid: 'apr-fy27-0107',
    code: 'APR-FY27-0107',
    entity_id: 3,
    performance_period_id: 4,
    employee_id: 22,
    scorecard_id: 5,
    evaluation_scheme_id: 7,
    subject_lookup_value_id: 'employee',
    organization_unit_id: 6,
    job_position_id: 84,
    job_grade_id: 3,
    appraiser_employee_id: 44,
    appraisal_state_lookup_value_id: 'self_review',
    evaluation_basis_lookup_value_id: 'normal',
    months_in_service: 12,
    carried_from_appraisal_id: null,
    external_result_note: null,
    plan_score: 90,
    criteria_score: 86,
    total_score: 88.8,
    calibrated_score: null,
    appraisal_calibration_id: null,
    calibration_note: null,
    rating_level_id: 11,
    improvement_note: null,
    appraiser_summary: '<p>360-degree peer and supervisor behavioural review in progress.</p>',
    employee_agreement_lookup_value_id: null,
    exceptional_accomplishments: null,
    employee_comment: null,
    disagreement_reason: null,
    employee_signed_at: null,
    appraiser_signed_at: null,
    approved_by_employee_id: null,
    approved_at: null,
    evaluation_extension_request_id: null,
    performance_special_case_id: null,
    performance_framework_id: 2,
    performance_form_template_id: 4,
    is_distribution_exception: false,
    distribution_exception_reason: null,
    distribution_exception_approved_by_employee_id: null,
    distribution_exception_approved_at: null,
    legacy_import_batch_id: null,
    workflow_id: null,
    signed_sheet_attachments: [],
    user_id: 44,
    state: 'active'
  },
  {
    id: 1101,
    uuid: 'apr-2017ec-h1-204',
    code: 'APR-2017EC-H1-0204',
    entity_id: 20,
    performance_period_id: 11,
    employee_id: 204,
    scorecard_id: null,
    evaluation_scheme_id: 4,
    subject_lookup_value_id: 'employee',
    organization_unit_id: 51,
    job_position_id: 83,
    job_grade_id: 3,
    appraiser_employee_id: 202,
    appraisal_state_lookup_value_id: 'completed',
    evaluation_basis_lookup_value_id: 'normal',
    months_in_service: 6,
    carried_from_appraisal_id: null,
    external_result_note: null,
    plan_score: 89,
    criteria_score: 85.67,
    total_score: 88,
    calibrated_score: null,
    appraisal_calibration_id: null,
    calibration_note: null,
    rating_level_id: 2,
    improvement_note: null,
    appraiser_summary: null,
    employee_agreement_lookup_value_id: 'agreed',
    exceptional_accomplishments: null,
    employee_comment: null,
    disagreement_reason: null,
    employee_signed_at: '2026-01-20',
    appraiser_signed_at: '2026-01-19',
    approved_by_employee_id: 201,
    approved_at: '2026-01-22',
    evaluation_extension_request_id: null,
    performance_special_case_id: null,
    performance_framework_id: 1,
    performance_form_template_id: 3,
    is_distribution_exception: false,
    distribution_exception_reason: null,
    distribution_exception_approved_by_employee_id: null,
    distribution_exception_approved_at: null,
    legacy_import_batch_id: 3,
    workflow_id: null,
    signed_sheet_attachments: [],
    user_id: 202,
    state: 'active'
  },
  {
    id: 1102,
    uuid: 'apr-2017ec-h2-204',
    code: 'APR-2017EC-H2-0204',
    entity_id: 20,
    performance_period_id: 12,
    employee_id: 204,
    scorecard_id: null,
    evaluation_scheme_id: 4,
    subject_lookup_value_id: 'employee',
    organization_unit_id: 51,
    job_position_id: 83,
    job_grade_id: 3,
    appraiser_employee_id: 202,
    appraisal_state_lookup_value_id: 'completed',
    evaluation_basis_lookup_value_id: 'normal',
    months_in_service: 6,
    carried_from_appraisal_id: null,
    external_result_note: null,
    plan_score: 92,
    criteria_score: 88.67,
    total_score: 91,
    calibrated_score: null,
    appraisal_calibration_id: 5,
    calibration_note: null,
    rating_level_id: 2,
    improvement_note: null,
    appraiser_summary: null,
    employee_agreement_lookup_value_id: 'agreed',
    exceptional_accomplishments: null,
    employee_comment: null,
    disagreement_reason: null,
    employee_signed_at: '2026-07-18',
    appraiser_signed_at: '2026-07-17',
    approved_by_employee_id: 201,
    approved_at: '2026-07-19',
    evaluation_extension_request_id: null,
    performance_special_case_id: null,
    performance_framework_id: 1,
    performance_form_template_id: 3,
    is_distribution_exception: false,
    distribution_exception_reason: null,
    distribution_exception_approved_by_employee_id: null,
    distribution_exception_approved_at: null,
    legacy_import_batch_id: null,
    workflow_id: null,
    signed_sheet_attachments: [],
    user_id: 202,
    state: 'active'
  },
  {
    id: 1103,
    uuid: 'apr-2017ec-h1-205',
    code: 'APR-2017EC-H1-0205',
    entity_id: 20,
    performance_period_id: 11,
    employee_id: 205,
    scorecard_id: null,
    evaluation_scheme_id: 4,
    subject_lookup_value_id: 'employee',
    organization_unit_id: 51,
    job_position_id: 83,
    job_grade_id: 4,
    appraiser_employee_id: 202,
    appraisal_state_lookup_value_id: 'completed',
    evaluation_basis_lookup_value_id: 'normal',
    months_in_service: 6,
    carried_from_appraisal_id: null,
    external_result_note: null,
    plan_score: 61,
    criteria_score: 64.33,
    total_score: 62,
    calibrated_score: null,
    appraisal_calibration_id: null,
    calibration_note: null,
    rating_level_id: 4,
    improvement_note: null,
    appraiser_summary: null,
    employee_agreement_lookup_value_id: 'agreed',
    exceptional_accomplishments: null,
    employee_comment: null,
    disagreement_reason: null,
    employee_signed_at: '2026-01-21',
    appraiser_signed_at: '2026-01-20',
    approved_by_employee_id: 201,
    approved_at: '2026-01-22',
    evaluation_extension_request_id: null,
    performance_special_case_id: null,
    performance_framework_id: 1,
    performance_form_template_id: 3,
    is_distribution_exception: false,
    distribution_exception_reason: null,
    distribution_exception_approved_by_employee_id: null,
    distribution_exception_approved_at: null,
    legacy_import_batch_id: null,
    workflow_id: null,
    signed_sheet_attachments: [],
    user_id: 202,
    state: 'active'
  },
  {
    id: 1104,
    uuid: 'apr-2017ec-h2-205',
    code: 'APR-2017EC-H2-0205',
    entity_id: 20,
    performance_period_id: 12,
    employee_id: 205,
    scorecard_id: null,
    evaluation_scheme_id: 4,
    subject_lookup_value_id: 'employee',
    organization_unit_id: 51,
    job_position_id: 83,
    job_grade_id: 4,
    appraiser_employee_id: 202,
    appraisal_state_lookup_value_id: 'completed',
    evaluation_basis_lookup_value_id: 'normal',
    months_in_service: 6,
    carried_from_appraisal_id: null,
    external_result_note: null,
    plan_score: 63.5,
    criteria_score: 65.83,
    total_score: 64.2,
    calibrated_score: null,
    appraisal_calibration_id: 5,
    calibration_note: null,
    rating_level_id: 4,
    improvement_note: null,
    appraiser_summary: null,
    employee_agreement_lookup_value_id: 'agreed',
    exceptional_accomplishments: null,
    employee_comment: null,
    disagreement_reason: null,
    employee_signed_at: '2026-07-19',
    appraiser_signed_at: '2026-07-18',
    approved_by_employee_id: 201,
    approved_at: '2026-07-19',
    evaluation_extension_request_id: null,
    performance_special_case_id: null,
    performance_framework_id: 1,
    performance_form_template_id: 3,
    is_distribution_exception: false,
    distribution_exception_reason: null,
    distribution_exception_approved_by_employee_id: null,
    distribution_exception_approved_at: null,
    legacy_import_batch_id: null,
    workflow_id: null,
    signed_sheet_attachments: [],
    user_id: 202,
    state: 'active'
  },
  {
    id: 1105,
    uuid: 'apr-2017ec-h1-206',
    code: 'APR-2017EC-H1-0206',
    entity_id: 20,
    performance_period_id: 11,
    employee_id: 206,
    scorecard_id: null,
    evaluation_scheme_id: 4,
    subject_lookup_value_id: 'employee',
    organization_unit_id: 51,
    job_position_id: 83,
    job_grade_id: 3,
    appraiser_employee_id: 202,
    appraisal_state_lookup_value_id: 'completed',
    evaluation_basis_lookup_value_id: 'normal',
    months_in_service: 6,
    carried_from_appraisal_id: null,
    external_result_note: null,
    plan_score: 84,
    criteria_score: 84,
    total_score: 84,
    calibrated_score: null,
    appraisal_calibration_id: null,
    calibration_note: null,
    rating_level_id: 2,
    improvement_note: null,
    appraiser_summary: null,
    employee_agreement_lookup_value_id: 'agreed',
    exceptional_accomplishments: null,
    employee_comment: null,
    disagreement_reason: null,
    employee_signed_at: '2026-01-20',
    appraiser_signed_at: '2026-01-19',
    approved_by_employee_id: 201,
    approved_at: '2026-01-22',
    evaluation_extension_request_id: null,
    performance_special_case_id: null,
    performance_framework_id: 1,
    performance_form_template_id: 3,
    is_distribution_exception: false,
    distribution_exception_reason: null,
    distribution_exception_approved_by_employee_id: null,
    distribution_exception_approved_at: null,
    legacy_import_batch_id: null,
    workflow_id: null,
    signed_sheet_attachments: [],
    user_id: 202,
    state: 'active'
  },
  {
    id: 1106,
    uuid: 'apr-2017ec-h2-206',
    code: 'APR-2017EC-H2-0206',
    entity_id: 20,
    performance_period_id: 12,
    employee_id: 206,
    scorecard_id: null,
    evaluation_scheme_id: 4,
    subject_lookup_value_id: 'employee',
    organization_unit_id: 51,
    job_position_id: 83,
    job_grade_id: 3,
    appraiser_employee_id: 202,
    appraisal_state_lookup_value_id: 'completed',
    evaluation_basis_lookup_value_id: 'normal',
    months_in_service: 6,
    carried_from_appraisal_id: null,
    external_result_note: null,
    plan_score: 84,
    criteria_score: 84,
    total_score: 84,
    calibrated_score: null,
    appraisal_calibration_id: 5,
    calibration_note: null,
    rating_level_id: 2,
    improvement_note: null,
    appraiser_summary: null,
    employee_agreement_lookup_value_id: 'agreed',
    exceptional_accomplishments: null,
    employee_comment: null,
    disagreement_reason: null,
    employee_signed_at: '2026-07-18',
    appraiser_signed_at: '2026-07-17',
    approved_by_employee_id: 201,
    approved_at: '2026-07-19',
    evaluation_extension_request_id: null,
    performance_special_case_id: null,
    performance_framework_id: 1,
    performance_form_template_id: 3,
    is_distribution_exception: false,
    distribution_exception_reason: null,
    distribution_exception_approved_by_employee_id: null,
    distribution_exception_approved_at: null,
    legacy_import_batch_id: null,
    workflow_id: null,
    signed_sheet_attachments: [],
    user_id: 202,
    state: 'active'
  },
  {
    id: 1107,
    uuid: 'apr-2017ec-h1-203',
    code: 'APR-2017EC-H1-0203',
    entity_id: 20,
    performance_period_id: 11,
    employee_id: 203,
    scorecard_id: null,
    evaluation_scheme_id: 4,
    subject_lookup_value_id: 'employee',
    organization_unit_id: 51,
    job_position_id: 83,
    job_grade_id: 3,
    appraiser_employee_id: 202,
    appraisal_state_lookup_value_id: 'completed',
    evaluation_basis_lookup_value_id: 'normal',
    months_in_service: 6,
    carried_from_appraisal_id: null,
    external_result_note: null,
    plan_score: 95,
    criteria_score: 94.33,
    total_score: 94.8,
    calibrated_score: null,
    appraisal_calibration_id: null,
    calibration_note: null,
    rating_level_id: 1,
    improvement_note: null,
    appraiser_summary: null,
    employee_agreement_lookup_value_id: 'agreed',
    exceptional_accomplishments: null,
    employee_comment: null,
    disagreement_reason: null,
    employee_signed_at: '2026-01-20',
    appraiser_signed_at: '2026-01-19',
    approved_by_employee_id: 201,
    approved_at: '2026-01-22',
    evaluation_extension_request_id: null,
    performance_special_case_id: null,
    performance_framework_id: 1,
    performance_form_template_id: 3,
    is_distribution_exception: false,
    distribution_exception_reason: null,
    distribution_exception_approved_by_employee_id: null,
    distribution_exception_approved_at: null,
    legacy_import_batch_id: null,
    workflow_id: null,
    signed_sheet_attachments: [],
    user_id: 202,
    state: 'active'
  },
  {
    id: 1108,
    uuid: 'apr-2017ec-h2-203',
    code: 'APR-2017EC-H2-0203',
    entity_id: 20,
    performance_period_id: 12,
    employee_id: 203,
    scorecard_id: null,
    evaluation_scheme_id: 4,
    subject_lookup_value_id: 'employee',
    organization_unit_id: 51,
    job_position_id: 83,
    job_grade_id: 3,
    appraiser_employee_id: 202,
    appraisal_state_lookup_value_id: 'completed',
    evaluation_basis_lookup_value_id: 'normal',
    months_in_service: 6,
    carried_from_appraisal_id: null,
    external_result_note: null,
    plan_score: 96,
    criteria_score: 96,
    total_score: 96,
    calibrated_score: null,
    appraisal_calibration_id: 5,
    calibration_note: null,
    rating_level_id: 1,
    improvement_note: null,
    appraiser_summary: null,
    employee_agreement_lookup_value_id: 'agreed',
    exceptional_accomplishments: null,
    employee_comment: null,
    disagreement_reason: null,
    employee_signed_at: '2026-07-18',
    appraiser_signed_at: '2026-07-17',
    approved_by_employee_id: 201,
    approved_at: '2026-07-19',
    evaluation_extension_request_id: null,
    performance_special_case_id: null,
    performance_framework_id: 1,
    performance_form_template_id: 3,
    is_distribution_exception: false,
    distribution_exception_reason: null,
    distribution_exception_approved_by_employee_id: null,
    distribution_exception_approved_at: null,
    legacy_import_batch_id: null,
    workflow_id: null,
    signed_sheet_attachments: [],
    user_id: 202,
    state: 'active'
  },
  {
    id: 1109,
    uuid: 'apr-2017ec-h1-202',
    code: 'APR-2017EC-H1-0202',
    entity_id: 20,
    performance_period_id: 11,
    employee_id: 202,
    scorecard_id: null,
    evaluation_scheme_id: 3,
    subject_lookup_value_id: 'unit_leader',
    organization_unit_id: 51,
    job_position_id: 82,
    job_grade_id: 2,
    appraiser_employee_id: 201,
    appraisal_state_lookup_value_id: 'completed',
    evaluation_basis_lookup_value_id: 'normal',
    months_in_service: 6,
    carried_from_appraisal_id: null,
    external_result_note: null,
    plan_score: 85,
    criteria_score: 86.33,
    total_score: 85.4,
    calibrated_score: null,
    appraisal_calibration_id: null,
    calibration_note: null,
    rating_level_id: 2,
    improvement_note: null,
    appraiser_summary: null,
    employee_agreement_lookup_value_id: 'agreed',
    exceptional_accomplishments: null,
    employee_comment: null,
    disagreement_reason: null,
    employee_signed_at: '2026-01-20',
    appraiser_signed_at: '2026-01-19',
    approved_by_employee_id: 201,
    approved_at: '2026-01-22',
    evaluation_extension_request_id: null,
    performance_special_case_id: null,
    performance_framework_id: 1,
    performance_form_template_id: 2,
    is_distribution_exception: false,
    distribution_exception_reason: null,
    distribution_exception_approved_by_employee_id: null,
    distribution_exception_approved_at: null,
    legacy_import_batch_id: null,
    workflow_id: null,
    signed_sheet_attachments: [],
    user_id: 201,
    state: 'active'
  },
  {
    id: 1110,
    uuid: 'apr-2017ec-h2-202',
    code: 'APR-2017EC-H2-0202',
    entity_id: 20,
    performance_period_id: 12,
    employee_id: 202,
    scorecard_id: null,
    evaluation_scheme_id: 3,
    subject_lookup_value_id: 'unit_leader',
    organization_unit_id: 51,
    job_position_id: 82,
    job_grade_id: 2,
    appraiser_employee_id: 201,
    appraisal_state_lookup_value_id: 'completed',
    evaluation_basis_lookup_value_id: 'normal',
    months_in_service: 6,
    carried_from_appraisal_id: null,
    external_result_note: null,
    plan_score: 87,
    criteria_score: 87,
    total_score: 87,
    calibrated_score: null,
    appraisal_calibration_id: 5,
    calibration_note: null,
    rating_level_id: 2,
    improvement_note: null,
    appraiser_summary: null,
    employee_agreement_lookup_value_id: 'agreed',
    exceptional_accomplishments: null,
    employee_comment: null,
    disagreement_reason: null,
    employee_signed_at: '2026-07-18',
    appraiser_signed_at: '2026-07-17',
    approved_by_employee_id: 201,
    approved_at: '2026-07-19',
    evaluation_extension_request_id: null,
    performance_special_case_id: null,
    performance_framework_id: 1,
    performance_form_template_id: 2,
    is_distribution_exception: false,
    distribution_exception_reason: null,
    distribution_exception_approved_by_employee_id: null,
    distribution_exception_approved_at: null,
    legacy_import_batch_id: null,
    workflow_id: null,
    signed_sheet_attachments: [],
    user_id: 201,
    state: 'active'
  }
]);

export const appraisalComponentsStore = ref<AppraisalComponent[]>([
  {
    id: 1,
    uuid: 'ac-1',
    entity_id: 20,
    appraisal_id: 142,
    evaluation_scheme_component_id: 10,
    evaluator_employee_id: null,
    performance_team_id: 1,
    evaluator_committee_id: null,
    evaluator_party_id: null,
    scorecard_evaluation_id: 6,
    component_state_lookup_value_id: 'submitted',
    weight_percent: 70,
    raw_score: 93.6,
    weighted_score: 65.52,
    comments: 'Verified against weekly 1-to-5 Licensing Team 1 file tally.',
    submitted_at: '2027-01-18',
    state: 'active'
  },
  {
    id: 2,
    uuid: 'ac-2',
    entity_id: 20,
    appraisal_id: 142,
    evaluation_scheme_component_id: 11,
    evaluator_employee_id: null,
    performance_team_id: null,
    evaluator_committee_id: 24,
    evaluator_party_id: null,
    scorecard_evaluation_id: null,
    component_state_lookup_value_id: 'submitted',
    weight_percent: 15,
    raw_score: 90,
    weighted_score: 13.5,
    comments: 'Exemplary citizen charter conduct and peer mentoring.',
    submitted_at: '2027-01-19',
    state: 'active'
  },
  {
    id: 3,
    uuid: 'ac-3',
    entity_id: 20,
    appraisal_id: 142,
    evaluation_scheme_component_id: 12,
    evaluator_employee_id: 202,
    performance_team_id: null,
    evaluator_committee_id: null,
    evaluator_party_id: null,
    scorecard_evaluation_id: null,
    component_state_lookup_value_id: 'submitted',
    weight_percent: 10,
    raw_score: 86,
    weighted_score: 8.6,
    comments: 'Proactive ownership of complex corporate files.',
    submitted_at: '2027-01-19',
    state: 'active'
  },
  {
    id: 4,
    uuid: 'ac-4',
    entity_id: 20,
    appraisal_id: 142,
    evaluation_scheme_component_id: 13,
    evaluator_employee_id: 204,
    performance_team_id: null,
    evaluator_committee_id: null,
    evaluator_party_id: null,
    scorecard_evaluation_id: null,
    component_state_lookup_value_id: 'submitted',
    weight_percent: 5,
    raw_score: 86,
    weighted_score: 4.3,
    comments: 'Completed all H1 self-development milestones.',
    submitted_at: '2027-01-18',
    state: 'active'
  },
  {
    id: 5,
    uuid: 'ac-5',
    entity_id: 20,
    appraisal_id: 145,
    evaluation_scheme_component_id: 5,
    evaluator_employee_id: 201,
    performance_team_id: null,
    evaluator_committee_id: null,
    evaluator_party_id: null,
    scorecard_evaluation_id: 1,
    component_state_lookup_value_id: 'submitted',
    weight_percent: 60,
    raw_score: 87.3,
    weighted_score: 52.38,
    comments: 'Personal leadership objectives delivered on schedule.',
    submitted_at: '2027-01-20',
    state: 'active'
  },
  {
    id: 6,
    uuid: 'ac-6',
    entity_id: 20,
    appraisal_id: 145,
    evaluation_scheme_component_id: 6,
    evaluator_employee_id: null,
    performance_team_id: null,
    evaluator_committee_id: null,
    evaluator_party_id: null,
    scorecard_evaluation_id: 1,
    component_state_lookup_value_id: 'submitted',
    weight_percent: 25,
    raw_score: 86.4,
    weighted_score: 21.6,
    comments: 'Auto-linked from approved Licensing Directorate scorecard evaluation SEV-2018EC-0002.',
    submitted_at: '2027-01-20',
    state: 'active'
  },
  {
    id: 7,
    uuid: 'ac-7',
    entity_id: 20,
    appraisal_id: 145,
    evaluation_scheme_component_id: 7,
    evaluator_employee_id: 201,
    performance_team_id: null,
    evaluator_committee_id: null,
    evaluator_party_id: null,
    scorecard_evaluation_id: null,
    component_state_lookup_value_id: 'submitted',
    weight_percent: 15,
    raw_score: 90,
    weighted_score: 13.5,
    comments: 'Strong Form 17 leadership mobilization score.',
    submitted_at: '2027-01-20',
    state: 'active'
  },
  {
    id: 8,
    uuid: 'ac-8',
    entity_id: 3,
    appraisal_id: 107,
    evaluation_scheme_component_id: 20,
    evaluator_employee_id: 44,
    performance_team_id: null,
    evaluator_committee_id: null,
    evaluator_party_id: null,
    scorecard_evaluation_id: null,
    component_state_lookup_value_id: 'submitted',
    weight_percent: 70,
    raw_score: 90,
    weighted_score: 63,
    comments: '5-day monthly financial close met every month.',
    submitted_at: '2026-12-20',
    state: 'active'
  },
  {
    id: 9,
    uuid: 'ac-9',
    entity_id: 3,
    appraisal_id: 107,
    evaluation_scheme_component_id: 21,
    evaluator_employee_id: 44,
    performance_team_id: null,
    evaluator_committee_id: null,
    evaluator_party_id: null,
    scorecard_evaluation_id: null,
    component_state_lookup_value_id: 'submitted',
    weight_percent: 15,
    raw_score: 88,
    weighted_score: 13.2,
    comments: 'Reliable statutory audit stewardship.',
    submitted_at: '2026-12-20',
    state: 'active'
  },
  {
    id: 10,
    uuid: 'ac-10',
    entity_id: 3,
    appraisal_id: 107,
    evaluation_scheme_component_id: 22,
    evaluator_employee_id: 22,
    performance_team_id: 3,
    evaluator_committee_id: null,
    evaluator_party_id: null,
    scorecard_evaluation_id: null,
    component_state_lookup_value_id: 'submitted',
    weight_percent: 15,
    raw_score: 84,
    weighted_score: 12.6,
    comments: 'Confidential peer feedback: responsive during branch payroll cutoff.',
    submitted_at: '2026-12-21',
    state: 'active'
  }
]);

export const criterionRatingsStore = ref<AppraisalCriterionRating[]>([
  {
    id: 1,
    uuid: 'acr-1',
    entity_id: 20,
    appraisal_component_id: 3,
    evaluation_criterion_id: 1,
    rating_scale_point_id: 2,
    weight_percent: 10,
    weighted_score: 8,
    comment: 'Consistent ethical judgment.',
    state: 'active'
  },
  {
    id: 2,
    uuid: 'acr-2',
    entity_id: 20,
    appraisal_component_id: 3,
    evaluation_criterion_id: 2,
    rating_scale_point_id: 1,
    weight_percent: 5,
    weighted_score: 5,
    comment: 'Works independently without reminders.',
    state: 'active'
  },
  {
    id: 3,
    uuid: 'acr-3',
    entity_id: 20,
    appraisal_component_id: 3,
    evaluation_criterion_id: 3,
    rating_scale_point_id: 2,
    weight_percent: 15,
    weighted_score: 12,
    comment: 'Active contributor in 1-to-5 reviews.',
    state: 'active'
  },
  {
    id: 4,
    uuid: 'acr-4',
    entity_id: 20,
    appraisal_component_id: 3,
    evaluation_criterion_id: 6,
    rating_scale_point_id: 1,
    weight_percent: 15,
    weighted_score: 15,
    comment: null,
    state: 'active'
  },
  {
    id: 5,
    uuid: 'acr-5',
    entity_id: 20,
    appraisal_component_id: 3,
    evaluation_criterion_id: 7,
    rating_scale_point_id: 2,
    weight_percent: 15,
    weighted_score: 12,
    comment: null,
    state: 'active'
  }
]);

export const performanceFindingsStore = ref<PerformanceFinding[]>([
  {
    id: 1,
    uuid: 'pf-1',
    entity_id: 20,
    scorecard_id: 3,
    appraisal_id: null,
    source_lookup_value_id: 'self',
    kind_lookup_value_id: 'strength',
    domain_lookup_value_id: 'skill',
    competency_lookup_value_id: 'technical_mastery',
    description: 'Accurate, fast commercial licence file verification checks.',
    order: 1,
    user_id: 204,
    state: 'active'
  },
  {
    id: 2,
    uuid: 'pf-2',
    entity_id: 20,
    scorecard_id: 3,
    appraisal_id: null,
    source_lookup_value_id: 'self',
    kind_lookup_value_id: 'gap',
    domain_lookup_value_id: 'knowledge',
    competency_lookup_value_id: null,
    description: 'Updated cross-border e-licensing rules require refresher workshop.',
    order: 2,
    user_id: 204,
    state: 'active'
  },
  {
    id: 3,
    uuid: 'pf-3',
    entity_id: 20,
    scorecard_id: 2,
    appraisal_id: null,
    source_lookup_value_id: 'self',
    kind_lookup_value_id: 'gap',
    domain_lookup_value_id: 'process',
    competency_lookup_value_id: null,
    description: 'Corporate renewals still require two sequential manual signatures.',
    order: 1,
    user_id: 202,
    state: 'active'
  },
  {
    id: 4,
    uuid: 'pf-4',
    entity_id: 20,
    scorecard_id: null,
    appraisal_id: 143,
    source_lookup_value_id: 'supervisor',
    kind_lookup_value_id: 'gap',
    domain_lookup_value_id: 'attitude',
    competency_lookup_value_id: 'accountability',
    description: 'Submits weekly backlog logs late and leaves incomplete refusal notes.',
    order: 1,
    user_id: 202,
    state: 'active'
  },
  {
    id: 5,
    uuid: 'pf-5',
    entity_id: 20,
    scorecard_id: null,
    appraisal_id: 143,
    source_lookup_value_id: 'committee',
    kind_lookup_value_id: 'gap',
    domain_lookup_value_id: 'skill',
    competency_lookup_value_id: 'communication',
    description: 'Needs structured training on explaining statutory refusal grounds to applicants.',
    order: 2,
    user_id: 202,
    state: 'active'
  },
  {
    id: 6,
    uuid: 'pf-6',
    entity_id: 20,
    scorecard_id: null,
    appraisal_id: 142,
    source_lookup_value_id: 'supervisor',
    kind_lookup_value_id: 'strength',
    domain_lookup_value_id: 'skill',
    competency_lookup_value_id: 'service_excellence',
    description: 'Zero upheld citizen complaints across 336 verified H1 licence files.',
    order: 1,
    user_id: 202,
    state: 'active'
  }
]);

let appraisalSeq = 200;
let appraisalComponentSeq = 40;
let criterionRatingSeq = 40;
let findingSeq = 20;

export function nextAppraisalId() {
  appraisalSeq += 1;
  return appraisalSeq;
}

export function nextAppraisalComponentId() {
  appraisalComponentSeq += 1;
  return appraisalComponentSeq;
}

export function nextCriterionRatingId() {
  criterionRatingSeq += 1;
  return criterionRatingSeq;
}

export function nextFindingId() {
  findingSeq += 1;
  return findingSeq;
}

export function nextAppraisalCode(periodId: number): string {
  const period = findPeriod(periodId);
  // `APR-<fiscal year>-<sequence>` (`APR-2018EC-0142`): the half-year or quarter suffix of the
  // period code is dropped and the sequence continues from the highest code in use.
  const periodKey = period ? period.code.replace(/^PP-/, '').replace(/-(H|Q|M)\d+$/i, '') : 'GEN';
  const prefix = `APR-${periodKey}-`;
  const highest = appraisalsStore.value
    .filter(appraisal => appraisal.code.startsWith(prefix))
    .reduce((max, appraisal) => Math.max(max, Number(appraisal.code.slice(prefix.length)) || 0), 0);
  return `${prefix}${String(highest + 1).padStart(4, '0')}`;
}

/** Removes an appraisal together with its components, criterion ratings and findings. */
export function removeAppraisal(appraisalId: number): void {
  const componentIds = new Set(appraisalComponentsStore.value.filter(component => component.appraisal_id === appraisalId).map(component => component.id));
  criterionRatingsStore.value = criterionRatingsStore.value.filter(rating => !componentIds.has(rating.appraisal_component_id));
  appraisalComponentsStore.value = appraisalComponentsStore.value.filter(component => component.appraisal_id !== appraisalId);
  performanceFindingsStore.value = performanceFindingsStore.value.filter(finding => finding.appraisal_id !== appraisalId);
  appraisalsStore.value = appraisalsStore.value.filter(appraisal => appraisal.id !== appraisalId);
}

// ─── Pickers shared by the quick-create modal and the full form ──────────────
type AppraisalOption = { value: string; label: string };
const optionKey = (value: number | string | null | undefined) => value === null || value === undefined || value === '' ? null : Number(value);

export function getAppraisalPeriodOptions(entityId: number | string | null | undefined, keepId?: number | string | null): AppraisalOption[] {
  const entity = optionKey(entityId);
  const keep = optionKey(keepId);
  const lineage = entity === null ? null : getEntityLineageIds(entity);
  return getPeriods()
    .filter(period => period.id === keep || (period.state === 'active' && (lineage === null || lineage.includes(period.entity_id))))
    .map(period => ({ value: String(period.id), label: `${period.name} (${period.code})` }));
}

export function getAppraisalEmployeeOptions(entityId: number | string | null | undefined, keepId?: number | string | null): AppraisalOption[] {
  const entity = optionKey(entityId);
  const keep = optionKey(keepId);
  return getEmployees()
    .filter(employee => employee.id === keep || entity === null || employee.entity_id === entity)
    .map(employee => ({ value: String(employee.id), label: `${employee.name} (${employee.code})` }));
}

/** Schemes written for this kind of subject (employee or unit leader). */
export function getAppraisalSchemeOptions(entityId: number | string | null | undefined, subject: string, keepId?: number | string | null): AppraisalOption[] {
  const keep = optionKey(keepId);
  return evaluationSchemesStore.value
    .filter(scheme => scheme.id === keep || (isPickableReferenceRecord(scheme, optionKey(entityId) ?? undefined) && scheme.subject_lookup_value_id === subject))
    .map(scheme => ({ value: String(scheme.id), label: `${scheme.name} (${scheme.code})` }));
}

/** The appraisal subject a scheme is written for, or `null` when it is not an appraisal scheme. */
export function appraisalSubjectOfScheme(schemeId: number | string | null | undefined): AppraisalSubject | null {
  const subject = evaluationSchemesStore.value.find(scheme => scheme.id === Number(schemeId))?.subject_lookup_value_id;
  return subject === 'employee' || subject === 'unit_leader' ? subject : null;
}

export function isAppraisalOptionListed(options: AppraisalOption[], value: number | string | null | undefined): boolean {
  return value === null || value === undefined || value === '' ? true : options.some(option => option.value === String(value));
}

export function isDuplicateAppraisal(periodId: number, employeeId: number, excludeId?: number | null): boolean {
  return appraisalsStore.value.some(appraisal => appraisal.id !== excludeId && appraisal.performance_period_id === periodId && appraisal.employee_id === employeeId);
}

export function getFinalScore(appraisal: Appraisal): number | null {
  return appraisal.calibrated_score !== null ? appraisal.calibrated_score : appraisal.total_score;
}

export function getAppraisalComponents(appraisalId: number) {
  return appraisalComponentsStore.value.filter(appraisalComponent => appraisalComponent.appraisal_id === appraisalId && appraisalComponent.state === 'active');
}

export function findSchemeComponent(componentId: number | null) {
  return evaluationSchemeComponentsStore.value.find(evaluationSchemeComponent => evaluationSchemeComponent.id === componentId) || null;
}

export function getCriterionRatings(componentId: number) {
  return criterionRatingsStore.value.filter(criterionRating => criterionRating.appraisal_component_id === componentId && criterionRating.state === 'active');
}

export function getAppraisalFindings(appraisalId: number) {
  return performanceFindingsStore.value.filter(performanceFinding => performanceFinding.appraisal_id === appraisalId && performanceFinding.scorecard_id === null && performanceFinding.state === 'active').sort((a, b) => a.order - b.order);
}

export function getScorecardFindings(scorecardId?: number | null) {
  return scorecardId ? performanceFindingsStore.value.filter(performanceFinding => performanceFinding.scorecard_id === scorecardId && performanceFinding.appraisal_id === null && performanceFinding.state === 'active').sort((a, b) => a.order - b.order) : [];
}

export function describeRater(component: AppraisalComponent, maskIdentity = false): RaterDisplay {
  const schemeComponent = findSchemeComponent(component.evaluation_scheme_component_id);
  if (!!schemeComponent?.is_anonymous && maskIdentity) {
    return {
      raterLabel: 'Anonymous Rater (Identity Protected)',
      isAnonymousMasked: true,
      commentText: 'Individual remarks hidden under anonymous scheme policy'
    };
  }
  if (component.evaluator_employee_id) {
    const employee = findEmployee(component.evaluator_employee_id);
    return {
      raterLabel: employee ? `${employee.name} (${employee.code})` : `Employee #${component.evaluator_employee_id}`,
      isAnonymousMasked: false,
      commentText: component.comments || '—'
    };
  }
  if (component.performance_team_id) {
    const pmsTeam = pmsTeamsCatalog.find(pmsTeam => pmsTeam.id === component.performance_team_id);
    return {
      raterLabel: pmsTeam ? `${pmsTeam.name} (${pmsTeam.code})` : `Team #${component.performance_team_id}`,
      isAnonymousMasked: false,
      commentText: component.comments || '—'
    };
  }
  if (component.evaluator_committee_id) {
    const committee = findCommittee(component.evaluator_committee_id);
    return {
      raterLabel: committee ? `${committee.name} (${committee.code})` : `Committee #${component.evaluator_committee_id}`,
      isAnonymousMasked: false,
      commentText: component.comments || '—'
    };
  }
  if (component.evaluator_party_id) {
    const party = findParty(component.evaluator_party_id);
    return {
      raterLabel: party ? party.name : `Party #${component.evaluator_party_id}`,
      isAnonymousMasked: false,
      commentText: component.comments || '—'
    };
  }
  return { raterLabel: 'System Computed', isAnonymousMasked: false, commentText: component.comments || '—' };
}

export function recomputeAppraisal(appraisal: Appraisal): void {
  const appraisalComponents = getAppraisalComponents(appraisal.id);
  if (appraisalComponents.length === 0) {
    return;
  }
  const activeWeight = appraisalComponents.filter(appraisalComponent => appraisalComponent.component_state_lookup_value_id !== 'waived').reduce((sum, appraisalComponent) => sum + appraisalComponent.weight_percent, 0);
  let planTotal = 0;
  let planWeight = 0;
  let criteriaTotal = 0;
  let criteriaWeight = 0;
  let total = 0;
  for (const appraisalComponent of appraisalComponents) {
    if (appraisalComponent.component_state_lookup_value_id === 'waived' || appraisalComponent.raw_score === null) {
      appraisalComponent.weighted_score = appraisalComponent.component_state_lookup_value_id === 'waived' ? 0 : appraisalComponent.weighted_score;
      continue;
    }
    const effectiveWeight = activeWeight > 0 && activeWeight < 100 ? appraisalComponent.weight_percent / activeWeight * 100 : appraisalComponent.weight_percent;
    appraisalComponent.weighted_score = Math.round(appraisalComponent.raw_score * effectiveWeight / 100 * 100) / 100;
    total += appraisalComponent.weighted_score;
    const schemeComponent = findSchemeComponent(appraisalComponent.evaluation_scheme_component_id);
    if (schemeComponent?.component_type_lookup_value_id === 'plan_achievement' || schemeComponent?.component_type_lookup_value_id === 'unit_result') {
      planTotal += appraisalComponent.raw_score * effectiveWeight;
      planWeight += effectiveWeight;
    }
    else {
      criteriaTotal += appraisalComponent.raw_score * effectiveWeight;
      criteriaWeight += effectiveWeight;
    }
  }
  if (planWeight > 0) {
    appraisal.plan_score = Math.round(planTotal / planWeight * 100) / 100;
  }
  if (criteriaWeight > 0) {
    appraisal.criteria_score = Math.round(criteriaTotal / criteriaWeight * 100) / 100;
  }
  // While a component that counts is still unrated there is no total and no rating level yet:
  // a partial sum would read as a low final result.
  const hasUnrated = appraisalComponents.some(appraisalComponent => appraisalComponent.component_state_lookup_value_id !== 'waived' && appraisalComponent.raw_score === null);
  appraisal.total_score = hasUnrated ? null : Math.round(total * 100) / 100;
  const evaluationScheme = evaluationSchemesStore.value.find(evaluationScheme => evaluationScheme.id === appraisal.evaluation_scheme_id);
  const finalScore = getFinalScore(appraisal);
  const ratingLevel = resolveRatingLevel(finalScore, appraisal.performance_framework_id, evaluationScheme?.rating_level_set_id ?? null);
  appraisal.rating_level_id = ratingLevel?.id ?? null;
}

export function seedAppraisalComponents(appraisal: Appraisal): void {
  if (getAppraisalComponents(appraisal.id).length > 0) {
    return;
  }
  // Scored components only (block headers are skipped); a sub-row of a block carries its share of
  // the block weight, exactly as on scorecard evaluations.
  for (const { component: matchingEvaluationSchemeComponent, effectiveWeight } of getScoredSchemeComponents(appraisal.evaluation_scheme_id)) {
    let scorecardEvaluationId = null;
    let rawScore = null;
    if (matchingEvaluationSchemeComponent.component_type_lookup_value_id === 'plan_achievement' && appraisal.scorecard_id) {
      const scorecardEvaluation = scorecardEvaluationsStore.value.find(scorecardEvaluation => scorecardEvaluation.scorecard_id === appraisal.scorecard_id && scorecardEvaluation.performance_period_id === appraisal.performance_period_id);
      if (scorecardEvaluation) {
        scorecardEvaluationId = scorecardEvaluation.id;
        rawScore = scorecardEvaluation.plan_score;
      }
    }
    else if (matchingEvaluationSchemeComponent.component_type_lookup_value_id === 'unit_result') {
      const ids2 = new Set(scorecardsStore.value.filter(scorecard => scorecard.organization_unit_id === appraisal.organization_unit_id && !scorecard.employee_id).map(scorecard => scorecard.id));
      const scorecardEvaluation = scorecardEvaluationsStore.value.find(scorecardEvaluation => ids2.has(scorecardEvaluation.scorecard_id) && scorecardEvaluation.evaluation_state_lookup_value_id === 'approved');
      if (scorecardEvaluation) {
        scorecardEvaluationId = scorecardEvaluation.id;
        // The unit result is the unit's total score; with no total yet the component stays unrated.
        rawScore = scorecardEvaluation.total_score;
      }
    }
    const appraisalComponentId = nextAppraisalComponentId();
    appraisalComponentsStore.value.push({
      id: appraisalComponentId,
      uuid: `ac-${appraisalComponentId}`,
      entity_id: appraisal.entity_id,
      appraisal_id: appraisal.id,
      evaluation_scheme_component_id: matchingEvaluationSchemeComponent.id,
      evaluator_employee_id: matchingEvaluationSchemeComponent.evaluator_source_lookup_value_id === 'self' ? appraisal.employee_id : matchingEvaluationSchemeComponent.evaluator_source_lookup_value_id === 'supervisor' ? appraisal.appraiser_employee_id : null,
      performance_team_id: null,
      evaluator_committee_id: null,
      evaluator_party_id: null,
      scorecard_evaluation_id: scorecardEvaluationId,
      component_state_lookup_value_id: rawScore !== null ? 'submitted' : 'pending',
      weight_percent: effectiveWeight,
      raw_score: rawScore,
      weighted_score: rawScore !== null ? Math.round(rawScore * effectiveWeight / 100 * 100) / 100 : null,
      comments: null,
      submitted_at: rawScore !== null ? new Date().toISOString().slice(0, 10) : null,
      state: 'active'
    });
  }
  recomputeAppraisal(appraisal);
}
