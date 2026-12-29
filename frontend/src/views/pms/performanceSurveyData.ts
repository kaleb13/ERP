import { ref } from 'vue';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import type { UploadedDocumentFile } from '../../components/common/forms/FormFileUpload.vue';
import {
  makeAttachment,
  findPeriod,
  findParty,
  findEmployee,
  findCommittee,
  findUnit,
  entityName,
  partyRefs,
  getEmployees,
  getCommittees,
  getPeriods,
  getUnits
} from './evaluationSharedData';
import {
  evaluationCriteriaSetsStore,
  evaluationCriteriaStore,
  type EvaluationCriteriaUse
} from './evaluationCriteriaSetData';
import { getEntityById, pmsEntitiesCatalog } from './performancePeriodData';
import { todayIso } from '../../utils/dateFormat';
import { hasChildHierarchyRows } from '../../components/common/tables/hierarchyRows';
import { ratingScalePointsStore, toLocalizedJsonb, type LocalizedJsonb } from './ratingScaleData';
import { stakeholderGroupMembersStore, stakeholderPartiesCatalog, stakeholderGroupsStore } from './stakeholderGroupData';
import type { SelectOption } from './evaluationSharedData';

// ═════════════════════════════════════════════════════════════════════════════
// HR SECTION 14.8 EVALUATION — PERFORMANCE SURVEYS (3 SQL TABLES)
// Authoritative SQL: PMS/hr_pms-v9.sql (`#14.8 Evaluation`)
// Tables: PerformanceSurvey, PerformanceSurveyResponse, PerformanceSurveyAnswer
// ═════════════════════════════════════════════════════════════════════════════

export type SurveyState = 'draft' | 'open' | 'closed' | 'analysed';
export type RespondentType = 'stakeholder' | 'customer' | 'employee' | 'committee' | 'anonymous';

export interface RespondentDisplay {
  name: string;
  sub: string;
  commentText: string;
}

export interface PerformanceSurvey {
  id: number;
  uuid: string;
  code: string;
  name: string;
  name_i18n: LocalizedJsonb;
  entity_id: number;
  performance_period_id: number;
  evaluation_criteria_set_id: number;
  organization_unit_id: number | null;
  stakeholder_group_id: number | null;
  survey_state_lookup_value_id: SurveyState;
  opens_at: string | null;
  closes_at: string | null;
  method: string | null;
  population_size: number | null;
  response_count: number | null;
  result_score: number | null;
  conducted_by_party_id: number | null;
  report_attachments: UploadedDocumentFile[];
  user_id: number;
  state: 'active' | 'inactive';
}

export interface PerformanceSurveyResponse {
  id: number;
  uuid: string;
  entity_id: number;
  performance_survey_id: number;
  respondent_type_lookup_value_id: RespondentType;
  stakeholder_group_member_id: number | null;
  party_id: number | null;
  employee_id: number | null;
  committee_id: number | null;
  score: number | null;
  comment: string | null;
  submitted_at: string;
  state: 'active' | 'inactive';
}

export interface PerformanceSurveyAnswer {
  id: number;
  uuid: string;
  entity_id: number;
  performance_survey_response_id: number;
  evaluation_criterion_id: number;
  rating_scale_point_id: number;
  weighted_score: number;
  comment: string | null;
  state: 'active' | 'inactive';
}

export type RespondentKeys = Pick<
  PerformanceSurveyResponse,
  'stakeholder_group_member_id' | 'party_id' | 'employee_id' | 'committee_id'
>;

export type RespondentRecord = RespondentKeys &
  Pick<PerformanceSurveyResponse, 'respondent_type_lookup_value_id' | 'comment'>;

export const surveyStateOptions: { value: SurveyState; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
  { value: 'analysed', label: 'Analysed' }
];

export const respondentTypeOptions: { value: RespondentType; label: string }[] = [
  { value: 'stakeholder', label: 'Stakeholder Member' },
  { value: 'customer', label: 'Customer' },
  { value: 'employee', label: 'Employee' },
  { value: 'committee', label: 'Committee' },
  { value: 'anonymous', label: 'Anonymous' }
];

export function surveyStateLabel(state: SurveyState): string {
  return surveyStateOptions.find(surveyStateOption => surveyStateOption.value === state)?.label ?? state;
}

export function surveyStateColor(state: SurveyState): BadgeColor {
  switch (state) {
    case 'analysed': return 'success';
    case 'open': return 'primary';
    case 'closed': return 'indigo';
    case 'draft':
    default: return 'warning';
  }
}

export function respondentTypeLabel(type: RespondentType): string {
  return respondentTypeOptions.find(respondentTypeOption => respondentTypeOption.value === type)?.label ?? type;
}

export function respondentTypeColor(type: RespondentType): BadgeColor {
  switch (type) {
    case 'stakeholder': return 'primary';
    case 'customer': return 'blue';
    case 'employee': return 'indigo';
    case 'committee': return 'purple';
    case 'anonymous': return 'warning';
  }
}

