import { ref } from 'vue';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import type { UploadedDocumentFile } from '../../components/common/forms/FormFileUpload.vue';
import { getFrameworkPolicy, makeAttachment, findPeriod, findEmployee, findUnit, entityName, getEmployees, getUnits, getPeriods, leaveRequestRefs, employeeMovementRefs, disciplinaryCaseRefs, workflowRefs } from './evaluationSharedData';
import { getEntityLineageIds } from './ratingScaleData';
import { pmsEntitiesCatalog } from './performancePeriodData';
import { formatDisplayDate } from '../../utils/dateFormat';
import type { SelectOption } from './evaluationSharedData';
import { recordPmsActivityChange } from './pmsActivityLogData';

// ═════════════════════════════════════════════════════════════════════════════
// HR SECTION 14.8 EVALUATION — SPECIAL CASES & EXTENSION REQUESTS (2 SQL TABLES)
// Authoritative SQL: PMS/hr_pms-v9.sql (`#14.8 Evaluation`)
// Tables: PerformanceSpecialCase, EvaluationExtensionRequest
// ═════════════════════════════════════════════════════════════════════════════

export type SpecialCaseType = 'maternity_leave' | 'paternity_leave' | 'certified_illness' | 'justified_absence' | 'unjustified_absence' | 'study_leave' | 'secondment' | 'probation' | 'transfer_in' | 'transfer_out' | 'new_appointment' | 'suspension' | 'committee_assignment' | 'acting_appointment';
export type CaseTreatment = 'evaluate_normally' | 'prorate' | 'carry_forward_previous' | 'use_probation_result' | 'import_previous_office' | 'not_evaluated';
export type SpecialCaseState = 'registered' | 'evidence_pending' | 'applied' | 'rejected' | 'cancelled';
export type ExtensionState = 'submitted' | 'approved' | 'approved_with_penalty' | 'rejected' | 'expired';

export interface PerformanceSpecialCase {
  id: number;
  uuid: string;
  code: string;
  entity_id: number;
  employee_id: number;
  performance_period_id: number;
  case_type_lookup_value_id: SpecialCaseType;
  case_state_lookup_value_id: SpecialCaseState;
  start_date: string;
  end_date: string | null;
  absence_days: number | null;
  qualifying_service_months: number | null;
  treatment_lookup_value_id: CaseTreatment;
  previous_entity_id: number | null;
  previous_result_score: number | null;
  previous_result_reference: string | null;
  leave_request_id: number | null;
  employee_movement_id: number | null;
  evidence_note: string | null;
  applied_rule_note: string | null;
  registered_by_employee_id: number | null;
  decided_by_employee_id: number | null;
  decided_at: string | null;
  workflow_id: number | null;
  evidence_attachments: UploadedDocumentFile[];
  user_id: number;
  state: 'active' | 'inactive';
}

export interface EvaluationExtensionRequest {
  id: number;
  uuid: string;
  code: string;
  entity_id: number;
  performance_period_id: number;
  requested_by_employee_id: number;
  organization_unit_id: number | null;
  employee_id: number | null;
  reason: string;
  requested_until: string;
  request_state_lookup_value_id: ExtensionState;
  granted_until: string | null;
  decided_by_employee_id: number | null;
  decided_at: string | null;
  decision_note: string | null;
  disciplinary_case_id: number | null;
  user_id: number;
  state: 'active' | 'inactive';
}

export const caseTypeOptions: { value: SpecialCaseType; label: string }[] = [
  { value: 'maternity_leave', label: 'Maternity Leave' },
  { value: 'paternity_leave', label: 'Paternity Leave' },
  { value: 'certified_illness', label: 'Certified Illness' },
  { value: 'justified_absence', label: 'Justified Absence' },
  { value: 'unjustified_absence', label: 'Unjustified Absence' },
  { value: 'study_leave', label: 'Study Leave' },
  { value: 'secondment', label: 'Secondment' },
  { value: 'probation', label: 'Probation' },
  { value: 'transfer_in', label: 'Transfer In' },
  { value: 'transfer_out', label: 'Transfer Out' },
  { value: 'new_appointment', label: 'New Appointment' },
  { value: 'suspension', label: 'Suspension' },
  { value: 'committee_assignment', label: 'Committee Assignment' },
  { value: 'acting_appointment', label: 'Acting Appointment' }
];

