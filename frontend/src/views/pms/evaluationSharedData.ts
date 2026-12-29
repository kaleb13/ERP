import { ref } from 'vue';
import type { UploadedDocumentFile } from '../../components/common/forms/FormFileUpload.vue';
import { pmsEmployeesCatalog, pmsOrgUnitsCatalog, pmsCommitteesCatalog, pmsJobPositionsCatalog } from './scorecardData';
import { getEntityById, performancePeriodsStore } from './performancePeriodData';
import { importBatchesStore } from './d1/governanceData';
import { performanceFrameworksStore } from './performanceFrameworkData';
import { ratingLevelSetsStore, ratingLevelsStore } from './ratingLevelSetData';
import type { Appraisal } from './appraisalData';
import type { PerformancePeriodRecord } from './performancePeriodData';

// ═════════════════════════════════════════════════════════════════════════════
// HR SECTION 14.8 EVALUATION — SHARED REFERENCES
// Authoritative SQL: PMS/hr_pms-v9.sql (`#14.8 Evaluation`)
// References used by every section 14.8 table (people, units, periods, HR links)
// ═════════════════════════════════════════════════════════════════════════════

type ID = number | null | undefined;

export type DistributionPolicy = 'none' | 'advisory' | 'justify' | 'enforce';
export type AnnualResultMethod = 'average_of_periods' | 'last_period' | 'weighted_periods';

export interface SelectOption {
  value: string;
  label: string;
}

export interface FrameworkPolicy {
  distribution_policy: DistributionPolicy;
  annual_result_method: AnnualResultMethod;
  min_service_months: number;
  bonus_cap_percent: number;
  forbid_self_approval: boolean;
  score_max: number;
}

export const currentEmployeeId = ref(201);

export const EXTRA_EMPLOYEES = [
  {
    id: 208,
    entity_id: 20,
    organization_unit_id: 52,
    job_position_id: 82,
    code: 'EMP-0208',
    name: 'Kaleb Tsegaye',
    title: 'Inspection Team Lead',
    avatar: 'https://i.pravatar.cc/100?img=14'
  },
  {
    id: 209,
    entity_id: 20,
    organization_unit_id: 52,
    job_position_id: 83,
    code: 'EMP-0209',
    name: 'Hanna Mekuria',
    title: 'Trade Inspector',
    avatar: 'https://i.pravatar.cc/100?img=21'
  },
  {
    id: 211,
    entity_id: 20,
    organization_unit_id: 51,
    job_position_id: 83,
    code: 'EMP-0211',
    name: 'Natnael Solomon',
    title: 'Junior Examiner',
    avatar: 'https://i.pravatar.cc/100?img=53'
  },
  {
    id: 212,
    entity_id: 20,
    organization_unit_id: 53,
    job_position_id: 83,
    code: 'EMP-0212',
    name: 'Frehiwot Alemayehu',
    title: 'Planning Officer',
    avatar: 'https://i.pravatar.cc/100?img=44'
  },
  {
    id: 213,
    entity_id: 20,
    organization_unit_id: 53,
    job_position_id: 83,
    code: 'EMP-0213',
    name: 'Bereket Wolde',
    title: 'Policy Analyst',
    avatar: 'https://i.pravatar.cc/100?img=59'
  }
];

export const EXTRA_UNITS = [{ id: 2, entity_id: 3, code: 'OU-OPS', name: 'Corporate Operations' }];

export const EXTRA_COMMITTEES = [
  { id: 24, entity_id: 20, code: 'COM-EVAL', name: 'Peer Evaluation Committee' },
  { id: 25, entity_id: 20, code: 'COM-CAL', name: 'Calibration Panel' }
];