export const performanceSurveysStore = ref<PerformanceSurvey[]>([
  {
    id: 1,
    uuid: 'psv-2018ec-0001',
    code: 'PSV-2018EC-0001',
    name: 'Citizen-Wing Evaluation H1',
    name_i18n: { en: 'Citizen-Wing Evaluation H1' },
    entity_id: 20,
    performance_period_id: 2,
    evaluation_criteria_set_id: 3,
    organization_unit_id: null,
    stakeholder_group_id: 1,
    survey_state_lookup_value_id: 'analysed',
    opens_at: '2027-01-08',
    closes_at: '2027-01-13',
    method: '<p>Structured Form 18 questionnaire completed independently by chartered Trade Citizen Wing delegates and verified during H1 public forum.</p>',
    population_size: 12,
    response_count: 9,
    result_score: 78.4,
    conducted_by_party_id: null,
    report_attachments: [makeAttachment(901, 'PSV-2018EC-0001_Citizen_Wing_H1_Report.pdf', 'Tigist Alemu', '2027-01-14')],
    user_id: 202,
    state: 'active'
  },
  {
    id: 2,
    uuid: 'psv-2018ec-0002',
    code: 'PSV-2018EC-0002',
    name: 'Customer Satisfaction 2018',
    name_i18n: { en: 'Customer Satisfaction 2018' },
    entity_id: 20,
    performance_period_id: 1,
    evaluation_criteria_set_id: 8,
    organization_unit_id: 51,
    stakeholder_group_id: null,
    survey_state_lookup_value_id: 'open',
    opens_at: '2026-12-15',
    closes_at: '2027-01-25',
    method: '<p>Stratified exit-interview and e-licensing portal sample conducted by independent research firm across service windows.</p>',
    population_size: 1200,
    response_count: 412,
    result_score: null,
    conducted_by_party_id: 501,
    report_attachments: [],
    user_id: 202,
    state: 'active'
  },
  {
    id: 3,
    uuid: 'psv-fy27-0001',
    code: 'PSV-FY27-0001',
    name: 'Guest Satisfaction Q1',
    name_i18n: { en: 'Guest Satisfaction Q1' },
    entity_id: 7,
    performance_period_id: 4,
    evaluation_criteria_set_id: 8,
    organization_unit_id: 8,
    stakeholder_group_id: null,
    survey_state_lookup_value_id: 'closed',
    opens_at: '2026-09-15',
    closes_at: '2026-10-05',
    method: '<p>Verified POS receipt QR survey and wholesale key-account quarterly scorecard.</p>',
    population_size: 4500,
    response_count: 1830,
    result_score: 86.1,
    conducted_by_party_id: null,
    report_attachments: [makeAttachment(902, 'PSV-FY27-0001_Q1_Customer_Summary.pdf', 'Marta Tadesse', '2026-10-12')],
    user_id: 44,
    state: 'active'
  },
  {
    id: 4,
    uuid: 'psv-fy27-0002',
    code: 'PSV-FY27-0002',
    name: 'Scorecard Effectiveness',
    name_i18n: { en: 'Scorecard Effectiveness' },
    entity_id: 3,
    performance_period_id: 4,
    evaluation_criteria_set_id: 4,
    organization_unit_id: null,
    stakeholder_group_id: null,
    survey_state_lookup_value_id: 'draft',
    opens_at: '2027-02-01',
    closes_at: '2027-02-20',
    method: '<p>Anonymous internal employee governance pulse on BSC target clarity and coaching quality.</p>',
    population_size: 185,
    response_count: null,
    result_score: null,
    conducted_by_party_id: null,
    report_attachments: [],
    user_id: 44,
    state: 'active'
  },
  {
    id: 5,
    uuid: 'psv-2026-0001',
    code: 'PSV-2026-0001',
    name: 'Donor Consortium Review',
    name_i18n: { en: 'Donor Consortium Review' },
    entity_id: 30,
    performance_period_id: 6,
    evaluation_criteria_set_id: 8,
    organization_unit_id: 61,
    stakeholder_group_id: 4,
    survey_state_lookup_value_id: 'draft',
    opens_at: '2027-01-10',
    closes_at: '2027-01-31',
    method: '<p>Semi-annual partner technical review by WASH Donor Consortium members.</p>',
    population_size: 8,
    response_count: null,
    result_score: null,
    conducted_by_party_id: 502,
    report_attachments: [],
    user_id: 301,
    state: 'active'
  }
]);

interface SeedForm {
  id: number;
  type: RespondentType;
  /** Member, party, employee or committee id; null when anonymous. */
  respondentId: number | null;
  submittedAt: string;
  /** Rating value (5 = very high ... 1 = very low) per leaf criterion, in display order. */
  levels: number[];
  comment?: string;
  answerComments?: Record<number, string>;
}

const seedResponses: PerformanceSurveyResponse[] = [];
const seedAnswers: PerformanceSurveyAnswer[] = [];