export const treatmentOptions: { value: CaseTreatment; label: string }[] = [
  { value: 'evaluate_normally', label: 'Evaluate Normally' },
  { value: 'prorate', label: 'Prorate Service' },
  { value: 'carry_forward_previous', label: 'Carry Forward Previous' },
  { value: 'use_probation_result', label: 'Use Probation Result' },
  { value: 'import_previous_office', label: 'Import Previous Office' },
  { value: 'not_evaluated', label: 'Not Evaluated' }
];

export const caseStateOptions: { value: SpecialCaseState; label: string }[] = [
  { value: 'registered', label: 'Registered' },
  { value: 'evidence_pending', label: 'Evidence Pending' },
  { value: 'applied', label: 'Applied' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' }
];

export const requestStateOptions: { value: ExtensionState; label: string }[] = [
  { value: 'submitted', label: 'Submitted' },
  { value: 'approved', label: 'Approved' },
  { value: 'approved_with_penalty', label: 'Approved with Penalty' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'expired', label: 'Expired' }
];

export function caseTypeLabel(type: SpecialCaseType): string {
  return caseTypeOptions.find(caseTypeOption => caseTypeOption.value === type)?.label ?? type;
}

export function treatmentLabel(treatment: CaseTreatment): string {
  return treatmentOptions.find(treatmentOption => treatmentOption.value === treatment)?.label ?? treatment;
}

export function treatmentColor(treatment: CaseTreatment): BadgeColor {
  switch (treatment) {
    case 'evaluate_normally': return 'success';
    case 'prorate': return 'blue';
    case 'carry_forward_previous':
    case 'import_previous_office': return 'indigo';
    case 'use_probation_result': return 'purple';
    case 'not_evaluated': return 'warning';
  }
}

export function caseStateLabel(state: SpecialCaseState): string {
  return caseStateOptions.find(caseStateOption => caseStateOption.value === state)?.label ?? state;
}

export function caseStateColor(state: SpecialCaseState): BadgeColor {
  switch (state) {
    case 'applied': return 'success';
    case 'registered': return 'primary';
    case 'evidence_pending': return 'warning';
    case 'rejected':
    case 'cancelled': return 'error';
  }
}

export function requestStateLabel(state: ExtensionState): string {
  return requestStateOptions.find(requestStateOption => requestStateOption.value === state)?.label ?? state;
}

export function requestStateColor(state: ExtensionState): BadgeColor {
  switch (state) {
    case 'approved': return 'success';
    case 'approved_with_penalty': return 'warning';
    case 'submitted': return 'primary';
    case 'rejected': return 'error';
    case 'expired': return 'purple';
  }
}

export function needsPreviousOffice(type: string, treatment: string): boolean {
  return type === 'transfer_in' || treatment === 'import_previous_office';
}

export function isLeaveCase(type: string): boolean {
  return [
    'maternity_leave',
    'paternity_leave',
    'certified_illness',
    'justified_absence',
    'study_leave'
  ].includes(type);
}

export function isMovementCase(type: string): boolean {
  return [
    'probation',
    'transfer_in',
    'transfer_out',
    'new_appointment',
    'secondment',
    'acting_appointment'
  ].includes(type);
}

export const specialCasesStore = ref<PerformanceSpecialCase[]>([
  {
    id: 1,
    uuid: 'psc-2018ec-0031',
    code: 'PSC-2018EC-0031',
    entity_id: 20,
    employee_id: 206,
    performance_period_id: 2,
    case_type_lookup_value_id: 'maternity_leave',
    case_state_lookup_value_id: 'applied',
    start_date: '2026-08-01',
    end_date: '2026-11-28',
    absence_days: 88,
    qualifying_service_months: 2,
    treatment_lookup_value_id: 'carry_forward_previous',
    previous_entity_id: null,
    previous_result_score: null,
    previous_result_reference: null,
    leave_request_id: 401,
    employee_movement_id: null,
    evidence_note: 'Approved HR Maternity Leave LR-2018EC-0401 and hospital certificate.',
    applied_rule_note: 'Directive 404 Art. 19: qualifying service 2.0 months is below the 3.0-month minimum; prior half-year score 84.00 carried forward.',
    registered_by_employee_id: 202,
    decided_by_employee_id: 201,
    decided_at: '2026-12-18',
    workflow_id: 702,
    evidence_attachments: [makeAttachment(911, 'PSC-2018EC-0031_Maternity_Certificate.pdf', 'Tigist Alemu', '2026-12-15')],
    user_id: 202,
    state: 'active'
  },
  {
    id: 2,
    uuid: 'psc-2018ec-0032',
    code: 'PSC-2018EC-0032',
    entity_id: 20,
    employee_id: 205,
    performance_period_id: 2,
    case_type_lookup_value_id: 'certified_illness',
    case_state_lookup_value_id: 'applied',
    start_date: '2026-09-10',
    end_date: '2026-10-12',
    absence_days: 22,
    qualifying_service_months: 5,
    treatment_lookup_value_id: 'prorate',
    previous_entity_id: null,
    previous_result_score: null,
    previous_result_reference: null,
    leave_request_id: 402,
    employee_movement_id: null,
    evidence_note: 'Medical board certificate filed with HR Leave Request LR-2018EC-0402.',
    applied_rule_note: 'Qualifying service 5.0 months meets the 3.0-month minimum; targets prorated across active working days.',
    registered_by_employee_id: 202,
    decided_by_employee_id: 201,
    decided_at: '2026-12-19',
    workflow_id: null,
    evidence_attachments: [makeAttachment(912, 'PSC-2018EC-0032_Medical_Board_Note.pdf', 'Tigist Alemu', '2026-12-17')],
    user_id: 202,
    state: 'active'
  },
  {
    id: 3,
    uuid: 'psc-2018ec-0033',
    code: 'PSC-2018EC-0033',
    entity_id: 20,
    employee_id: 211,
    performance_period_id: 2,
    case_type_lookup_value_id: 'probation',
    case_state_lookup_value_id: 'registered',
    start_date: '2026-07-08',
    end_date: '2026-11-08',
    absence_days: null,
    qualifying_service_months: 4,
    treatment_lookup_value_id: 'use_probation_result',
    previous_entity_id: null,
    previous_result_score: null,
    previous_result_reference: null,
    leave_request_id: null,
    employee_movement_id: 601,
    evidence_note: 'Initial civil-service appointment EMV-2018EC-0601 probation completion sheet.',
    applied_rule_note: 'Probation result bridges into H1 evaluation cycle upon confirmation.',
    registered_by_employee_id: 202,
    decided_by_employee_id: null,
    decided_at: null,
    workflow_id: 702,
    evidence_attachments: [],
    user_id: 202,
    state: 'active'
  },
  {
    id: 4,
    uuid: 'psc-2018ec-0034',
    code: 'PSC-2018EC-0034',
    entity_id: 20,
    employee_id: 212,
    performance_period_id: 2,
    case_type_lookup_value_id: 'transfer_in',
    case_state_lookup_value_id: 'evidence_pending',
    start_date: '2026-10-01',
    end_date: null,
    absence_days: null,
    qualifying_service_months: 3,
    treatment_lookup_value_id: 'import_previous_office',
    previous_entity_id: 21,
    previous_result_score: 82.5,
    previous_result_reference: 'CRB-APR-2018EC-0019',
    leave_request_id: null,
    employee_movement_id: 602,
    evidence_note: 'Awaiting stamped clearance score letter from Central Regulatory Branch.',
    applied_rule_note: 'Inter-office transfer mid-period blends certified previous office score.',
    registered_by_employee_id: 201,
    decided_by_employee_id: null,
    decided_at: null,
    workflow_id: null,
    evidence_attachments: [],
    user_id: 201,
    state: 'active'
  },
  {
    id: 5,
    uuid: 'psc-2018ec-0035',
    code: 'PSC-2018EC-0035',
    entity_id: 20,
    employee_id: 213,
    performance_period_id: 2,
    case_type_lookup_value_id: 'study_leave',
    case_state_lookup_value_id: 'applied',
    start_date: '2026-07-08',
    end_date: null,
    absence_days: 180,
    qualifying_service_months: 0,
    treatment_lookup_value_id: 'not_evaluated',
    previous_entity_id: null,
    previous_result_score: null,
    previous_result_reference: null,
    leave_request_id: 403,
    employee_movement_id: null,
    evidence_note: 'Full-year sponsored postgraduate fellowship LR-2018EC-0403.',
    applied_rule_note: '0.0 qualifying months worked in H1; excluded from period headcount.',
    registered_by_employee_id: 201,
    decided_by_employee_id: 201,
    decided_at: '2026-12-10',
    workflow_id: null,
    evidence_attachments: [],
    user_id: 201,
    state: 'active'
  }
]);

export const extensionRequestsStore = ref<EvaluationExtensionRequest[]>([
  {
    id: 1,
    uuid: 'exr-2018ec-0001',
    code: 'EXR-2018EC-0001',
    entity_id: 20,
    performance_period_id: 2,
    requested_by_employee_id: 202,
    organization_unit_id: 51,
    employee_id: null,
    reason: 'National e-licensing gateway cutover required 5-day verification freeze on H1 backlog totals.',
    requested_until: '2027-01-28',
    request_state_lookup_value_id: 'approved',
    granted_until: '2027-01-28',
    decided_by_employee_id: 201,
    decided_at: '2027-01-22',
    decision_note: 'Verified IT cutover window; approved 5-day extension without penalty.',
    disciplinary_case_id: null,
    user_id: 202,
    state: 'active'
  },
  {
    id: 2,
    uuid: 'exr-2018ec-0002',
    code: 'EXR-2018EC-0002',
    entity_id: 20,
    performance_period_id: 2,
    requested_by_employee_id: 207,
    organization_unit_id: 52,
    employee_id: null,
    reason: 'Regional field inspection reconciliations were submitted after January 23 cutoff.',
    requested_until: '2027-02-05',
    request_state_lookup_value_id: 'approved_with_penalty',
    granted_until: '2027-01-31',
    decided_by_employee_id: 201,
    decided_at: '2027-01-24',
    decision_note: 'Window reopened until Jan 31 so 14 staff appraisals are not blocked; late management referral logged.',
    disciplinary_case_id: 31,
    user_id: 207,
    state: 'active'
  },
  {
    id: 3,
    uuid: 'exr-2018ec-0003',
    code: 'EXR-2018EC-0003',
    entity_id: 20,
    performance_period_id: 2,
    requested_by_employee_id: 208,
    organization_unit_id: 52,
    employee_id: 209,
    reason: 'Requested separate individual delay after directorate window was already extended.',
    requested_until: '2027-01-25',
    request_state_lookup_value_id: 'rejected',
    granted_until: null,
    decided_by_employee_id: 201,
    decided_at: '2027-01-24',
    decision_note: 'Covered under unit extension EXR-2018EC-0002 closing Jan 31.',
    disciplinary_case_id: null,
    user_id: 208,
    state: 'active'
  },
  {
    id: 4,
    uuid: 'exr-fy27-0001',
    code: 'EXR-FY27-0001',
    entity_id: 3,
    performance_period_id: 4,
    requested_by_employee_id: 44,
    organization_unit_id: 2,
    employee_id: null,
    reason: 'External year-end inventory audit reconciliation scheduled through August 15.',
    requested_until: '2027-08-20',
    request_state_lookup_value_id: 'submitted',
    granted_until: null,
    decided_by_employee_id: null,
    decided_at: null,
    decision_note: null,
    disciplinary_case_id: null,
    user_id: 44,
    state: 'active'
  },
  {
    id: 5,
    uuid: 'exr-2017ec-0004',
    code: 'EXR-2017EC-0004',
    entity_id: 20,
    performance_period_id: 12,
    requested_by_employee_id: 202,
    organization_unit_id: 51,
    employee_id: null,
    reason: 'Prior-year archive catch-up window.',
    requested_until: '2026-07-30',
    request_state_lookup_value_id: 'expired',
    granted_until: '2026-07-28',
    decided_by_employee_id: 201,
    decided_at: '2026-07-21',
    decision_note: 'Window closed automatically after July 28.',
    disciplinary_case_id: null,
    user_id: 202,
    state: 'active'
  }
]);

let caseSeq = 40;
let requestSeq = 15;

export function nextCaseId() {
  caseSeq += 1;
  return caseSeq;
}

export function nextRequestId() {
  requestSeq += 1;
  return requestSeq;
}

/** Fiscal-year key of a period code: `PP-2018EC-H1` -> `2018EC` (codes run per year, not per half). */
function periodSequenceKey(periodId: number): string {
  const period = findPeriod(periodId);
  return period ? period.code.replace(/^PP-/, '').replace(/-[HQ]\d+$/i, '') : 'GEN';
}

/** Next free number for a prefix + year, read from the highest code in use (never from row count). */
function nextSequenceCode(prefix: string, periodId: number, codes: string[]): string {
  const head = `${prefix}-${periodSequenceKey(periodId)}-`;
  const highest = codes
    .filter(code => code.startsWith(head))
    .map(code => Number(code.slice(head.length)))
    .filter(sequence => Number.isFinite(sequence))
    .reduce((max, sequence) => Math.max(max, sequence), 0);
  return `${head}${String(highest + 1).padStart(4, '0')}`;
}

export function nextCaseCode(periodId: number): string {
  return nextSequenceCode('PSC', periodId, specialCasesStore.value.map(specialCase => specialCase.code));
}

export function nextRequestCode(periodId: number): string {
  return nextSequenceCode('EXR', periodId, extensionRequestsStore.value.map(request => request.code));
}

export function isDuplicateCase(employeeId: number, periodId: number, caseType: string, startDate: string, excludeId?: number | null): boolean {
  return specialCasesStore.value.some(specialCase => specialCase.id !== excludeId && specialCase.employee_id === employeeId && specialCase.performance_period_id === periodId && specialCase.case_type_lookup_value_id === caseType && specialCase.start_date === startDate && specialCase.case_state_lookup_value_id !== 'cancelled');
}

export function summariseAppliedCases(employeeId: number, periodId: number) {
  const cases = specialCasesStore.value.filter(specialCase => specialCase.employee_id === employeeId && specialCase.performance_period_id === periodId && specialCase.case_state_lookup_value_id === 'applied' && specialCase.state === 'active').sort((a, b) => a.start_date.localeCompare(b.start_date));
  const countedKeys = new Set<string>();
  let totalDays = 0;
  for (const specialCase of cases) {
    const caseKey = `${specialCase.case_type_lookup_value_id}:${specialCase.start_date}`;
    if (!countedKeys.has(caseKey) && specialCase.absence_days) {
      countedKeys.add(caseKey);
      totalDays += specialCase.absence_days;
    }
  }
  return {
    cases: cases,
    totalDeductedDays: Math.round(totalDays * 10) / 10,
    lastAppliedCase: cases.length > 0 ? cases[cases.length - 1] : null
  };
}

export function isEvaluationWindowClosed(periodId: number, today = new Date().toISOString().slice(0, 10)): boolean {
  const period = findPeriod(periodId);
  return !period || !period.evaluation_due_date ? false : today > period.evaluation_due_date;
}

/**
 * Approved (or approved-with-penalty) requests that reopen the window for one evaluatee today.
 * A request narrowed to one employee covers only that employee; a request for a unit covers only
 * evaluatees of that unit; a request with neither covers everyone in the period. An evaluatee
 * whose unit or employee is unknown is never covered by a narrowed request.
 */
export function getActiveExtensions(periodId: number, unitId?: number | null, employeeId?: number | null, today = new Date().toISOString().slice(0, 10)) {
  return extensionRequestsStore.value.filter(request => {
    if (request.state !== 'active' || request.performance_period_id !== periodId) return false;
    if (!isExtensionGranted(request)) return false;
    if (!request.granted_until || today > request.granted_until) return false;
    if (request.employee_id) return !!employeeId && request.employee_id === employeeId;
    if (request.organization_unit_id) return !!unitId && request.organization_unit_id === unitId;
    return true;
  });
}

/**
 * Why a late write is refused, or '' when it is allowed: after the period's evaluation due date an
 * appraisal or scorecard evaluation may be rated, submitted or signed only while an approved
 * extension that covers the evaluatee is still inside its granted date.
 * The date comes from the browser clock; a server must repeat this check with its own clock.
 */
export function getLateWriteBlocker(periodId: number | null | undefined, unitId?: number | null, employeeId?: number | null, today = new Date().toISOString().slice(0, 10)): string {
  if (!periodId || !isEvaluationWindowClosed(periodId, today)) return '';
  if (getActiveExtensions(periodId, unitId, employeeId, today).length > 0) return '';
  const dueDate = evaluationDueDateOf(periodId);
  return `The evaluation window closed on ${dueDate ? formatDisplayDate(dueDate) : 'its due date'} and no approved extension covers this record today. Rating, submitting and signing are blocked until an extension request is approved.`;
}

/**
 * Moves granted requests whose granted date has passed to Expired. Runs when the app loads and when
 * the exception and evaluation pages open. Browser-clock stopgap: in production a server job owns this.
 */
export function expireLapsedExtensions(today = new Date().toISOString().slice(0, 10)): EvaluationExtensionRequest[] {
  const lapsed = extensionRequestsStore.value.filter(request => request.state === 'active' && isExtensionGranted(request) && !!request.granted_until && today > request.granted_until);
  for (const request of lapsed) {
    request.request_state_lookup_value_id = 'expired';
    recordPmsActivityChange({
      entityKind: 'extension_request',
      recordId: request.id,
      action: `expired ${request.code}: the granted date ${formatDisplayDate(request.granted_until as string)} has passed`,
      category: 'status',
      actor: 'System'
    });
  }
  return lapsed;
}

/** Hint under a Service Months field: the framework minimum of the chosen period and where the typed value stands. */
export function serviceMonthsHint(periodId: number | string | null | undefined, months: number | string | null | undefined): string {
  const period = findPeriod(entityKey(periodId));
  if (!period) return 'Qualifying months served in the period.';
  const minimum = getFrameworkPolicy(period.performance_framework_id).min_service_months;
  const typed = String(months ?? '').trim();
  if (typed === '' || !Number.isFinite(Number(typed))) return `Minimum for a normal evaluation: ${formatOneDecimal(minimum)} months.`;
  return Number(typed) < minimum
    ? `Below the ${formatOneDecimal(minimum)}-month minimum for a normal evaluation.`
    : `Meets the ${formatOneDecimal(minimum)}-month minimum.`;
}

/** `22` for whole values and `22.5` for fractions (numeric(n,1) columns shown without a trailing `.0`). */
export function formatOneDecimal(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function extensionScopeLabel(request: EvaluationExtensionRequest): string {
  if (request.employee_id) {
    const employee = findEmployee(request.employee_id);
    return employee ? `${employee.name} (${employee.code})` : `Employee #${request.employee_id}`;
  }
  if (request.organization_unit_id) {
    const unit = findUnit(request.organization_unit_id);
    return unit ? `${unit.name} (${unit.code})` : `Unit #${request.organization_unit_id}`;
  }
  return `All Units (${entityName(request.entity_id)})`;
}

export function getLeaveRequestOptions(employeeId?: number | null): SelectOption[] {
  return leaveRequestRefs.filter(leaveRequest => !employeeId || leaveRequest.employee_id === employeeId).map(leaveRequest => ({ value: String(leaveRequest.id), label: `${leaveRequest.code} · ${leaveRequest.leave_type} (${leaveRequest.approved_days} days)` }));
}

export function getMovementOptions(employeeId?: number | null): SelectOption[] {
  return employeeMovementRefs.filter(employeeMovement => !employeeId || employeeMovement.employee_id === employeeId).map(employeeMovement => ({ value: String(employeeMovement.id), label: `${employeeMovement.code} · ${employeeMovement.movement_type}` }));
}

export function getDisciplinaryOptions(employeeId?: number | null): SelectOption[] {
  return disciplinaryCaseRefs.filter(disciplinaryCase => !employeeId || disciplinaryCase.employee_id === employeeId).map(disciplinaryCase => ({ value: String(disciplinaryCase.id), label: `${disciplinaryCase.code} · ${disciplinaryCase.summary}` }));
}

export function getWorkflowOptions(): SelectOption[] {
  return workflowRefs.map(workflow => ({ value: String(workflow.id), label: `${workflow.code} · ${workflow.name}` }));
}

// ── Pickers ──────────────────────────────────────────────────────────────────
// One rule for every picker on this page: the option belongs to the record's entity (periods may
// also come from a parent entity), is active, and an already-saved value always stays listed.

/** Entity tree for the entity pickers, read from the shared PMS entity list. */
export const exceptionEntityOptions = pmsEntitiesCatalog.map(entity => ({
  value: String(entity.id),
  label: entity.name,
  parentValue: entity.parent_id === null ? null : String(entity.parent_id),
  type: entity.type
}));

function entityKey(entityId: number | string | null | undefined): number | null {
  const parsed = entityId === null || entityId === undefined || entityId === '' ? NaN : Number(entityId);
  return Number.isFinite(parsed) ? parsed : null;
}

export function getExceptionPeriodOptions(entityId: number | string | null | undefined, keepId?: number | string | null): SelectOption[] {
  const entity = entityKey(entityId);
  const keep = entityKey(keepId);
  const lineage = entity === null ? [] : getEntityLineageIds(entity);
  return getPeriods()
    .filter(period => period.id === keep || (period.state === 'active' && (entity === null || lineage.includes(period.entity_id))))
    .map(period => ({ value: String(period.id), label: `${period.name} (${period.code})` }));
}

export function getExceptionEmployeeOptions(entityId: number | string | null | undefined, keepId?: number | string | null, unitId?: number | string | null): SelectOption[] {
  const entity = entityKey(entityId);
  const keep = entityKey(keepId);
  const unit = entityKey(unitId);
  return getEmployees()
    .filter(employee => employee.id === keep || ((entity === null || employee.entity_id === entity) && (unit === null || employee.organization_unit_id === unit)))
    .map(employee => ({ value: String(employee.id), label: `${employee.name} (${employee.code})` }));
}

export function getExceptionUnitOptions(entityId: number | string | null | undefined, keepId?: number | string | null): SelectOption[] {
  const entity = entityKey(entityId);
  const keep = entityKey(keepId);
  return getUnits()
    .filter(unit => unit.id === keep || entity === null || unit.entity_id === entity)
    .map(unit => ({ value: String(unit.id), label: `${unit.name} (${unit.code})` }));
}

export function isOptionListed(options: SelectOption[], value: string | number | null | undefined): boolean {
  return value !== null && value !== undefined && value !== '' && options.some(option => option.value === String(value));
}

// ── Status rules ─────────────────────────────────────────────────────────────

/** Moves a special case may make. An applied case is frozen: it can only be withdrawn. */
export const SPECIAL_CASE_TRANSITIONS: Record<SpecialCaseState, SpecialCaseState[]> = {
  registered: ['evidence_pending', 'applied', 'rejected'],
  evidence_pending: ['applied', 'rejected'],
  applied: ['cancelled'],
  rejected: [],
  cancelled: []
};

export function canMoveCase(from: SpecialCaseState, to: SpecialCaseState): boolean {
  return SPECIAL_CASE_TRANSITIONS[from].includes(to);
}

/** Decisions open on a submitted extension request. */
export const extensionDecisionOptions = requestStateOptions
  .filter(option => ['approved', 'approved_with_penalty', 'rejected'].includes(option.value))
  .map(option => ({
    value: option.value,
    label: option.value === 'approved' ? 'Approve' : option.value === 'approved_with_penalty' ? 'Approve with Penalty' : 'Reject'
  }));

export function isExtensionGranted(request: EvaluationExtensionRequest): boolean {
  return request.request_state_lookup_value_id === 'approved' || request.request_state_lookup_value_id === 'approved_with_penalty';
}

// ── Field rules ──────────────────────────────────────────────────────────────

/**
 * Checks a typed number against its column size. Returns an error message or ''.
 * `wholeDigits` + `decimals` mirror numeric(p, s): absence days (6,1), service months (4,1),
 * previous score (6,2).
 */
export function checkDecimalField(raw: string | number | null | undefined, label: string, wholeDigits: number, decimals: number, max?: number): string {
  const text = String(raw ?? '').trim();
  if (text === '') return '';
  const value = Number(text);
  if (!Number.isFinite(value)) return `${label} must be a number.`;
  if (value < 0) return `${label} cannot be negative.`;
  const limit = max ?? Math.pow(10, wholeDigits) - Math.pow(10, -decimals);
  if (value > limit) return `${label} cannot be more than ${limit}.`;
  const factor = Math.pow(10, decimals);
  if (Math.abs(Math.round(value * factor) - value * factor) > 1e-6) {
    return `${label} allows ${decimals} decimal place${decimals === 1 ? '' : 's'}.`;
  }
  return '';
}

export function parseDecimalField(raw: string | number | null | undefined, decimals: number): number | null {
  const text = String(raw ?? '').trim();
  if (text === '' || !Number.isFinite(Number(text))) return null;
  const factor = Math.pow(10, decimals);
  return Math.round(Number(text) * factor) / factor;
}

/** Condition dates against each other and against the period they belong to. */
export function checkCaseDates(periodId: number | string | null | undefined, startDate: string, endDate: string): { start_date?: string; end_date?: string } {
  const result: { start_date?: string; end_date?: string } = {};
  const period = findPeriod(entityKey(periodId));
  if (startDate && endDate && endDate < startDate) {
    result.end_date = 'End date cannot be before the start date.';
  }
  if (period && startDate && startDate > period.period_end) {
    result.start_date = `Start date must be on or before the period end (${formatDisplayDate(period.period_end)}).`;
  }
  if (period && endDate && !result.end_date && endDate < period.period_start) {
    result.end_date = `End date must be on or after the period start (${formatDisplayDate(period.period_start)}).`;
  }
  return result;
}

/** A reopened window only makes sense after the period's evaluation due date. Returns that date or null. */
export function evaluationDueDateOf(periodId: number | string | null | undefined): string | null {
  return findPeriod(entityKey(periodId))?.evaluation_due_date ?? null;
}

expireLapsedExtensions();
