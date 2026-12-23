import { ref } from 'vue';
import type { BadgeColor } from '../../../components/common/ui/BaseBadge.vue';
import type { LookupShareStatus } from './d1Shared';

// ═════════════════════════════════════════════════════════════════════════════
// GROUP 4 — GOVERNANCE & MIGRATION (7 tables: 14.8 [1] + 14.10 [6])
// Source: PMS/Designer 1 - hr_pms-v9.sql
// ═════════════════════════════════════════════════════════════════════════════

// ─── ##14.0.1 / ##4.1 Integrity Check Enums ───────────────────────────────────
export type IntegritySeverity = 'high' | 'medium' | 'low';
export type IntegrityCheckType =
  | 'score_inflation'
  | 'cross_level_inconsistency'
  | 'distribution_breach'
  | 'missing_evidence'
  | 'late_evaluation'
  | 'unsigned_agreement'
  | 'weight_total_breach'
  | 'data_quality';
export type IntegrityState = 'open' | 'under_review' | 'upheld' | 'dismissed' | 'corrected';
export type ComplianceCaseType =
  | 'non_implementation'
  | 'late_planning'
  | 'late_evaluation'
  | 'unsigned_agreement'
  | 'missing_review'
  | 'score_manipulation'
  | 'refusal_to_evaluate'
  | 'directive_breach';
export type ComplianceState =
  | 'reported'
  | 'under_review'
  | 'substantiated'
  | 'dismissed'
  | 'referred_to_discipline'
  | 'closed';
export type ComplianceSubjectRefType = 'Scorecard' | 'PerformanceAgreement' | 'Appraisal' | 'ScorecardEvaluation';
export type IntegrationTarget =
  | 'hrms'
  | 'payroll'
  | 'promotion'
  | 'demotion'
  | 'notification'
  | 'sso'
  | 'document_archive'
  | 'ministry_portal'
  | 'other';
export type IntegrationDirection = 'outbound' | 'inbound';
export type IntegrationMsgState = 'queued' | 'sending' | 'sent' | 'acknowledged' | 'failed' | 'retrying' | 'cancelled' | 'manual_export';
export type IntegrationSourceRefType = 'PerformanceConsequence' | 'IncentiveAward' | 'Appraisal' | 'Employee';
export type ImportBatchState = 'draft' | 'mapped' | 'validated' | 'previewed' | 'pending_approval' | 'committed' | 'rejected' | 'failed' | 'rolled_back';
export type ImportRowState = 'pending' | 'valid' | 'invalid' | 'corrected' | 'imported' | 'skipped';
export type LegacyRecordType =
  | 'plan'
  | 'scorecard'
  | 'agreement'
  | 'action_plan'
  | 'achievement'
  | 'half_year_result'
  | 'annual_result'
  | 'behaviour_result'
  | 'employee_master'
  | 'org_structure'
  | 'team';
export type LegacyCreatedRefType = 'Appraisal' | 'ScorecardEvaluation' | 'AnnualAppraisalSummary' | 'Scorecard' | 'Employee';

// ─── ##4.1 PerformanceIntegrityCheck [DIST] ──────────────────────────────────
export interface IntegrityCheckRecord {
  id: number;
  code: string;
  entity_id: number;
  performance_period_id: number;
  check_type: IntegrityCheckType;
  check_state: IntegrityState;
  severity: IntegritySeverity;
  organization_unit_id: number | null;
  employee_id: number | null;
  scorecard_code: string;
  finding: string;
  evidence: string;
  detected_at: string;
  detected_by_employee_id: number | null;
  is_automatic: boolean;
  raised_by_committee_id: number | null;
  returned_evaluation_at: string | null;
  resolution: string;
  resolved_by_employee_id: number | null;
  resolved_at: string | null;
  state: 'active' | 'inactive';
}

// ─── ##4.2 DirectiveComplianceCase [DIST] ────────────────────────────────────
export interface ComplianceCaseRecord {
  id: number;
  code: string;
  entity_id: number;
  performance_period_id: number | null;
  performance_directive_id: number | null;
  case_type: ComplianceCaseType;
  case_state: ComplianceState;
  organization_unit_id: number | null;
  employee_id: number | null;
  subject_ref_type: ComplianceSubjectRefType | null;
  subject_ref_id: number | null;
  performance_integrity_check_id: number | null;
  description: string;
  reported_by_employee_id: number | null;
  reported_at: string;
  reviewed_by_committee_id: number | null;
  finding: string;
  corrective_action: string;
  corrective_due_date: string | null;
  corrective_completed_at: string | null;
  disciplinary_case_id: number | null;
  decided_by_employee_id: number | null;
  decided_at: string | null;
  state: 'active' | 'inactive';
}

// ─── ##4.3 PerformanceIntegrationEndpoint & Message [DIST] ───────────────────
export interface IntegrationEndpointRecord {
  id: number;
  code: string;
  name: string;
  entity_id: number;
  target: IntegrationTarget;
  direction: IntegrationDirection;
  endpoint_url: string;
  auth_reference: string;
  mapping_version: number;
  is_active: boolean;
  allow_manual_export: boolean;
  retry_limit: number | null;
  retry_backoff_seconds: number | null;
  last_success_at: string | null;
  last_failure_at: string | null;
  last_tested_at: string | null;
  state: 'active' | 'inactive';
}