/** Builds a response with its answers so the stored score always equals the sum of its answers. */
function seedForm(surveyId: number, form: SeedForm) {
  const survey = performanceSurveysStore.value.find(item => item.id === surveyId)!;
  const criteria = getLeafCriteria(survey.evaluation_criteria_set_id);
  const points = getCriteriaSetPoints(survey.evaluation_criteria_set_id);
  let score = 0;
  criteria.forEach((criterion, index) => {
    const point = points.find(item => item.value === form.levels[index])!;
    const weighted = weightedScore(point.score_percent, criterion.weight_percent);
    score += weighted;
    const id = seedAnswers.length + 1;
    seedAnswers.push({
      id,
      uuid: `psa-${id}`,
      entity_id: survey.entity_id,
      performance_survey_response_id: form.id,
      evaluation_criterion_id: criterion.id,
      rating_scale_point_id: point.id,
      weighted_score: weighted,
      comment: form.answerComments?.[index] ?? null,
      state: 'active'
    });
  });
  seedResponses.push({
    id: form.id,
    uuid: `psr-${form.id}`,
    entity_id: survey.entity_id,
    performance_survey_id: surveyId,
    respondent_type_lookup_value_id: form.type,
    ...respondentKeys(form.type, form.respondentId),
    score: round2(score),
    comment: form.comment ?? null,
    submitted_at: form.submittedAt,
    state: 'active'
  });
}

/**
 * Adds the anonymous forms of a large survey. `levelTotal` is the sum of every rating value, which
 * fixes the survey mean; ratings are spread evenly around it so the rows stay realistic.
 */
function seedAnonymousForms(surveyId: number, firstId: number, count: number, levelTotal: number, from: string, days: number) {
  const base = Math.floor(levelTotal / count);
  const extra = levelTotal - base * count;
  const start = Date.parse(`${from}T08:00:00Z`);
  for (let index = 0; index < count; index += 1) {
    const hasPair = index % 2 === 1 || index + 1 < count;
    const shift = hasPair ? Math.floor(index / 2) % 3 * (index % 2 === 0 ? 1 : -1) : 0;
    const sum = base + (index < extra ? 1 : 0) + shift;
    const levels = [0, 1, 2, 3].map(slot => Math.floor(sum / 4) + ((slot + index) % 4 < sum % 4 ? 1 : 0));
    const at = start + Math.floor(index * days / count) * 86400000 + index * 7 % 540 * 60000;
    seedForm(surveyId, {
      id: firstId + index,
      type: 'anonymous',
      respondentId: null,
      submittedAt: new Date(at).toISOString().replace('.000Z', 'Z'),
      levels
    });
  }
}

// PSV-2018EC-0001: nine forms, mean 78.40 (first three are the SQL examples: 81.00, 74.00, 80.00).
seedForm(1, {
  id: 1,
  type: 'stakeholder',
  respondentId: 1,
  submittedAt: '2027-01-12T08:00:00Z',
  levels: [4, 4, 5, 3, 4, 4, 4, 4],
  comment: 'Charter standards visibly improved at licensing counters.',
  answerComments: { 0: 'Review notice shared 10 days ahead.', 2: 'Charter displayed at every counter.' }
});
seedForm(1, {
  id: 2,
  type: 'stakeholder',
  respondentId: 2,
  submittedAt: '2027-01-12T08:20:00Z',
  levels: [4, 3, 3, 4, 4, 4, 4, 4],
  comment: 'Request faster follow-up on women entrepreneur inquiries.'
});
seedForm(1, {
  id: 3,
  type: 'stakeholder',
  respondentId: 3,
  submittedAt: '2027-01-12T08:40:00Z',
  levels: [5, 4, 4, 3, 4, 4, 4, 4],
  comment: 'Online renewal cut waiting time.'
});
[
  [4, 4, 4, 4, 4, 3, 4, 4],
  [4, 4, 4, 4, 4, 4, 4, 3],
  [4, 4, 4, 4, 3, 4, 4, 4],
  [3, 4, 4, 4, 4, 4, 4, 4],
  [4, 3, 5, 4, 4, 4, 4, 4],
  [4, 4, 4, 4, 4, 4, 4, 4]
].forEach((levels, index) =>
  seedForm(1, {
    id: 11 + index,
    type: 'anonymous',
    respondentId: null,
    submittedAt: `2027-01-12T09:${String(index * 9).padStart(2, '0')}:00Z`,
    levels
  })
);

// PSV-FY27-0001: 1,830 forms, mean 86.10 (first two are the SQL examples: 90.00, 70.00).
seedForm(3, {
  id: 4,
  type: 'customer',
  respondentId: 8840,
  submittedAt: '2026-09-30T17:00:00Z',
  levels: [5, 5, 4, 4],
  comment: 'Consistent cold-chain delivery across Q1.'
});
seedForm(3, {
  id: 5,
  type: 'anonymous',
  respondentId: null,
  submittedAt: '2026-10-01T09:12:00Z',
  levels: [4, 4, 3, 3],
  comment: 'Peak-hour checkout needs more cashiers.'
});
seedAnonymousForms(3, 1001, 1828, 31480, '2026-09-15', 21);

