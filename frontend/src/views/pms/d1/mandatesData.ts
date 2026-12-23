import { ref } from 'vue';
/** Performance Mandates — kept from the earlier framework data; Designer 1 has no Mandates page yet. */

export type MandateRole =
  | 'plan_preparation'
  | 'plan_approval'
  | 'goal_cascading'
  | 'evaluation'
  | 'follow_up_review'
  | 'result_approval'
  | 'calibration'
  | 'grievance'
  | 'directive_oversight'
  | 'integrity_control';
export type MandateHolderType = 'committee' | 'organization_unit';
export type EvaluationSubject =
  | 'organisation'
  | 'organization_unit'
  | 'unit_leader'
  | 'employee'
  | 'initiative'
  | 'team'
  | 'committee'
  | 'strategic_theme';
export interface PerformanceMandateRecord {
  id: number;
  entity_id: number;
  mandate_role: MandateRole;
  committee_id: number | null;
  organization_unit_id: number | null;
  scope_organization_unit_id: number | null;
  subject_type: EvaluationSubject | null;
  effective_from: string;
  effective_to: string | null;
  state: 'active' | 'inactive';
}

export const mandateRoleOptions = [
  { value: 'plan_preparation', label: 'Plan Preparation' },
  { value: 'plan_approval', label: 'Plan Approval' },
  { value: 'goal_cascading', label: 'Goal Cascading' },
  { value: 'evaluation', label: 'Evaluation' },
  { value: 'follow_up_review', label: 'Follow-Up Review' },
  { value: 'result_approval', label: 'Result Approval' },
  { value: 'calibration', label: 'Calibration' },
  { value: 'grievance', label: 'Grievance' },
  { value: 'directive_oversight', label: 'Directive Oversight' },
  { value: 'integrity_control', label: 'Integrity Control' }
];

export const mandateHolderTypeOptions = [
  { value: 'committee', label: 'Committee' },
  { value: 'organization_unit', label: 'Org Unit' }
];

export const evaluationSubjectOptions = [
  { value: 'organisation', label: 'Organisation' },
  { value: 'organization_unit', label: 'Org Unit' },
  { value: 'unit_leader', label: 'Unit Leader' },
  { value: 'employee', label: 'Employee' },
  { value: 'initiative', label: 'Initiative' },
  { value: 'team', label: 'Team' },
  { value: 'committee', label: 'Committee' },
  { value: 'strategic_theme', label: 'Strategic Theme' }
];

export const mandatesStore = ref<PerformanceMandateRecord[]>([
  { id: 1, entity_id: 20, mandate_role: 'plan_preparation', committee_id: null, organization_unit_id: 53, scope_organization_unit_id: null, subject_type: null, effective_from: '2026-07-08', effective_to: null, state: 'active' },
  { id: 2, entity_id: 20, mandate_role: 'plan_approval', committee_id: 21, organization_unit_id: null, scope_organization_unit_id: null, subject_type: null, effective_from: '2026-07-08', effective_to: null, state: 'active' },
  { id: 3, entity_id: 20, mandate_role: 'goal_cascading', committee_id: 22, organization_unit_id: null, scope_organization_unit_id: null, subject_type: null, effective_from: '2026-07-08', effective_to: null, state: 'active' },
  { id: 4, entity_id: 20, mandate_role: 'evaluation', committee_id: 24, organization_unit_id: null, scope_organization_unit_id: 51, subject_type: 'employee', effective_from: '2026-07-08', effective_to: null, state: 'active' },
  { id: 5, entity_id: 20, mandate_role: 'result_approval', committee_id: 21, organization_unit_id: null, scope_organization_unit_id: null, subject_type: 'organization_unit', effective_from: '2026-07-08', effective_to: null, state: 'active' },
  { id: 6, entity_id: 3, mandate_role: 'grievance', committee_id: 2, organization_unit_id: null, scope_organization_unit_id: null, subject_type: null, effective_from: '2022-01-10', effective_to: null, state: 'active' }
]);