export interface IntegrationMessageRecord {
  id: number;
  performance_integration_endpoint_id: number;
  entity_id: number;
  message_state: IntegrationMsgState;
  idempotency_key: string;
  source_ref_type: IntegrationSourceRefType | null;
  source_ref_id: number | null;
  employee_id: number | null;
  mapping_version: number | null;
  attempt_count: number;
  last_attempt_at: string | null;
  next_attempt_at: string | null;
  response_code: string;
  error_message: string;
  acknowledged_at: string | null;
  exported_at: string | null;
  exported_by_employee_id: number | null;
  state: 'active' | 'inactive';
}

// ─── ##4.4 Legacy Import [REF / DIST / LINE] ─────────────────────────────────
export interface LegacyImportMappingRecord {
  id: number;
  code: string;
  name: string;
  record_type: LegacyRecordType;
  performance_form_template_id: number | null;
  header_row: number | null;
  first_data_row: number | null;
  sheet_name: string;
  column_map: string;
  value_map: string;
  validation_rules: string;
  entity_id: number | null;
  is_system: boolean;
  status: LookupShareStatus;
  state: 'active' | 'inactive';
}

export interface LegacyImportBatchRecord {
  id: number;
  code: string;
  name: string;
  entity_id: number;
  legacy_import_mapping_id: number;
  record_type: LegacyRecordType;
  performance_period_id: number | null;
  source_period_label: string;
  batch_state: ImportBatchState;
  source_file_name: string;
  source_row_count: number | null;
  valid_row_count: number | null;
  invalid_row_count: number | null;
  imported_row_count: number | null;
  source_total: number | null;
  imported_total: number | null;
  is_reconciled: boolean;
  is_read_only: boolean;
  counts_for_escalation: boolean;
  validation_report: string;
  reconciliation_report: string;
  uploaded_by_employee_id: number | null;
  uploaded_at: string | null;
  validated_at: string | null;
  approved_by_employee_id: number | null;
  approved_at: string | null;
  committed_at: string | null;
  rolled_back_at: string | null;
  state: 'active' | 'inactive';
}

export interface LegacyImportRowRecord {
  id: number;
  entity_id: number;
  legacy_import_batch_id: number;
  source_row_number: number;
  source_data: Record<string, string>;
  mapped_data: Record<string, string> | null;
  row_state: ImportRowState;
  validation_errors: string;
  employee_id: number | null;
  organization_unit_id: number | null;
  performance_team_id: number | null;
  created_ref_type: LegacyCreatedRefType | null;
  created_ref_id: number | null;
  corrected_by_employee_id: number | null;
  corrected_at: string | null;
  correction_note: string;
  state: 'active' | 'inactive';
}

// ─── Option Catalogs ─────────────────────────────────────────────────────────
export const integritySeverityOptions = [
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' }
];

export const integrityCheckTypeOptions: Array<{ value: IntegrityCheckType; label: string }> = [
  { value: 'score_inflation', label: 'Score Inflation' },
  { value: 'cross_level_inconsistency', label: 'Cross-Level Inconsistency' },
  { value: 'distribution_breach', label: 'Distribution Breach' },
  { value: 'missing_evidence', label: 'Missing Evidence' },
  { value: 'late_evaluation', label: 'Late Evaluation' },
  { value: 'unsigned_agreement', label: 'Unsigned Agreement' },
  { value: 'weight_total_breach', label: 'Weight Total Breach' },
  { value: 'data_quality', label: 'Data Quality' }
];

export const integrityStateOptions: Array<{ value: IntegrityState; label: string }> = [
  { value: 'open', label: 'Open' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'upheld', label: 'Upheld' },
  { value: 'dismissed', label: 'Dismissed' },
  { value: 'corrected', label: 'Corrected' }
];

export const INTEGRITY_STATE_TRANSITIONS: Record<IntegrityState, IntegrityState[]> = {
  open: ['under_review', 'upheld', 'dismissed', 'corrected'],
  under_review: ['upheld', 'dismissed', 'corrected'],
  upheld: ['corrected', 'dismissed'],
  dismissed: [],
  corrected: []
};

export const complianceCaseTypeOptions: Array<{ value: ComplianceCaseType; label: string }> = [
  { value: 'non_implementation', label: 'Non-Implementation' },
  { value: 'late_planning', label: 'Late Planning' },
  { value: 'late_evaluation', label: 'Late Evaluation' },
  { value: 'unsigned_agreement', label: 'Unsigned Agreement' },
  { value: 'missing_review', label: 'Missing Review' },
  { value: 'score_manipulation', label: 'Score Manipulation' },
  { value: 'refusal_to_evaluate', label: 'Refusal to Evaluate' },
  { value: 'directive_breach', label: 'Directive Breach' }
];