// PSV-2018EC-0002: 412 forms so far, still open.
seedForm(2, {
  id: 6,
  type: 'customer',
  respondentId: 9410,
  submittedAt: '2026-12-20T09:30:00Z',
  levels: [4, 4, 4, 4],
  comment: 'Renewal batch guidance was clear.'
});
seedForm(2, {
  id: 7,
  type: 'anonymous',
  respondentId: null,
  submittedAt: '2026-12-21T10:05:00Z',
  levels: [4, 3, 4, 4],
  comment: 'Helpful officer at the Kirkos window.'
});
seedAnonymousForms(2, 3001, 410, 6400, '2026-12-15', 8);

export const surveyResponsesStore = ref<PerformanceSurveyResponse[]>(seedResponses);
export const surveyAnswersStore = ref<PerformanceSurveyAnswer[]>(seedAnswers);

let surveySeq = 10;
let responseSeq = seedResponses.reduce((max, response) => Math.max(max, response.id), 0);
let answerSeq = seedAnswers.length;

export function nextSurveyId() {
  surveySeq += 1;
  return surveySeq;
}

export function nextResponseId() {
  responseSeq += 1;
  return responseSeq;
}

export function nextAnswerId() {
  answerSeq += 1;
  return answerSeq;
}

/** PSV-<period key>-<sequence>, e.g. PP-2018EC-H1 -> PSV-2018EC-0003, PP-FY2027 -> PSV-FY27-0003. */
export function nextSurveyCode(periodId: number): string {
  const periodKey = (findPeriod(periodId)?.code ?? 'PP-2026')
    .replace(/^PP-/, '')
    .replace(/-[HQM]\d+$/, '')
    .replace(/^FY20(\d\d)$/, 'FY$1');
  const prefix = `PSV-${periodKey}-`;
  const last = performanceSurveysStore.value
    .filter(survey => survey.code.startsWith(prefix))
    .reduce((max, survey) => Math.max(max, Number(survey.code.slice(prefix.length)) || 0), 0);
  return `${prefix}${String(last + 1).padStart(4, '0')}`;
}

export function findCriteriaSet(setId: number | null) {
  return evaluationCriteriaSetsStore.value.find(evaluationCriteriaSet => evaluationCriteriaSet.id === setId) || null;
}

export function getLeafCriteria(setId: number) {
  const matchingEvaluationCriteria = evaluationCriteriaStore.value.filter(evaluationCriteria => evaluationCriteria.evaluation_criteria_set_id === setId && evaluationCriteria.state === 'active').sort((a, b) => a.order - b.order);
  return matchingEvaluationCriteria.filter(criterion => !hasChildHierarchyRows(criterion.id, matchingEvaluationCriteria));
}