export const EXTRA_PERIODS: PerformancePeriodRecord[] = [
  {
    id: 10,
    code: 'PP-2017EC',
    name: 'FY 2025/26 Annual',
    entity_id: 20,
    performance_framework_id: 1,
    parent_id: null,
    strategic_plan_id: 1,
    period_type: 'annual',
    period_state: 'closed',
    results_announced_at: '2026-07-22',
    period_start: '2025-07-08',
    period_end: '2026-07-07',
    planning_due_date: '2025-07-18',
    plan_lock_date: '2025-07-20',
    agreement_due_date: '2025-07-22',
    evaluation_start_date: '2026-07-08',
    evaluation_due_date: '2026-07-20',
    state: 'active',
    logs: []
  },
  {
    id: 11,
    code: 'PP-2017EC-H1',
    name: 'FY 2025/26 H1',
    entity_id: 20,
    performance_framework_id: 1,
    parent_id: 10,
    strategic_plan_id: 1,
    period_type: 'half_year',
    period_state: 'closed',
    results_announced_at: '2026-01-24',
    period_start: '2025-07-08',
    period_end: '2026-01-07',
    planning_due_date: '2025-07-18',
    plan_lock_date: '2025-07-20',
    agreement_due_date: '2025-07-22',
    evaluation_start_date: '2026-01-08',
    evaluation_due_date: '2026-01-20',
    state: 'active',
    logs: []
  },
  {
    id: 12,
    code: 'PP-2017EC-H2',
    name: 'FY 2025/26 H2',
    entity_id: 20,
    performance_framework_id: 1,
    parent_id: 10,
    strategic_plan_id: 1,
    period_type: 'half_year',
    period_state: 'closed',
    results_announced_at: '2026-07-20',
    period_start: '2026-01-08',
    period_end: '2026-07-07',
    planning_due_date: '2026-01-18',
    plan_lock_date: '2026-01-20',
    agreement_due_date: '2026-01-22',
    evaluation_start_date: '2026-07-08',
    evaluation_due_date: '2026-07-20',
    state: 'active',
    logs: []
  }
];

export const partyRefs = [
  { id: 501, code: 'PTY-0501', name: 'Abyssinia Research Advisory', kind: 'firm' },
  { id: 502, code: 'PTY-0502', name: 'East Africa Survey Institute', kind: 'firm' },
  { id: 8840, code: 'CUST-8840', name: 'Blue Nile Hospitality PLC', kind: 'customer' },
  { id: 8841, code: 'CUST-8841', name: 'Awash Commercial Importers', kind: 'customer' },
  { id: 9101, code: 'EXT-9101', name: 'Dr. Solomon Tilahun (Donor Reviewer)', kind: 'evaluator' },
  { id: 9102, code: 'EXT-9102', name: 'chamber Citizen Wing Delegate', kind: 'stakeholder' }
];

export const jobGradeRefs = [
  { id: 1, code: 'JG-XII', name: 'Grade XII Executive' },
  { id: 2, code: 'JG-X', name: 'Grade X Director' },
  { id: 3, code: 'JG-VIII', name: 'Grade VIII Senior Specialist' },
  { id: 4, code: 'JG-VI', name: 'Grade VI Officer' }
];

export const disciplinaryCaseRefs = [
  {
    id: 27,
    code: 'DSC-2017EC-0027',
    employee_id: 201,
    summary: 'Prior-year cascade completion warning'
  },
  {
    id: 31,
    code: 'DSC-2018EC-0031',
    employee_id: 207,
    summary: 'Late evaluation window penalty referral'
  },
  {
    id: 34,
    code: 'DSC-2018EC-0034',
    employee_id: 208,
    summary: 'Missed H1 appraisal deadline written reprimand'
  }
];

export const leaveRequestRefs = [
  {
    id: 401,
    code: 'LR-2018EC-0401',
    employee_id: 206,
    leave_type: 'Maternity Leave',
    start_date: '2026-08-01',
    end_date: '2026-11-28',
    approved_days: 88
  },
  {
    id: 402,
    code: 'LR-2018EC-0402',
    employee_id: 205,
    leave_type: 'Certified Medical Leave',
    start_date: '2026-09-10',
    end_date: '2026-10-12',
    approved_days: 22
  },
  {
    id: 403,
    code: 'LR-2018EC-0403',
    employee_id: 213,
    leave_type: 'Sponsored Study Leave',
    start_date: '2026-07-08',
    end_date: '2027-01-07',
    approved_days: 180
  }
];