export const complianceStateOptions: Array<{ value: ComplianceState; label: string }> = [
  { value: 'reported', label: 'Reported' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'substantiated', label: 'Substantiated' },
  { value: 'dismissed', label: 'Dismissed' },
  { value: 'referred_to_discipline', label: 'Referred to Discipline' },
  { value: 'closed', label: 'Closed' }
];

export const complianceSubjectRefTypeOptions: Array<{ value: ComplianceSubjectRefType; label: string }> = [
  { value: 'Scorecard', label: 'Scorecard' },
  { value: 'PerformanceAgreement', label: 'Performance Agreement' },
  { value: 'Appraisal', label: 'Appraisal' },
  { value: 'ScorecardEvaluation', label: 'Scorecard Evaluation' }
];

export const COMPLIANCE_STATE_TRANSITIONS: Record<ComplianceState, ComplianceState[]> = {
  reported: ['under_review', 'dismissed'],
  under_review: ['substantiated', 'dismissed'],
  substantiated: ['referred_to_discipline', 'closed'],
  referred_to_discipline: ['closed'],
  dismissed: [],
  closed: []
};

export const integrationTargetOptions: Array<{ value: IntegrationTarget; label: string }> = [
  { value: 'hrms', label: 'HRMS' },
  { value: 'payroll', label: 'Payroll' },
  { value: 'promotion', label: 'Promotion' },
  { value: 'demotion', label: 'Demotion' },
  { value: 'notification', label: 'Notification' },
  { value: 'sso', label: 'SSO' },
  { value: 'document_archive', label: 'Document Archive' },
  { value: 'ministry_portal', label: 'Ministry Portal' },
  { value: 'other', label: 'Other' }
];

export const integrationDirectionOptions: Array<{ value: IntegrationDirection; label: string }> = [
  { value: 'outbound', label: 'Outbound' },
  { value: 'inbound', label: 'Inbound' }
];

export const integrationMsgStateOptions: Array<{ value: IntegrationMsgState; label: string }> = [
  { value: 'queued', label: 'Queued' },
  { value: 'sending', label: 'Sending' },
  { value: 'sent', label: 'Sent' },
  { value: 'acknowledged', label: 'Acknowledged' },
  { value: 'failed', label: 'Failed' },
  { value: 'retrying', label: 'Retrying' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'manual_export', label: 'Manual Export' }
];

export const integrationSourceRefOptions: Array<{ value: IntegrationSourceRefType; label: string }> = [
  { value: 'PerformanceConsequence', label: 'Performance Consequence' },
  { value: 'IncentiveAward', label: 'Incentive Award' },
  { value: 'Appraisal', label: 'Appraisal' },
  { value: 'Employee', label: 'Employee' }
];

export const legacyRecordTypeOptions: Array<{ value: LegacyRecordType; label: string }> = [
  { value: 'plan', label: 'Strategic Plan' },
  { value: 'scorecard', label: 'Scorecard' },
  { value: 'agreement', label: 'Agreement' },
  { value: 'action_plan', label: 'Action Plan' },
  { value: 'achievement', label: 'Achievement' },
  { value: 'half_year_result', label: 'Half-Year Result' },
  { value: 'annual_result', label: 'Annual Result' },
  { value: 'behaviour_result', label: 'Behaviour Result' },
  { value: 'employee_master', label: 'Employee Master' },
  { value: 'org_structure', label: 'Org Structure' },
  { value: 'team', label: 'Team' }
];

export const importBatchStateOptions: Array<{ value: ImportBatchState; label: string }> = [
  { value: 'draft', label: 'Draft' },
  { value: 'mapped', label: 'Mapped' },
  { value: 'validated', label: 'Validated' },
  { value: 'previewed', label: 'Previewed' },
  { value: 'pending_approval', label: 'Pending Approval' },
  { value: 'committed', label: 'Committed' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'failed', label: 'Failed' },
  { value: 'rolled_back', label: 'Rolled Back' }
];

export const importRowStateOptions: Array<{ value: ImportRowState; label: string }> = [
  { value: 'pending', label: 'Pending' },
  { value: 'valid', label: 'Valid' },
  { value: 'invalid', label: 'Invalid' },
  { value: 'corrected', label: 'Corrected' },
  { value: 'imported', label: 'Imported' },
  { value: 'skipped', label: 'Skipped' }
];