export function getCriteriaSetPoints(setId: number) {
  const criteriaSet = findCriteriaSet(setId);
  return criteriaSet ? ratingScalePointsStore.value.filter(ratingScalePoint => ratingScalePoint.rating_scale_id === criteriaSet.rating_scale_id && ratingScalePoint.state === 'active').sort((a, b) => b.value - a.value) : [];
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * PerformanceSurveyResponse CHECK: only the key that matches the respondent type is set.
 * Anonymous responses keep all four keys NULL.
 */
export function respondentKeys(type: RespondentType, respondentId: number | null): RespondentKeys {
  return {
    stakeholder_group_member_id: type === 'stakeholder' ? respondentId : null,
    party_id: type === 'customer' ? respondentId : null,
    employee_id: type === 'employee' ? respondentId : null,
    committee_id: type === 'committee' ? respondentId : null
  };
}

export function weightedScore(scorePercent: number, weightPercent: number): number {
  return Math.round(scorePercent * weightPercent / 100 * 1000) / 1000;
}

export function getSurveyResponses(surveyId: number) {
  return surveyResponsesStore.value.filter(surveyResponse => surveyResponse.performance_survey_id === surveyId);
}

export function getResponseAnswers(responseId: number) {
  return surveyAnswersStore.value.filter(surveyAnswer => surveyAnswer.performance_survey_response_id === responseId);
}

export function describeRespondent(response: RespondentRecord, maskComment = false): RespondentDisplay {
  if (response.respondent_type_lookup_value_id === 'anonymous') {
    return {
      name: 'Anonymous Respondent',
      sub: 'Identity Protected',
      commentText: maskComment ? 'Protected under anonymous survey policy' : response.comment || '—'
    };
  }
  if (response.respondent_type_lookup_value_id === 'stakeholder') {
    const stakeholderGroupMember = stakeholderGroupMembersStore.value.find(stakeholderGroupMember => stakeholderGroupMember.id === response.stakeholder_group_member_id);
    const stakeholderParty = stakeholderGroupMember ? stakeholderPartiesCatalog.find(stakeholderParty => stakeholderParty.id === stakeholderGroupMember.party_id) : null;
    return {
      name: stakeholderParty ? stakeholderParty.name : `Member #${response.stakeholder_group_member_id ?? '—'}`,
      sub: stakeholderGroupMember?.represents || 'Stakeholder Group Member',
      commentText: response.comment || '—'
    };
  }
  if (response.respondent_type_lookup_value_id === 'customer') {
    const customer = stakeholderPartiesCatalog.find(stakeholderParty => stakeholderParty.id === response.party_id) || findParty(response.party_id);
    return {
      name: customer ? customer.name : `Customer #${response.party_id ?? '—'}`,
      sub: customer ? customer.code : 'Customer',
      commentText: response.comment || '—'
    };
  }
  if (response.respondent_type_lookup_value_id === 'employee') {
    const employee = findEmployee(response.employee_id);
    return {
      name: employee ? employee.name : `Employee #${response.employee_id ?? '—'}`,
      sub: employee ? employee.title : 'Employee',
      commentText: response.comment || '—'
    };
  }
  if (response.respondent_type_lookup_value_id === 'committee') {
    const committee = findCommittee(response.committee_id);
    return {
      name: committee ? committee.name : `Committee #${response.committee_id ?? '—'}`,
      sub: committee ? committee.code : 'Committee',
      commentText: response.comment || '—'
    };
  }
  return { name: 'Respondent', sub: '—', commentText: response.comment || '—' };
}

export function surveyScopeLabel(survey: PerformanceSurvey): string {
  return survey.organization_unit_id ? findUnit(survey.organization_unit_id)?.name || 'Unit' : 'Whole organisation';
}

export function surveyGroupLabel(survey: PerformanceSurvey): string {
  return survey.stakeholder_group_id ? stakeholderGroupsStore.value.find(stakeholderGroup => stakeholderGroup.id === survey.stakeholder_group_id)?.name || `Group #${survey.stakeholder_group_id}` : 'Open Sample';
}

export function surveyConductorLabel(survey: PerformanceSurvey): string {
  return survey.conducted_by_party_id ? findParty(survey.conducted_by_party_id)?.name || '—' : 'Internal';
}

export function getCustomerOptions(): SelectOption[] {
  const seen = new Set<number>();
  const result: SelectOption[] = [];
  for (const stakeholderParty of stakeholderPartiesCatalog) {
    seen.add(stakeholderParty.id);
    result.push({ value: String(stakeholderParty.id), label: `${stakeholderParty.name} (${stakeholderParty.code})` });
  }
  for (const party of partyRefs) {
    if (!seen.has(party.id) && party.kind === 'customer') {
      seen.add(party.id);
      result.push({ value: String(party.id), label: `${party.name} (${party.code})` });
    }
  }
  return result;
}

export function getFirmOptions(): SelectOption[] {
  return partyRefs.filter(party => party.kind === 'firm').map(party => ({ value: String(party.id), label: `${party.name} (${party.code})` }));
}

export function getGroupMemberOptions(groupId: number | null): SelectOption[] {
  return stakeholderGroupMembersStore.value.filter(stakeholderGroupMember => stakeholderGroupMember.state === 'active' && stakeholderGroupMember.stakeholder_group_id === groupId).map(stakeholderGroupMember => {
    const stakeholderParty = stakeholderPartiesCatalog.find(stakeholderParty => stakeholderParty.id === stakeholderGroupMember.party_id);
    const label = stakeholderParty ? `${stakeholderParty.name}${stakeholderGroupMember.represents ? ` · ${stakeholderGroupMember.represents}` : ''}` : `Member #${stakeholderGroupMember.id}`;
    return { value: String(stakeholderGroupMember.id), label: label };
  });
}

export function getEmployeeOptions(entityId?: number | null): SelectOption[] {
  return getEmployees().filter(employee => !entityId || employee.entity_id === entityId).map(employee => ({ value: String(employee.id), label: `${employee.name} (${employee.code})` }));
}

export function getCommitteeOptions(entityId?: number | null): SelectOption[] {
  return getCommittees().filter(committee => !entityId || committee.entity_id === entityId).map(committee => ({ value: String(committee.id), label: `${committee.name} (${committee.code})` }));
}

// ─── Form options ───────────────────────────────────────────────────────────

const SURVEY_CRITERIA_USES: EvaluationCriteriaUse[] = [
  'stakeholder',
  'customer_satisfaction',
  'employee_survey',
  'system_effectiveness'
];

export const surveyEntityOptions = pmsEntitiesCatalog.map(entity => ({
  value: String(entity.id),
  label: entity.name,
  parentValue: entity.parent_id === null ? null : String(entity.parent_id),
  type: entity.type
}));

/** The entity and its parents: a branch is measured in the period of the organisation above it. */
function entityLineage(entityId: number): number[] {
  const ids: number[] = [];
  let current = getEntityById(entityId);
  while (current && !ids.includes(current.id)) {
    ids.push(current.id);
    current = current.parent_id ? getEntityById(current.parent_id) : null;
  }
  return ids;
}

export function getSurveyPeriodOptions(entityId: number): SelectOption[] {
  const lineage = entityLineage(entityId);
  return getPeriods()
    .filter(period => !entityId || lineage.includes(period.entity_id))
    .map(period => ({ value: String(period.id), label: `${period.name} (${period.code})` }));
}

export function getSurveyCriteriaSetOptions(entityId: number): SelectOption[] {
  const lineage = entityLineage(entityId);
  return evaluationCriteriaSetsStore.value
    .filter(
      set =>
        set.state === 'active'
        && set.status_lookup_value_id !== 'REJECT'
        && SURVEY_CRITERIA_USES.includes(set.use_lookup_value_id)
        && (set.entity_id === null || lineage.includes(set.entity_id))
    )
    .map(set => ({ value: String(set.id), label: `${set.name} (${set.code})` }));
}

export function getSurveyUnitOptions(entityId: number): SelectOption[] {
  return getUnits()
    .filter(unit => !entityId || unit.entity_id === entityId)
    .map(unit => ({ value: String(unit.id), label: `${unit.name} (${unit.code})` }));
}

export function getSurveyGroupOptions(entityId: number): SelectOption[] {
  return stakeholderGroupsStore.value
    .filter(group => group.state === 'active' && (!entityId || group.entity_id === entityId))
    .map(group => ({ value: String(group.id), label: `${group.name} (${group.code})` }));
}

/** Stakeholder members can only answer when the survey names their group. */
export function getRespondentTypeOptions(groupId: number | null) {
  return respondentTypeOptions.filter(option => option.value !== 'stakeholder' || groupId !== null);
}

export function getRespondentOptions(
  type: RespondentType,
  scope: { entityId: number; groupId: number | null }
): SelectOption[] {
  switch (type) {
    case 'stakeholder': return getGroupMemberOptions(scope.groupId);
    case 'customer': return getCustomerOptions();
    case 'employee': return getEmployeeOptions(scope.entityId);
    case 'committee': return getCommitteeOptions(scope.entityId);
    case 'anonymous': return [];
  }
}

export function respondentFieldLabel(type: RespondentType): string {
  switch (type) {
    case 'stakeholder': return 'Member';
    case 'customer': return 'Customer';
    case 'employee': return 'Employee';
    case 'committee': return 'Committee';
    case 'anonymous': return 'Respondent';
  }
}

// ─── Response editing (used by Create, Edit and Detail) ─────────────────────

export interface AnswerDraft {
  pointId: string;
  comment: string;
}

export interface ResponseDraft {
  /** Negative until the response is saved. */
  id: number;
  respondent_type_lookup_value_id: RespondentType;
  respondent_id: string;
  submitted_at: string;
  comment: string;
  answers: Record<number, AnswerDraft>;
}

export interface SurveyWindow {
  opens_at: string | null;
  closes_at: string | null;
}

let draftSeq = 0;

function emptyAnswers(setId: number): Record<number, AnswerDraft> {
  return Object.fromEntries(getLeafCriteria(setId).map(criterion => [criterion.id, { pointId: '', comment: '' }]));
}

/** Editable drafts for every stored response of a survey. */
export function surveyResponseDrafts(surveyId: number, setId: number): ResponseDraft[] {
  const answers = new Map<number, PerformanceSurveyAnswer[]>();
  for (const answer of surveyAnswersStore.value) {
    const list = answers.get(answer.performance_survey_response_id);
    if (list) list.push(answer);
    else answers.set(answer.performance_survey_response_id, [answer]);
  }
  return getSurveyResponses(surveyId).map(response => responseToDraft(response, setId, answers.get(response.id) ?? []));
}

export function createResponseDraft(setId: number, groupId: number | null): ResponseDraft {
  draftSeq -= 1;
  return {
    id: draftSeq,
    respondent_type_lookup_value_id: groupId ? 'stakeholder' : 'anonymous',
    respondent_id: '',
    submitted_at: todayIso(),
    comment: '',
    answers: emptyAnswers(setId)
  };
}

export function responseToDraft(
  response: PerformanceSurveyResponse,
  setId: number,
  stored: PerformanceSurveyAnswer[] = getResponseAnswers(response.id)
): ResponseDraft {
  const answers = emptyAnswers(setId);
  for (const answer of stored) {
    if (answers[answer.evaluation_criterion_id]) {
      answers[answer.evaluation_criterion_id] = {
        pointId: String(answer.rating_scale_point_id),
        comment: answer.comment ?? ''
      };
    }
  }
  const respondentId =
    response.stakeholder_group_member_id ?? response.party_id ?? response.employee_id ?? response.committee_id;
  return {
    id: response.id,
    respondent_type_lookup_value_id: response.respondent_type_lookup_value_id,
    respondent_id: respondentId ? String(respondentId) : '',
    submitted_at: response.submitted_at,
    comment: response.comment ?? '',
    answers
  };
}

/** The draft as the row it will be stored as, for display before saving. */
export function draftToRespondent(draft: ResponseDraft): RespondentRecord {
  const type = draft.respondent_type_lookup_value_id;
  return {
    respondent_type_lookup_value_id: type,
    ...respondentKeys(type, draft.respondent_id ? Number(draft.respondent_id) : null),
    comment: draft.comment.trim() || null
  };
}

export function draftAnswerScore(draft: ResponseDraft, criterion: { id: number; weight_percent: number }): number | null {
  const pointId = Number(draft.answers[criterion.id]?.pointId);
  const point = pointId ? ratingScalePointsStore.value.find(item => item.id === pointId) : null;
  return point ? weightedScore(point.score_percent, criterion.weight_percent) : null;
}

export function draftScore(draft: ResponseDraft, setId: number): number {
  return round2(getLeafCriteria(setId).reduce((sum, criterion) => sum + (draftAnswerScore(draft, criterion) ?? 0), 0));
}

export function countRatedAnswers(draft: ResponseDraft, setId: number): number {
  return getLeafCriteria(setId).filter(criterion => !!draft.answers[criterion.id]?.pointId).length;
}

export function validateResponseDraft(draft: ResponseDraft, setId: number, window: SurveyWindow): Record<string, string> {
  const errors: Record<string, string> = {};
  const type = draft.respondent_type_lookup_value_id;
  if (type !== 'anonymous' && !draft.respondent_id) {
    errors.respondent = `${respondentFieldLabel(type)} is required.`;
  }
  const day = draft.submitted_at.slice(0, 10);
  if (!day) {
    errors.submitted_at = 'Submitted date is required.';
  } else if (window.opens_at && day < window.opens_at.slice(0, 10)) {
    errors.submitted_at = 'Date is before the survey opens.';
  } else if (window.closes_at && day > window.closes_at.slice(0, 10)) {
    errors.submitted_at = 'Date is after the survey closes.';
  }
  const total = getLeafCriteria(setId).length;
  if (total === 0) {
    errors.answers = 'The criteria set has no criteria to rate.';
  } else if (countRatedAnswers(draft, setId) < total) {
    errors.answers = `Rate all ${total} criteria before saving.`;
  }
  return errors;
}

/** Inserts or updates one response and replaces its answers, one row per leaf criterion. */
export function saveResponseDraft(survey: PerformanceSurvey, draft: ResponseDraft): number {
  const setId = survey.evaluation_criteria_set_id;
  const existing = draft.id > 0 ? surveyResponsesStore.value.find(response => response.id === draft.id) : undefined;
  const responseId = existing?.id ?? nextResponseId();
  const values = {
    ...draftToRespondent(draft),
    score: draftScore(draft, setId),
    submitted_at: draft.submitted_at
  };
  if (existing) {
    Object.assign(existing, values);
  } else {
    surveyResponsesStore.value.push({
      id: responseId,
      uuid: `psr-${responseId}`,
      entity_id: survey.entity_id,
      performance_survey_id: survey.id,
      ...values,
      state: 'active'
    });
  }
  const answers: PerformanceSurveyAnswer[] = [];
  for (const criterion of getLeafCriteria(setId)) {
    const weighted = draftAnswerScore(draft, criterion);
    if (weighted === null) continue;
    const answerId = nextAnswerId();
    answers.push({
      id: answerId,
      uuid: `psa-${answerId}`,
      entity_id: survey.entity_id,
      performance_survey_response_id: responseId,
      evaluation_criterion_id: criterion.id,
      rating_scale_point_id: Number(draft.answers[criterion.id].pointId),
      weighted_score: weighted,
      comment: draft.answers[criterion.id].comment.trim() || null,
      state: 'active'
    });
  }
  surveyAnswersStore.value = surveyAnswersStore.value
    .filter(answer => answer.performance_survey_response_id !== responseId)
    .concat(answers);
  return responseId;
}

export function deleteResponses(responseIds: number[]): void {
  if (responseIds.length === 0) return;
  const ids = new Set(responseIds);
  surveyAnswersStore.value = surveyAnswersStore.value.filter(answer => !ids.has(answer.performance_survey_response_id));
  surveyResponsesStore.value = surveyResponsesStore.value.filter(response => !ids.has(response.id));
}

/** Removes surveys together with their responses and answers. */
export function deleteSurveys(surveyIds: number[]): void {
  const ids = new Set(surveyIds);
  deleteResponses(
    surveyResponsesStore.value.filter(response => ids.has(response.performance_survey_id)).map(response => response.id)
  );
  performanceSurveysStore.value = performanceSurveysStore.value.filter(survey => !ids.has(survey.id));
}

// ─── Totals and lifecycle ───────────────────────────────────────────────────

export function surveyMeanScore(surveyId: number): number | null {
  const scores = getSurveyResponses(surveyId)
    .filter(response => response.state === 'active' && response.score !== null)
    .map(response => Number(response.score));
  return scores.length > 0 ? round2(scores.reduce((sum, score) => sum + score, 0) / scores.length) : null;
}

/**
 * Keeps response_count and result_score in step with the lines until the survey is analysed.
 * Draft: both NULL. Open: count only. Closed: count and provisional mean. Analysed: frozen.
 */
export function refreshSurveyTotals(survey: PerformanceSurvey): void {
  const state = survey.survey_state_lookup_value_id;
  if (state === 'analysed') return;
  survey.response_count =
    state === 'draft' ? null : getSurveyResponses(survey.id).filter(response => response.state === 'active').length;
  survey.result_score = state === 'closed' ? surveyMeanScore(survey.id) : null;
}

/** The lifecycle only moves forward: draft -> open -> closed -> analysed. */
export function nextSurveyState(state: SurveyState): SurveyState | null {
  const index = surveyStateOptions.findIndex(option => option.value === state);
  return surveyStateOptions[index + 1]?.value ?? null;
}

export function moveSurveyTo(survey: PerformanceSurvey, state: SurveyState): { ok: boolean; error?: string } {
  if (nextSurveyState(survey.survey_state_lookup_value_id) !== state) {
    return { ok: false, error: `A ${surveyStateLabel(survey.survey_state_lookup_value_id).toLowerCase()} survey cannot move to ${surveyStateLabel(state)}.` };
  }
  if (state === 'open' && getLeafCriteria(survey.evaluation_criteria_set_id).length === 0) {
    return { ok: false, error: 'The criteria set has no criteria to rate.' };
  }
  if (state === 'analysed' && surveyMeanScore(survey.id) === null) {
    return { ok: false, error: 'Record at least one response before analysing.' };
  }
  if (state === 'analysed') refreshSurveyTotals(survey);
  survey.survey_state_lookup_value_id = state;
  refreshSurveyTotals(survey);
  return { ok: true };
}

// ─── Survey header (Quick Create, Create and Edit) ──────────────────────────

export interface SurveyFormValues {
  entity_id: string;
  name: string;
  performance_period_id: string;
  evaluation_criteria_set_id: string;
  organization_unit_id: string;
  stakeholder_group_id: string;
  opens_at: string;
  closes_at: string;
  population_size: string;
  conducted_by_party_id: string;
  method: string;
  report_attachments: UploadedDocumentFile[];
}

export function emptySurveyForm(): SurveyFormValues {
  return {
    entity_id: '',
    name: '',
    performance_period_id: '',
    evaluation_criteria_set_id: '',
    organization_unit_id: '',
    stakeholder_group_id: '',
    opens_at: '',
    closes_at: '',
    population_size: '',
    conducted_by_party_id: '',
    method: '',
    report_attachments: []
  };
}

export function surveyToForm(survey: PerformanceSurvey): SurveyFormValues {
  const text = (value: number | string | null) => (value === null ? '' : String(value));
  return {
    entity_id: text(survey.entity_id),
    name: survey.name,
    performance_period_id: text(survey.performance_period_id),
    evaluation_criteria_set_id: text(survey.evaluation_criteria_set_id),
    organization_unit_id: text(survey.organization_unit_id),
    stakeholder_group_id: text(survey.stakeholder_group_id),
    opens_at: text(survey.opens_at).slice(0, 10),
    closes_at: text(survey.closes_at).slice(0, 10),
    population_size: text(survey.population_size),
    conducted_by_party_id: text(survey.conducted_by_party_id),
    method: text(survey.method),
    report_attachments: [...survey.report_attachments]
  };
}

export function validateSurveyForm(form: SurveyFormValues): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.entity_id) errors.entity_id = 'Entity is required.';
  if (!form.name.trim()) errors.name = 'Title is required.';
  if (!form.performance_period_id) errors.performance_period_id = 'Period is required.';
  if (!form.evaluation_criteria_set_id) errors.evaluation_criteria_set_id = 'Criteria set is required.';
  if (form.opens_at && form.closes_at && form.closes_at < form.opens_at) {
    errors.closes_at = 'Closing date cannot be before the opening date.';
  }
  const population = String(form.population_size ?? '').trim();
  if (population && !/^[1-9]\d*$/.test(population)) {
    errors.population_size = 'Population must be a positive whole number.';
  }
  return errors;
}