export const employeeMovementRefs = [
  {
    id: 601,
    code: 'EMV-2018EC-0601',
    employee_id: 211,
    movement_type: 'Probationary Appointment',
    effective_date: '2026-07-08',
    summary: 'Initial civil-service appointment to Licensing Directorate'
  },
  {
    id: 602,
    code: 'EMV-2018EC-0602',
    employee_id: 212,
    movement_type: 'Inter-Agency Transfer In',
    effective_date: '2026-10-01',
    summary: 'Transferred from Addis AbabaBranch into Planning Directorate'
  }
];

export const workflowRefs = [
  { id: 701, code: 'WF-PMS-0701', name: 'Directive 404 Two-Step Verification' },
  { id: 702, code: 'WF-PMS-0702', name: 'HR Special Case Confirmation' },
  { id: 703, code: 'WF-PMS-0703', name: 'Executive Appraisal Final Sign-Off' }
];

export function getEmployees() {
  const seen = new Set<number>();
  const result = [];
  for (const pmsEmployee of [...pmsEmployeesCatalog, ...EXTRA_EMPLOYEES]) {
    if (!seen.has(pmsEmployee.id)) {
      seen.add(pmsEmployee.id);
      result.push(pmsEmployee);
    }
  }
  return result;
}

export function findEmployee(employeeId: ID) {
  return employeeId && getEmployees().find(employee => employee.id === employeeId) || null;
}

export function getUnits() {
  const seen = new Set<number>();
  const result = [];
  for (const pmsOrgUnit of [...pmsOrgUnitsCatalog, ...EXTRA_UNITS]) {
    if (!seen.has(pmsOrgUnit.id)) {
      seen.add(pmsOrgUnit.id);
      result.push(pmsOrgUnit);
    }
  }
  return result;
}

export function findUnit(unitId: ID) {
  return unitId && getUnits().find(unit => unit.id === unitId) || null;
}

export function getCommittees() {
  const seen = new Set<number>();
  const result = [];
  for (const pmsCommittee of [...pmsCommitteesCatalog, ...EXTRA_COMMITTEES]) {
    if (!seen.has(pmsCommittee.id)) {
      seen.add(pmsCommittee.id);
      result.push(pmsCommittee);
    }
  }
  return result;
}

export function findCommittee(committeeId: ID) {
  return committeeId && getCommittees().find(committee => committee.id === committeeId) || null;
}

export function getPeriods() {
  const seen = new Set<number>();
  const result = [];
  for (const performancePeriod of [...performancePeriodsStore.value, ...EXTRA_PERIODS]) {
    if (!seen.has(performancePeriod.id)) {
      seen.add(performancePeriod.id);
      result.push(performancePeriod);
    }
  }
  return result;
}

export function findPeriod(periodId: ID) {
  return periodId && getPeriods().find(period => period.id === periodId) || null;
}

export function findJobPosition(positionId: ID) {
  return positionId && pmsJobPositionsCatalog.find(pmsJobPosition => pmsJobPosition.id === positionId) || null;
}

export function findJobGrade(gradeId: ID) {
  return gradeId && jobGradeRefs.find(jobGrade => jobGrade.id === gradeId) || null;
}

export function findParty(partyId: ID) {
  return partyId && partyRefs.find(party => party.id === partyId) || null;
}

export function findDisciplinaryCase(caseId: ID) {
  return caseId && disciplinaryCaseRefs.find(disciplinaryCase => disciplinaryCase.id === caseId) || null;
}

export function findLeaveRequest(requestId: ID) {
  return requestId && leaveRequestRefs.find(leaveRequest => leaveRequest.id === requestId) || null;
}

export function findEmployeeMovement(movementId: ID) {
  return movementId && employeeMovementRefs.find(employeeMovement => employeeMovement.id === movementId) || null;
}