// ─── Seeded Stores (Exact ##4.1 SQL examples) ───────────────────────────────
export const integrityChecksStore = ref<IntegrityCheckRecord[]>([
  { id: 1, code: 'PIC-2018EC-0001', entity_id: 20, performance_period_id: 2, check_type: 'cross_level_inconsistency', check_state: 'under_review', severity: 'high', organization_unit_id: 52, employee_id: null, scorecard_code: 'SCR-52-H1', finding: 'Unit 94.1 vs staff avg 68.3', evidence: 'Inspection unit aggregate vs 14 subordinate appraisal averages.', detected_at: '2026-12-18', detected_by_employee_id: null, is_automatic: true, raised_by_committee_id: 21, returned_evaluation_at: null, resolution: '', resolved_by_employee_id: null, resolved_at: null, state: 'active' },
  { id: 2, code: 'PIC-2018EC-0002', entity_id: 20, performance_period_id: 2, check_type: 'score_inflation', check_state: 'upheld', severity: 'high', organization_unit_id: 52, employee_id: null, scorecard_code: 'CAL-52-H1', finding: '9 of 14 very high; guide 1', evidence: 'Rating distribution breach against advisory bell-curve ceiling.', detected_at: '2026-12-16', detected_by_employee_id: null, is_automatic: true, raised_by_committee_id: 21, returned_evaluation_at: '2026-12-17', resolution: 'Returned to unit evaluation committee for recalibration.', resolved_by_employee_id: null, resolved_at: null, state: 'active' },
  { id: 3, code: 'PIC-2018EC-0003', entity_id: 20, performance_period_id: 2, check_type: 'missing_evidence', check_state: 'corrected', severity: 'medium', organization_unit_id: 51, employee_id: 204, scorecard_code: 'ACT-2026-044', finding: '4 measures >100 %, no evidence', evidence: 'Actuals entered above target ceiling without DocumentAttachment.', detected_at: '2026-12-10', detected_by_employee_id: 201, is_automatic: false, raised_by_committee_id: null, returned_evaluation_at: null, resolution: 'Verified supporting export logs attached and accepted.', resolved_by_employee_id: 201, resolved_at: '2026-12-12', state: 'active' },
  { id: 4, code: 'PIC-2018EC-0004', entity_id: 20, performance_period_id: 1, check_type: 'weight_total_breach', check_state: 'corrected', severity: 'low', organization_unit_id: 53, employee_id: null, scorecard_code: 'SCR-53-FY', finding: 'Perspectives total 97.50', evidence: 'Draft scorecard submitted 2.50 points short of 100.00.', detected_at: '2026-12-08', detected_by_employee_id: null, is_automatic: true, raised_by_committee_id: null, returned_evaluation_at: null, resolution: 'Weights rebalanced to 100.00% on revision 2.', resolved_by_employee_id: 202, resolved_at: '2026-12-09', state: 'active' },
  { id: 5, code: 'PIC-2018EC-0005', entity_id: 20, performance_period_id: 2, check_type: 'unsigned_agreement', check_state: 'open', severity: 'medium', organization_unit_id: 51, employee_id: 203, scorecard_code: 'AGR-2026-203', finding: 'No signed agreement', evidence: 'Past agreement_due_days deadline with bilateral signature pending.', detected_at: '2026-12-20', detected_by_employee_id: null, is_automatic: true, raised_by_committee_id: null, returned_evaluation_at: null, resolution: '', resolved_by_employee_id: null, resolved_at: null, state: 'active' }
]);

// ─── Seeded ##4.2 Compliance Cases (Exact SQL examples) ──────────────────────
export const complianceCasesStore = ref<ComplianceCaseRecord[]>([
  { id: 1, code: 'DCC-2018EC-0001', entity_id: 20, performance_period_id: 2, performance_directive_id: 1, case_type: 'late_planning', case_state: 'substantiated', organization_unit_id: 52, employee_id: 207, subject_ref_type: 'Scorecard', subject_ref_id: 52, performance_integrity_check_id: null, description: 'Unit scorecard submitted 14 days past Directive 404 deadline.', reported_by_employee_id: 201, reported_at: '2026-12-02', reviewed_by_committee_id: 21, finding: 'Confirmed avoidable delay prior to council review.', corrective_action: 'Submit final cascaded scorecard and written catch-up schedule.', corrective_due_date: '2026-12-20', corrective_completed_at: null, disciplinary_case_id: null, decided_by_employee_id: 201, decided_at: '2026-12-08', state: 'active' },
  { id: 2, code: 'DCC-2018EC-0002', entity_id: 20, performance_period_id: 2, performance_directive_id: 1, case_type: 'unsigned_agreement', case_state: 'closed', organization_unit_id: 51, employee_id: 202, subject_ref_type: 'PerformanceAgreement', subject_ref_id: 12, performance_integrity_check_id: 5, description: 'Two bilateral expert agreements left unsigned past cutoff.', reported_by_employee_id: 201, reported_at: '2026-11-18', reviewed_by_committee_id: 21, finding: 'Staff on approved travel caused signature lag.', corrective_action: 'Complete bilateral signatures and archive PDFs.', corrective_due_date: '2026-11-30', corrective_completed_at: '2026-11-28', disciplinary_case_id: null, decided_by_employee_id: 201, decided_at: '2026-11-29', state: 'active' },
  { id: 3, code: 'DCC-2018EC-0003', entity_id: 20, performance_period_id: 2, performance_directive_id: 1, case_type: 'score_manipulation', case_state: 'referred_to_discipline', organization_unit_id: 52, employee_id: 207, subject_ref_type: 'Appraisal', subject_ref_id: 88, performance_integrity_check_id: 2, description: 'Manual upward score adjustment without evidence attachment.', reported_by_employee_id: 201, reported_at: '2026-12-16', reviewed_by_committee_id: 21, finding: 'Breach of objectivity clause in Directive 404.', corrective_action: 'Restore calibrated score and cooperate with HR panel.', corrective_due_date: '2026-12-28', corrective_completed_at: null, disciplinary_case_id: 31, decided_by_employee_id: 201, decided_at: '2026-12-18', state: 'active' },
  { id: 4, code: 'DCC-2018EC-0004', entity_id: 20, performance_period_id: 1, performance_directive_id: 1, case_type: 'missing_review', case_state: 'under_review', organization_unit_id: 53, employee_id: 203, subject_ref_type: 'ScorecardEvaluation', subject_ref_id: 19, performance_integrity_check_id: null, description: 'Quarterly monitoring sitting skipped without rescheduled date.', reported_by_employee_id: 201, reported_at: '2026-12-19', reviewed_by_committee_id: 21, finding: '', corrective_action: 'Convene makeup sitting and upload signed minutes.', corrective_due_date: '2026-12-30', corrective_completed_at: null, disciplinary_case_id: null, decided_by_employee_id: null, decided_at: null, state: 'active' },
  { id: 5, code: 'DCC-2017EC-0009', entity_id: 20, performance_period_id: 1, performance_directive_id: 1, case_type: 'non_implementation', case_state: 'closed', organization_unit_id: 53, employee_id: 201, subject_ref_type: 'Scorecard', subject_ref_id: 4, performance_integrity_check_id: null, description: 'Prior-year balanced scorecard cascade remained incomplete.', reported_by_employee_id: 201, reported_at: '2025-12-10', reviewed_by_committee_id: 21, finding: 'Substantiated governance omission.', corrective_action: 'Full rollout completed under FY2018EC directive plan.', corrective_due_date: '2026-01-31', corrective_completed_at: '2026-01-29', disciplinary_case_id: 27, decided_by_employee_id: 201, decided_at: '2026-01-30', state: 'active' }
]);