function surveyValues(form: SurveyFormValues, currentName?: LocalizedJsonb) {
  const optionalId = (value: string) => (value ? Number(value) : null);
  const name = form.name.trim();
  return {
    name,
    name_i18n: toLocalizedJsonb(name, currentName?.am),
    entity_id: Number(form.entity_id),
    performance_period_id: Number(form.performance_period_id),
    evaluation_criteria_set_id: Number(form.evaluation_criteria_set_id),
    organization_unit_id: optionalId(form.organization_unit_id),
    stakeholder_group_id: optionalId(form.stakeholder_group_id),
    opens_at: form.opens_at || null,
    closes_at: form.closes_at || null,
    method: form.method.trim() || null,
    population_size: optionalId(String(form.population_size ?? '').trim()),
    conducted_by_party_id: optionalId(form.conducted_by_party_id),
    report_attachments: [...form.report_attachments]
  };
}

/** Adds a draft survey and returns the stored record. */
export function createSurvey(form: SurveyFormValues): PerformanceSurvey {
  const id = nextSurveyId();
  performanceSurveysStore.value.unshift({
    id,
    uuid: `psv-${id}`,
    code: nextSurveyCode(Number(form.performance_period_id)),
    ...surveyValues(form),
    survey_state_lookup_value_id: 'draft',
    response_count: null,
    result_score: null,
    user_id: 1,
    state: 'active'
  });
  return performanceSurveysStore.value[0];
}

export function updateSurvey(survey: PerformanceSurvey, form: SurveyFormValues): void {
  Object.assign(survey, surveyValues(form, survey.name_i18n));
}