export function findLegacyBatch(batchId: ID) {
  return batchId && importBatchesStore.value.find(importBatch => importBatch.id === batchId) || null;
}

export function entityName(entityId: ID) {
  return entityId ? getEntityById(entityId)?.name || `Entity #${entityId}` : '—';
}

export function getFrameworkPolicy(frameworkId: ID): FrameworkPolicy {
  const performanceFramework = performanceFrameworksStore.value.find(performanceFramework => performanceFramework.id === frameworkId);
  const score_max = performanceFramework?.score_max ?? 100;
  switch (frameworkId) {
    case 1:
    case 7: return {
      distribution_policy: 'justify',
      annual_result_method: 'average_of_periods',
      min_service_months: 3,
      bonus_cap_percent: 10,
      forbid_self_approval: true,
      score_max: score_max
    };
    case 2: return {
      distribution_policy: 'enforce',
      annual_result_method: 'weighted_periods',
      min_service_months: 3,
      bonus_cap_percent: 15,
      forbid_self_approval: true,
      score_max: score_max
    };
    case 3: return {
      distribution_policy: 'none',
      annual_result_method: 'last_period',
      min_service_months: 3,
      bonus_cap_percent: 0,
      forbid_self_approval: true,
      score_max: score_max
    };
    case 4: return {
      distribution_policy: 'none',
      annual_result_method: 'average_of_periods',
      min_service_months: 2,
      bonus_cap_percent: 5,
      forbid_self_approval: false,
      score_max: score_max
    };
    case 5:
    case 6:
    default: return {
      distribution_policy: 'advisory',
      annual_result_method: 'average_of_periods',
      min_service_months: 3,
      bonus_cap_percent: 10,
      forbid_self_approval: true,
      score_max: score_max
    };
  }
}

export function isSelfApprovalBlocked(frameworkId: ID, subjectEmployeeId: ID, actorEmployeeId = currentEmployeeId.value): boolean {
  return subjectEmployeeId ? getFrameworkPolicy(frameworkId).forbid_self_approval && subjectEmployeeId === actorEmployeeId : false;
}

export function resolveRatingLevel(score: number | null | undefined, frameworkId?: ID, ratingLevelSetId?: ID) {
  if (score == null || !Number.isFinite(score)) {
    return null;
  }
  let setId = ratingLevelSetId ?? null;
  if (!setId && frameworkId) {
    const ratingLevelSet = ratingLevelSetsStore.value.find(ratingLevelSet => ratingLevelSet.performance_framework_id === frameworkId && ratingLevelSet.is_default && ratingLevelSet.state === 'active');
    setId = ratingLevelSet?.id ?? null;
  }
  if (!setId) {
    return null;
  }
  const matchingRatingLevels = ratingLevelsStore.value.filter(ratingLevel => ratingLevel.rating_level_set_id === setId && ratingLevel.state === 'active').sort((a, b) => b.min_score - a.min_score);
  // hr_pms-v9.sql L681: the band of a score = the highest min_score <= score, score rounded to 2 decimals
  // (so 79.996 reads as 80.00 and lands in the band that starts at 80).
  const roundedScore = Math.round((score + Number.EPSILON) * 100) / 100;
  return matchingRatingLevels.find(ratingLevel => roundedScore >= ratingLevel.min_score) || matchingRatingLevels[matchingRatingLevels.length - 1] || null;
}

export function findRatingLevel(levelId: ID) {
  return levelId && ratingLevelsStore.value.find(ratingLevel => ratingLevel.id === levelId) || null;
}

export function makeAttachment(id: number, fileName: string, uploadedBy: string, uploadedAt: string, fileSize = 248320): UploadedDocumentFile {
  return {
    id,
    document_id: id,
    file_name: fileName,
    file_size: fileSize,
    mime_type: fileName.endsWith('.xlsx') ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'application/pdf',
    uploaded_by: uploadedBy,
    uploaded_at: uploadedAt,
    status: 'success',
    progress: 100
  };
}