// ─── Seeded ##4.3 Integrations (Exact SQL examples) ──────────────────────────
export const integrationEndpointsStore = ref<IntegrationEndpointRecord[]>([
  { id: 1, code: 'HRMS_MAIN', name: 'Federal HRMS Sync', entity_id: 20, target: 'hrms', direction: 'inbound', endpoint_url: 'https://internal.haleta.local/hrms/v1', auth_reference: 'vault://pms/ftb/hrms-main', mapping_version: 3, is_active: true, allow_manual_export: false, retry_limit: 5, retry_backoff_seconds: 60, last_success_at: '2026-12-22', last_failure_at: null, last_tested_at: '2026-12-20', state: 'active' },
  { id: 2, code: 'PAYROLL_FED', name: 'Federal Payroll Interface', entity_id: 20, target: 'payroll', direction: 'outbound', endpoint_url: 'https://internal.haleta.local/payroll/v1', auth_reference: 'vault://pms/ftb/payroll-fed', mapping_version: 2, is_active: true, allow_manual_export: true, retry_limit: 5, retry_backoff_seconds: 120, last_success_at: '2026-12-21', last_failure_at: '2026-12-22', last_tested_at: '2026-12-19', state: 'active' },
  { id: 3, code: 'PROMOTION', name: 'Promotion Board Export', entity_id: 20, target: 'promotion', direction: 'outbound', endpoint_url: '', auth_reference: '', mapping_version: 1, is_active: true, allow_manual_export: true, retry_limit: 3, retry_backoff_seconds: 300, last_success_at: null, last_failure_at: null, last_tested_at: '2026-12-15', state: 'active' },
  { id: 4, code: 'HRMS_GROUP', name: 'Haleta Group HRMS', entity_id: 3, target: 'hrms', direction: 'inbound', endpoint_url: 'https://internal.haleta.local/group-hr/v1', auth_reference: 'vault://pms/hlg/hrms-group', mapping_version: 1, is_active: true, allow_manual_export: false, retry_limit: 5, retry_backoff_seconds: 60, last_success_at: '2026-12-22', last_failure_at: null, last_tested_at: '2026-12-18', state: 'active' },
  { id: 5, code: 'MOPS_PORTAL', name: 'Ministry Portal Reporting', entity_id: 20, target: 'ministry_portal', direction: 'outbound', endpoint_url: 'https://portal.civilservice.gov.et/api', auth_reference: 'vault://pms/ftb/mops-portal', mapping_version: 1, is_active: false, allow_manual_export: true, retry_limit: null, retry_backoff_seconds: null, last_success_at: null, last_failure_at: null, last_tested_at: null, state: 'active' }
]);

export const integrationMessagesStore = ref<IntegrationMessageRecord[]>([
  { id: 1, performance_integration_endpoint_id: 2, entity_id: 20, message_state: 'acknowledged', idempotency_key: 'consequence:17:recognition', source_ref_type: 'PerformanceConsequence', source_ref_id: 17, employee_id: 204, mapping_version: 2, attempt_count: 1, last_attempt_at: '2027-02-02', next_attempt_at: null, response_code: '200 OK', error_message: '', acknowledged_at: '2027-02-02', exported_at: null, exported_by_employee_id: null, state: 'active' },
  { id: 2, performance_integration_endpoint_id: 2, entity_id: 20, message_state: 'failed', idempotency_key: 'consequence:21:recognition', source_ref_type: 'PerformanceConsequence', source_ref_id: 21, employee_id: 203, mapping_version: 2, attempt_count: 5, last_attempt_at: '2026-12-22', next_attempt_at: null, response_code: '504 TIMEOUT', error_message: 'Upstream payroll API timed out after 30 seconds.', acknowledged_at: null, exported_at: null, exported_by_employee_id: null, state: 'active' },
  { id: 3, performance_integration_endpoint_id: 3, entity_id: 20, message_state: 'manual_export', idempotency_key: 'consequence:19:demotion', source_ref_type: 'PerformanceConsequence', source_ref_id: 19, employee_id: 207, mapping_version: 1, attempt_count: 0, last_attempt_at: null, next_attempt_at: null, response_code: '', error_message: '', acknowledged_at: null, exported_at: '2026-12-20', exported_by_employee_id: 201, state: 'active' },
  { id: 4, performance_integration_endpoint_id: 1, entity_id: 20, message_state: 'acknowledged', idempotency_key: 'hrms:employee:204:2027-01-15', source_ref_type: 'Employee', source_ref_id: 204, employee_id: 204, mapping_version: 3, attempt_count: 1, last_attempt_at: '2027-01-15', next_attempt_at: null, response_code: '200 OK', error_message: '', acknowledged_at: '2027-01-15', exported_at: null, exported_by_employee_id: null, state: 'active' },
  { id: 5, performance_integration_endpoint_id: 2, entity_id: 3, message_state: 'queued', idempotency_key: 'award:1:settlement', source_ref_type: 'IncentiveAward', source_ref_id: 1, employee_id: 44, mapping_version: 2, attempt_count: 0, last_attempt_at: null, next_attempt_at: '2026-12-23', response_code: '', error_message: '', acknowledged_at: null, exported_at: null, exported_by_employee_id: null, state: 'active' }
]);

// ─── Seeded ##4.4 Legacy Import (Exact SQL examples) ─────────────────────────
export const importMappingsStore = ref<LegacyImportMappingRecord[]>([
  { id: 1, code: 'XLS_F10_2014EC', name: 'Form 10 executor scorecard, 2014 EC', record_type: 'scorecard', performance_form_template_id: 3, header_row: 4, first_data_row: 6, sheet_name: 'Plan', column_map: '{"A":"employee_code","B":"objective","C":"measure","D":"weight","E":"target"}', value_map: '{"ከፍተኛ":"HIGH","መካከለኛ":"MEDIUM","ዝቅተኛ":"LOW"}', validation_rules: 'Weight total per employee must equal 100%', entity_id: null, is_system: true, status: 'ACCEPT_FOR_ALL', state: 'active' },
  { id: 2, code: 'XLS_RESULT_6M', name: 'Six-month result sheet', record_type: 'half_year_result', performance_form_template_id: null, header_row: 3, first_data_row: 5, sheet_name: 'Result', column_map: '{"A":"employee_code","B":"score","C":"rating_band","D":"period_label"}', value_map: '{"ጥሩ":"MEDIUM","በጣም ከፍተኛ":"VERY_HIGH"}', validation_rules: 'Score must be between 0 and 120; employee must exist', entity_id: null, is_system: true, status: 'ACCEPT_FOR_ALL', state: 'active' },
  { id: 3, code: 'XLS_BEHAVIOUR', name: 'Behavioural evaluation sheet', record_type: 'behaviour_result', performance_form_template_id: 4, header_row: 3, first_data_row: 5, sheet_name: 'Behaviour', column_map: '{"A":"employee_code","B":"criterion","C":"score","D":"evaluator"}', value_map: '{"ከፍተኛ":"HIGH","መካከለኛ":"MEDIUM"}', validation_rules: 'Behavioural weight total must equal 100%', entity_id: null, is_system: true, status: 'ACCEPT_FOR_ALL', state: 'active' },
  { id: 4, code: 'XLS_STAFF', name: 'Employee master list', record_type: 'employee_master', performance_form_template_id: null, header_row: 1, first_data_row: 2, sheet_name: 'Staff', column_map: '{"A":"employee_code","B":"full_name","C":"unit_code","D":"position"}', value_map: '{}', validation_rules: 'Unique employee code required; unit code must exist', entity_id: 20, is_system: false, status: 'ACCEPT_FOR_THIS', state: 'active' },
  { id: 5, code: 'XLS_TEAM_6M', name: 'Team six-month scorecard', record_type: 'scorecard', performance_form_template_id: null, header_row: 2, first_data_row: 4, sheet_name: 'Team', column_map: '{"A":"team_code","B":"unit_code","C":"measure","D":"weight","E":"target"}', value_map: '{}', validation_rules: 'Team must map to an active PerformanceTeam; weights total 100%', entity_id: 20, is_system: false, status: 'PENDING', state: 'active' }
]);

export const importBatchesStore = ref<LegacyImportBatchRecord[]>([
  { id: 1, code: 'IMP-2026-0001', name: 'FTB Staff Master Migration', entity_id: 20, legacy_import_mapping_id: 4, record_type: 'employee_master', performance_period_id: null, source_period_label: '2016 EC Staff Roll', batch_state: 'committed', source_file_name: 'FTB_Staff_2016EC.xlsx', source_row_count: 214, valid_row_count: 214, invalid_row_count: 0, imported_row_count: 214, source_total: 214, imported_total: 214, is_reconciled: true, is_read_only: true, counts_for_escalation: false, validation_report: 'All 214 employee rows passed uniqueness and unit checks.', reconciliation_report: 'Source headcount (214) matches imported records (214).', uploaded_by_employee_id: 203, uploaded_at: '2026-11-26', validated_at: '2026-11-27', approved_by_employee_id: 201, approved_at: '2026-11-28', committed_at: '2026-11-29', rolled_back_at: null, state: 'active' },
  { id: 2, code: 'IMP-2026-0002', name: 'Form 10 Scorecard Archive (2016 EC H1)', entity_id: 20, legacy_import_mapping_id: 1, record_type: 'scorecard', performance_period_id: 1, source_period_label: '2016 EC H1', batch_state: 'committed', source_file_name: 'FTB_Form10_2016EC_H1.xlsx', source_row_count: 198, valid_row_count: 191, invalid_row_count: 7, imported_row_count: 191, source_total: 15280, imported_total: 15280, is_reconciled: true, is_read_only: true, counts_for_escalation: false, validation_report: '7 duplicate or retired rows skipped during preview review.', reconciliation_report: 'Committed scorecard total (15,280.00) matches approved control total.', uploaded_by_employee_id: 203, uploaded_at: '2026-12-01', validated_at: '2026-12-02', approved_by_employee_id: 201, approved_at: '2026-12-04', committed_at: '2026-12-05', rolled_back_at: null, state: 'active' },
  { id: 3, code: 'IMP-2026-0003', name: 'Six-Month Result History (2016 EC H1)', entity_id: 20, legacy_import_mapping_id: 2, record_type: 'half_year_result', performance_period_id: 2, source_period_label: '2016 EC H1', batch_state: 'previewed', source_file_name: 'FTB_Results_6M_2016EC.xlsx', source_row_count: 198, valid_row_count: 186, invalid_row_count: 12, imported_row_count: null, source_total: 14460, imported_total: null, is_reconciled: false, is_read_only: true, counts_for_escalation: true, validation_report: '12 rows require correction: unknown employee IDs or unmapped rating labels.', reconciliation_report: 'Pending row corrections and approval before reconciliation.', uploaded_by_employee_id: 203, uploaded_at: '2026-12-16', validated_at: '2026-12-18', approved_by_employee_id: null, approved_at: null, committed_at: null, rolled_back_at: null, state: 'active' },
  { id: 4, code: 'IMP-2026-0004', name: 'Six-Month Result History (2017 EC H2)', entity_id: 20, legacy_import_mapping_id: 2, record_type: 'half_year_result', performance_period_id: 3, source_period_label: '2017 EC H2', batch_state: 'rejected', source_file_name: 'FTB_Results_6M_2017EC_H2.xlsx', source_row_count: 203, valid_row_count: 140, invalid_row_count: 63, imported_row_count: null, source_total: 16020, imported_total: null, is_reconciled: false, is_read_only: true, counts_for_escalation: false, validation_report: '63 invalid rows exceeded bureau rejection threshold (>15%).', reconciliation_report: 'Rejected prior to commit; source workbook must be cleaned.', uploaded_by_employee_id: 203, uploaded_at: '2026-12-12', validated_at: '2026-12-13', approved_by_employee_id: null, approved_at: null, committed_at: null, rolled_back_at: null, state: 'active' },
  { id: 5, code: 'IMP-2026-0005', name: 'FY2025 Team Scorecards Draft', entity_id: 20, legacy_import_mapping_id: 5, record_type: 'scorecard', performance_period_id: 1, source_period_label: 'FY2025', batch_state: 'draft', source_file_name: 'FTB_Team_FY2025.xlsx', source_row_count: null, valid_row_count: null, invalid_row_count: null, imported_row_count: null, source_total: null, imported_total: null, is_reconciled: false, is_read_only: true, counts_for_escalation: false, validation_report: '', reconciliation_report: '', uploaded_by_employee_id: 203, uploaded_at: '2026-12-21', validated_at: null, approved_by_employee_id: null, approved_at: null, committed_at: null, rolled_back_at: null, state: 'active' }
]);

export const importRowsStore = ref<LegacyImportRowRecord[]>([
  { id: 1, entity_id: 20, legacy_import_batch_id: 3, source_row_number: 7, source_data: { A: 'FTB-0204', B: '88.5', C: 'ከፍተኛ', D: '2016 EC H1' }, mapped_data: { employee_code: 'FTB-0204', score: '88.5', rating_band: 'HIGH', period_label: '2016 EC H1' }, row_state: 'valid', validation_errors: '', employee_id: 204, organization_unit_id: 51, performance_team_id: 1, created_ref_type: null, created_ref_id: null, corrected_by_employee_id: null, corrected_at: null, correction_note: '', state: 'active' },
  { id: 2, entity_id: 20, legacy_import_batch_id: 3, source_row_number: 8, source_data: { A: '0455', B: '79.0', C: 'መካከለኛ', D: '2016 EC H1' }, mapped_data: { employee_code: '0455', score: '79.0', rating_band: 'MEDIUM', period_label: '2016 EC H1' }, row_state: 'invalid', validation_errors: 'Employee id 0455 not found', employee_id: null, organization_unit_id: 51, performance_team_id: null, created_ref_type: null, created_ref_id: null, corrected_by_employee_id: null, corrected_at: null, correction_note: '', state: 'active' },
  { id: 3, entity_id: 20, legacy_import_batch_id: 3, source_row_number: 9, source_data: { A: 'FTB-0202', B: '74.2', C: 'ጥሩ', D: '2016 EC H1' }, mapped_data: { employee_code: 'FTB-0202', score: '74.2', rating_band: 'MEDIUM', period_label: '2016 EC H1' }, row_state: 'corrected', validation_errors: 'Band "ጥሩ" not mapped -> mapped to MEDIUM', employee_id: 202, organization_unit_id: 51, performance_team_id: 1, created_ref_type: null, created_ref_id: null, corrected_by_employee_id: 203, corrected_at: '2026-12-18', correction_note: 'Mapped legacy band label to MEDIUM per Directive 404 conversion note.', state: 'active' },
  { id: 4, entity_id: 20, legacy_import_batch_id: 2, source_row_number: 14, source_data: { A: 'FTB-0207', B: 'Inspection Efficiency', C: '30', D: '92.0' }, mapped_data: { employee_code: 'FTB-0207', measure: 'Inspection Efficiency', weight: '30', target: '92.0' }, row_state: 'imported', validation_errors: '', employee_id: 207, organization_unit_id: 52, performance_team_id: 2, created_ref_type: 'Scorecard', created_ref_id: 412, corrected_by_employee_id: null, corrected_at: null, correction_note: '', state: 'active' },
  { id: 5, entity_id: 20, legacy_import_batch_id: 2, source_row_number: 15, source_data: { A: 'FTB-0204', B: 'Licensing Speed', C: '20', D: '95.0' }, mapped_data: { employee_code: 'FTB-0204', measure: 'Licensing Speed', weight: '20', target: '95.0' }, row_state: 'skipped', validation_errors: 'Duplicate of row 11', employee_id: 204, organization_unit_id: 51, performance_team_id: 1, created_ref_type: null, created_ref_id: null, corrected_by_employee_id: 203, corrected_at: '2026-12-03', correction_note: 'Confirmed duplicate entry of row 11 during preview.', state: 'active' }
]);

// ─── Helpers ─────────────────────────────────────────────────────────────────
export function getSeverityColor(severity: IntegritySeverity): BadgeColor {
  if (severity === 'high') return 'error';
  if (severity === 'medium') return 'warning';
  return 'blue';
}

export function getIntegrityStateColor(state: IntegrityState): BadgeColor {
  if (state === 'corrected') return 'success';
  if (state === 'upheld') return 'error';
  if (state === 'under_review') return 'indigo';
  if (state === 'dismissed') return 'gray';
  return 'warning';
}

export function getComplianceStateColor(state: ComplianceState): BadgeColor {
  if (state === 'closed') return 'success';
  if (state === 'referred_to_discipline') return 'error';
  if (state === 'substantiated') return 'warning';
  if (state === 'under_review') return 'indigo';
  if (state === 'dismissed') return 'gray';
  return 'blue';
}

export function getIntegrationMsgColor(state: IntegrationMsgState): BadgeColor {
  if (state === 'acknowledged' || state === 'sent') return 'success';
  if (state === 'failed' || state === 'cancelled') return 'error';
  if (state === 'retrying' || state === 'queued' || state === 'sending') return 'warning';
  return 'blue';
}

export function getImportBatchColor(state: ImportBatchState): BadgeColor {
  if (state === 'committed') return 'success';
  if (state === 'failed' || state === 'rejected' || state === 'rolled_back') return 'error';
  if (state === 'validated' || state === 'previewed' || state === 'pending_approval') return 'warning';
  return 'blue';
}

export function getImportRowColor(state: ImportRowState): BadgeColor {
  if (state === 'imported' || state === 'valid') return 'success';
  if (state === 'invalid') return 'error';
  if (state === 'corrected') return 'indigo';
  if (state === 'skipped') return 'gray';
  return 'warning';
}

export function getEndpointCode(id: number): string {
  return integrationEndpointsStore.value.find((e) => e.id === id)?.code || `EP-${id}`;
}

export function getMappingName(id: number): string {
  return importMappingsStore.value.find((m) => m.id === id)?.name || `Mapping #${id}`;
}

export function getBatchCode(id: number): string {
  return importBatchesStore.value.find((b) => b.id === id)?.code || `IMP-${id}`;
}

export function getBatchName(id: number): string {
  const b = importBatchesStore.value.find((x) => x.id === id);
  return b ? `${b.code} — ${b.name}` : `Batch #${id}`;
}
