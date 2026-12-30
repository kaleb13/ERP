import { computed, ref } from 'vue';
import { measuresStore } from './d1/measuresData';
import { perspectivesStore, scorecardLevelsStore, objectiveLevelsStore } from './d1/pmsFrameworkData';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import {
  performancePeriodsStore,
  getPeriodFramework,
  getEntityById
} from './performancePeriodData';

// ═════════════════════════════════════════════════════════════════════════════
// HR SECTION 14.5 — SCORECARDS, CASCADING & APPROVALS (10 SQL TABLES)
// Authoritative SQL: PMS/hr_pms-v9.sql (lines 2034–2371)
// Tables: Scorecard [DIST], ScorecardPerspective [LINE], ScorecardObjective [LINE],
//   ScorecardObjectiveLink [LINE], ScorecardMeasure [LINE],
//   ScorecardMeasureRollupSource [LINE], ScorecardMeasureStandard [LINE],
//   ScorecardMeasureTarget [LINE], ScorecardMeasureAssignment [LINE],
//   ScorecardApproval [LINE]
// ═════════════════════════════════════════════════════════════════════════════

export type ScorecardSubjectType =
  | 'entity'
  | 'organization_unit'
  | 'committee'
  | 'team'
  | 'initiative'
  | 'employee'
  | 'strategic_theme';

export type ScorecardState =
  | 'draft'
  | 'submitted'
  | 'reviewed'
  | 'returned'
  | 'approved'
  | 'agreed'
  | 'locked'
  | 'in_progress'
  | 'evaluated'
  | 'closed'
  | 'cancelled';

export type PlanAdequacyVerdict =
  | 'not_checked'
  | 'adequate'
  | 'sub_standard'
  | 'over_capacity';

export type ScorecardAlignmentType = 'identical' | 'contributory' | 'influencing';

export type ScorecardObjectiveOrigin =
  | 'planned'
  | 'unplanned_assignment'
  | 'committee_work'
  | 'carried_over'
  | 'extra_achievement';

export type RollupMethod =
  | 'average'
  | 'weighted_average'
  | 'sum'
  | 'highest'
  | 'lowest'
  | 'none';

export type MeasureUnitType =
  | 'number'
  | 'percent'
  | 'currency'
  | 'days'
  | 'hours'
  | 'ratio'
  | 'milestone'
  | 'index'
  | 'rating'
  | 'yes_no'
  | 'other';

export type MeasurePolarity = 'higher_is_better' | 'lower_is_better' | 'within_range';

export type MeasureScoringMethod =
  | 'linear'
  | 'capped_linear'
  | 'tiered'
  | 'binary'
  | 'milestone'
  | 'banded_level'
  | 'exact_target'
  | 'qualitative'
  | 'range_tolerance';

export type MeasureFrequency = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'half_yearly' | 'yearly';

export type TargetOperator = 'at_least' | 'at_most' | 'more_than' | 'less_than' | 'exactly' | 'between';

export type MeasureDimension = 'quantity' | 'quality' | 'time' | 'cost' | 'efficiency' | 'other';

export type MeasureAggregation = 'sum' | 'average' | 'last' | 'min' | 'max' | 'weighted_average';

export type MeasureRollupRelation = 'cascaded' | 'contributing' | 'supporting';

export type TargetBucket = 'year' | 'half_year' | 'quarter' | 'month' | 'half_month' | 'week' | 'day';

export type CascadeAssignmentState = 'proposed' | 'approved' | 'rejected';

export type ScorecardApprovalState = 'pending' | 'approved' | 'rejected';

// ─── Reference Stubs (D1 / D3 / HR / Core FKs) ──────────────────────────────

export interface PmsPerspectiveRef {
  id: number;
  performance_framework_id: number;
  code: string;
  name: string;
  role: 'goal' | 'constraint' | 'enabler';
  min_weight_percent: number | null;
  max_weight_percent: number | null;
  default_weight_percent: number;
  order: number;
}

export interface PmsScorecardLevelRef {
  id: number;
  performance_framework_id: number;
  code: string;
  name: string;
  subject: ScorecardSubjectType;
  parent_id: number | null;
  perspectives_locked: boolean;
  requires_agreement: boolean;
  /** How many objectives must link to the parent scorecard before submit. */
  min_aligned_objectives?: number | null;
  order: number;
}

export interface PmsObjectiveLevelRef {
  id: number;
  performance_framework_id: number;
  code: string;
  name: string;
  depth: number;
}

export interface PmsOrgUnitRef {
  id: number;
  entity_id: number;
  code: string;
  name: string;
}

export interface PmsEmployeeRef {
  id: number;
  entity_id: number;
  organization_unit_id: number;
  job_position_id: number;
  code: string;
  name: string;
  title: string;
  avatar: string;
}

export interface PmsJobPositionRef {
  id: number;
  code: string;
  name: string;
}

export interface PmsCommitteeRef {
  id: number;
  entity_id: number;
  code: string;
  name: string;
}

export interface PmsTeamRef {
  id: number;
  entity_id: number;
  organization_unit_id: number;
  code: string;
  name: string;
}

export interface PmsInitiativeRef {
  id: number;
  entity_id: number;
  code: string;
  name: string;
}

export interface PmsThemeRef {
  id: number;
  entity_id: number;
  code: string;
  name: string;
}

export interface PmsEvaluationSchemeRef {
  id: number;
  performance_framework_id: number;
  code: string;
  name: string;
}

export interface PmsFormTemplateRef {
  id: number;
  /** Null when the form fits every framework. */
  performance_framework_id: number | null;
  code: string;
  name: string;
  purpose?: string;
  /** Null or missing when the form is for every level or subject. */
  scorecard_level_id?: number | null;
  subject?: ScorecardSubjectType | null;
  /** Accepted, and today falls inside its dates. */
  usable?: boolean;
}

export const pmsScorecardLevelsCatalog: PmsScorecardLevelRef[] = [
  { id: 1, performance_framework_id: 1, code: 'ORGANISATION', name: 'Organisation', subject: 'entity', parent_id: null, perspectives_locked: true, requires_agreement: false, order: 1 },
  { id: 2, performance_framework_id: 1, code: 'WORK_PROCESS', name: 'Directorate', subject: 'organization_unit', parent_id: 1, perspectives_locked: false, requires_agreement: true, order: 2 },
  { id: 3, performance_framework_id: 1, code: 'TEAM', name: 'Peer Team', subject: 'team', parent_id: 2, perspectives_locked: false, requires_agreement: false, order: 3 },
  { id: 4, performance_framework_id: 1, code: 'INDIVIDUAL', name: 'Employee', subject: 'employee', parent_id: 2, perspectives_locked: false, requires_agreement: true, order: 4 },
  { id: 5, performance_framework_id: 2, code: 'CORPORATE', name: 'Entity', subject: 'entity', parent_id: null, perspectives_locked: true, requires_agreement: false, order: 1 },
  { id: 6, performance_framework_id: 2, code: 'DEPARTMENT', name: 'Department', subject: 'organization_unit', parent_id: 5, perspectives_locked: false, requires_agreement: true, order: 2 },
  { id: 7, performance_framework_id: 2, code: 'COMMITTEE', name: 'Committee', subject: 'committee', parent_id: 5, perspectives_locked: false, requires_agreement: false, order: 2 },
  { id: 8, performance_framework_id: 2, code: 'EMPLOYEE', name: 'Employee', subject: 'employee', parent_id: 6, perspectives_locked: false, requires_agreement: true, order: 3 },
  { id: 9, performance_framework_id: 3, code: 'PROGRAMME', name: 'Initiative', subject: 'initiative', parent_id: null, perspectives_locked: false, requires_agreement: true, order: 1 }
];

export const pmsOrgUnitsCatalog: PmsOrgUnitRef[] = [
  { id: 51, entity_id: 20, code: 'OU-LIC', name: 'Licensing Directorate' },
  { id: 52, entity_id: 20, code: 'OU-INS', name: 'Inspection Directorate' },
  { id: 53, entity_id: 20, code: 'OU-PLC', name: 'Planning Directorate' },
  { id: 6, entity_id: 3, code: 'OU-PAY', name: 'Finance Department' },
  { id: 8, entity_id: 7, code: 'OU-EAST', name: 'East Operations' },
  { id: 61, entity_id: 30, code: 'OU-PRG', name: 'WASH Directorate' }
];

export const pmsJobPositionsCatalog: PmsJobPositionRef[] = [
  { id: 81, code: 'POS-201', name: 'Bureau Head' },
  { id: 82, code: 'POS-202', name: 'Licensing Director' },
  { id: 83, code: 'POS-204', name: 'Senior Examiner' },
  { id: 84, code: 'POS-022', name: 'Payroll Lead' },
  { id: 85, code: 'POS-302', name: 'Programme Manager' }
];

export const pmsEmployeesCatalog: PmsEmployeeRef[] = [
  { id: 201, entity_id: 20, organization_unit_id: 53, job_position_id: 81, code: 'EMP-0201', name: 'Girma Bekele', title: 'Bureau Head', avatar: 'https://i.pravatar.cc/100?img=11' },
  { id: 202, entity_id: 20, organization_unit_id: 51, job_position_id: 82, code: 'EMP-0202', name: 'Tigist Alemu', title: 'Licensing Director', avatar: 'https://i.pravatar.cc/100?img=5' },
  { id: 203, entity_id: 20, organization_unit_id: 51, job_position_id: 83, code: 'EMP-0203', name: 'Dawit Teshome', title: 'Senior Examiner', avatar: 'https://i.pravatar.cc/100?img=12' },
  { id: 204, entity_id: 20, organization_unit_id: 51, job_position_id: 83, code: 'EMP-0204', name: 'Selamawit Kebede', title: 'Licensing Examiner', avatar: 'https://i.pravatar.cc/100?img=9' },
  { id: 205, entity_id: 20, organization_unit_id: 51, job_position_id: 83, code: 'EMP-0205', name: 'Biniam Hailu', title: 'Licensing Examiner', avatar: 'https://i.pravatar.cc/100?img=15' },
  { id: 206, entity_id: 20, organization_unit_id: 51, job_position_id: 83, code: 'EMP-0206', name: 'Meron Assefa', title: 'Licensing Examiner', avatar: 'https://i.pravatar.cc/100?img=25' },
  { id: 207, entity_id: 20, organization_unit_id: 52, job_position_id: 82, code: 'EMP-0207', name: 'Yonas Tadesse', title: 'Inspection Director', avatar: 'https://i.pravatar.cc/100?img=33' },
  { id: 22, entity_id: 3, organization_unit_id: 6, job_position_id: 84, code: 'EMP-0022', name: 'Rahel Desta', title: 'Payroll Lead', avatar: 'https://i.pravatar.cc/100?img=32' },
  { id: 44, entity_id: 3, organization_unit_id: 6, job_position_id: 81, code: 'EMP-0044', name: 'Marta Tadesse', title: 'Finance Director', avatar: 'https://i.pravatar.cc/100?img=47' },
  { id: 45, entity_id: 3, organization_unit_id: 6, job_position_id: 81, code: 'EMP-0045', name: 'Getachew Worku', title: 'Chief Executive', avatar: 'https://i.pravatar.cc/100?img=53' },
  { id: 46, entity_id: 3, organization_unit_id: 6, job_position_id: 84, code: 'EMP-0046', name: 'Hana Worku', title: 'Accountant', avatar: 'https://i.pravatar.cc/100?img=26' },
  { id: 47, entity_id: 3, organization_unit_id: 6, job_position_id: 84, code: 'EMP-0047', name: 'Abel Girma', title: 'Treasury Officer', avatar: 'https://i.pravatar.cc/100?img=59' },
  { id: 301, entity_id: 30, organization_unit_id: 61, job_position_id: 85, code: 'EMP-0301', name: 'Samuel Getachew', title: 'Country Director', avatar: 'https://i.pravatar.cc/100?img=51' }
];

export const pmsCommitteesCatalog: PmsCommitteeRef[] = [
  { id: 6, entity_id: 3, code: 'COM-EXEC', name: 'Executive Committee' },
  { id: 21, entity_id: 20, code: 'COM-MGT', name: 'Management Committee' },
  { id: 22, entity_id: 20, code: 'COM-CASC', name: 'Cascading Committee' }
];

export const pmsTeamsCatalog: PmsTeamRef[] = [
  { id: 1, entity_id: 20, organization_unit_id: 51, code: 'TEAM-LIC-01', name: 'Licensing Team 1' },
  { id: 2, entity_id: 20, organization_unit_id: 52, code: 'TEAM-INS-01', name: 'Inspection Team 1' },
  { id: 3, entity_id: 3, organization_unit_id: 6, code: 'SQ-PAY', name: 'Payroll Squad' }
];

export const pmsInitiativesCatalog: PmsInitiativeRef[] = [
  { id: 15, entity_id: 30, code: 'INI-WASH-01', name: 'Rural WASH Programme' },
  { id: 16, entity_id: 20, code: 'INI-ELIC-02', name: 'E-Licensing Rollout' }
];

export const pmsThemesCatalog: PmsThemeRef[] = [
  { id: 1, entity_id: 20, code: 'THM-SVC', name: 'Digital Service Delivery' },
  { id: 2, entity_id: 3, code: 'THM-GRW', name: 'Retail Margin Growth' }
];

export const pmsEvaluationSchemesCatalog: PmsEvaluationSchemeRef[] = [
  { id: 1, performance_framework_id: 1, code: 'ET404_INSTITUTION', name: 'Institution (80/20)' },
  { id: 2, performance_framework_id: 1, code: 'ET404_PROCESS', name: 'Directorate (100%)' },
  { id: 3, performance_framework_id: 1, code: 'ET404_EMPLOYEE', name: 'Employee (70/15/10/5)' },
  { id: 4, performance_framework_id: 2, code: 'BSC_EMPLOYEE_360', name: 'Corporate 360' },
  { id: 5, performance_framework_id: 3, code: 'RBM_PROGRAMME', name: 'Programme LogFrame' }
];

/** Forms that may be picked now for these purposes; the one a record already uses always stays. */
export function getUsableFormTemplates(
  purposes: string[],
  frameworkId?: number | null,
  keepId?: number | null,
  scorecardLevelId?: number | null
): PmsFormTemplateRef[] {
  const level = pmsScorecardLevelsCatalog.find((l) => l.id === scorecardLevelId);
  return pmsFormTemplatesCatalog.filter(
    (t) =>
      t.id === keepId ||
      (t.usable !== false &&
        (!t.purpose || purposes.includes(t.purpose)) &&
        (!frameworkId || t.performance_framework_id === null || t.performance_framework_id === frameworkId) &&
        (!level || !t.scorecard_level_id || t.scorecard_level_id === level.id) &&
        (!level || !t.subject || t.subject === level.subject))
  );
}

export const pmsFormTemplatesCatalog: PmsFormTemplateRef[] = [
  { id: 1, performance_framework_id: 1, code: 'ET404_FORM_01', name: 'Form 1 Plan' },
  { id: 2, performance_framework_id: 1, code: 'ET404_FORM_03', name: 'Form 3 Plan' },
  { id: 3, performance_framework_id: 1, code: 'ET404_FORM_10', name: 'Form 10 Plan' },
  { id: 4, performance_framework_id: 2, code: 'BSC_STD_PLAN', name: 'BSC Plan Sheet' }
];

// ─── 10 Section 14.5 Table Interfaces ────────────────────────────────────────

export interface ScorecardActivityLogEntry {
  id: number;
  category: 'workflow' | 'cascade' | 'revision';
  actor: string;
  action: string;
  changed_at: string;
}

export interface ScorecardRecord {
  id: number;
  code: string;
  name: string;
  entity_id: number;
  performance_period_id: number;
  scorecard_level_id: number;
  strategic_plan_id: number | null;
  parent_id: number | null;
  organization_unit_id: number | null;
  committee_id: number | null;
  performance_team_id: number | null;
  strategic_initiative_id: number | null;
  strategic_theme_id: number | null;
  employee_id: number | null;
  job_position_id: number | null;
  supervisor_employee_id: number | null;
  evaluation_scheme_id: number | null;
  scorecard_state: ScorecardState;
  version: number;
  revised_from_id: number | null;
  revision_reason: string | null;
  performance_form_template_id: number | null;
  plan_adequacy: PlanAdequacyVerdict;
  adequacy_note: string | null;
  adequacy_checked_at: string | null;
  adequacy_checked_by_employee_id: number | null;
  monitoring_modality: string | null;
  locked_at: string | null;
  locked_by_employee_id: number | null;
  reviewed_by_employee_id: number | null;
  reviewed_at: string | null;
  returned_reason: string | null;
  approved_by_employee_id: number | null;
  approved_at: string | null;
  /** Core Workflow approval instance. */
  workflow_id?: number | null;
  state: 'active' | 'inactive';
  logs: ScorecardActivityLogEntry[];
}

export interface ScorecardPerspectiveRecord {
  id: number;
  scorecard_id: number;
  perspective_id: number;
  weight_percent: number;
  order: number;
}

export interface ScorecardObjectiveRecord {
  id: number;
  scorecard_id: number;
  scorecard_perspective_id: number | null;
  parent_id: number | null;
  objective_level_id: number | null;
  code: string;
  name: string;
  statement: string;
  weight_percent: number;
  absolute_weight_percent: number;
  rollup_method: RollupMethod;
  realignment_required: boolean;
  realignment_note: string | null;
  origin: ScorecardObjectiveOrigin;
  assigned_by_employee_id?: number | null;
  committee_id: number | null;
  evaluation_scheme_component_id?: number | null;
  is_mandatory: boolean;
  strategic_objective_id?: number | null;
  origin_approved_by_employee_id?: number | null;
  origin_approved_at?: string | null;
  order: number;
}

export interface ScorecardObjectiveLinkRecord {
  id: number;
  scorecard_objective_id: number;
  parent_scorecard_objective_id: number;
  alignment: ScorecardAlignmentType;
  contribution_percent: number | null;
  rollup_method: RollupMethod;
  note: string | null;
}

export interface ScorecardMeasureRecord {
  id: number;
  scorecard_objective_id: number;
  measure_id: number | null;
  name: string;
  description: string;
  unit: MeasureUnitType;
  polarity: MeasurePolarity;
  scoring_method: MeasureScoringMethod;
  frequency: MeasureFrequency;
  parent_scorecard_measure_id: number | null;
  weight_percent: number;
  baseline_value: number | null;
  /** Null on a range measure: its minimum and maximum are the target. */
  target_operator: TargetOperator | null;
  target_value: number | null;
  threshold_value: number | null;
  stretch_value: number | null;
  target_text: string | null;
  rollup_relation: MeasureRollupRelation;
  excluded_from_rollup: boolean;
  requires_evidence: boolean;
  is_bonus: boolean;
  remark: string | null;
  dimension?: MeasureDimension | null;
  rating_scale_id?: number | null;
  score_cap_percent?: number | null;
  score_floor_percent?: number | null;
  aggregation?: MeasureAggregation | null;
  currency_id?: string | null;
  /** The composite row this component belongs to. */
  component_of_id?: number | null;
  target_value_max?: number | null;
  tolerance_value?: number | null;
  tolerance_percent?: number | null;
  range_min?: number | null;
  range_max?: number | null;
  /** Share of the whole scorecard, stored at approval. */
  absolute_weight_percent?: number | null;
  data_source?: string | null;
  order: number;
}

/** What a picked measure decides unless the scorecard row overrides it. */
type InheritedMeasureKey =
  | 'unit' | 'polarity' | 'scoring_method' | 'frequency'
  | 'aggregation' | 'currency_id' | 'rating_scale_id' | 'range_min' | 'range_max';

/** A row as it is saved: on a picked measure, null means "use the measure's own value". */
export type StoredScorecardMeasure = Omit<ScorecardMeasureRecord, InheritedMeasureKey> & {
  [K in InheritedMeasureKey]?: ScorecardMeasureRecord[K] | null;
};

export interface ScorecardMeasureRollupSourceRecord {
  id: number;
  parent_scorecard_measure_id: number;
  source_scorecard_measure_id: number;
  bucket: TargetBucket;
  bucket_start: string;
  rollup_method: RollupMethod;
  contribution_percent: number;
  source_value: number;
  contributed_value: number;
  computed_at: string;
}

export interface ScorecardMeasureStandardRecord {
  id: number;
  scorecard_measure_id: number;
  level_label: string;
  level_points: number;
  rating_scale_point_id?: number | null;
  scorecard_activity_id?: number | null;
  min_value: number | null;
  max_value: number | null;
  standard_text: string | null;
  order: number;
}

export interface ScorecardMeasureTargetRecord {
  id: number;
  scorecard_measure_id: number;
  bucket: TargetBucket;
  bucket_start: string;
  bucket_end: string;
  target_value: number;
  /** null = the measure's own operator. */
  target_operator?: TargetOperator | null;
  is_cumulative: boolean;
}

export interface ScorecardMeasureAssignmentRecord {
  id: number;
  scorecard_measure_id: number;
  organization_unit_id: number | null;
  job_position_id: number | null;
  employee_id: number | null;
  contribution_percent: number | null;
  target_value: number | null;
  assignment_state: CascadeAssignmentState;
  approved_at: string | null;
  note: string | null;
  cascaded_scorecard_measure_id: number | null;
}

export interface ScorecardApprovalRecord {
  id: number;
  scorecard_id: number;
  step_order: number;
  step_name: string;
  approver_name: string;
  approver_role: string;
  approval_state: ScorecardApprovalState;
  approved_at: string | null;
  remarks: string | null;
  workflow_step_id?: number | null;
}

// ─── Options & Helpers ───────────────────────────────────────────────────────

export const scorecardStateOptions: Array<{ value: ScorecardState; label: string }> = [
  { value: 'draft', label: 'Draft' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'reviewed', label: 'Reviewed' },
  { value: 'returned', label: 'Returned' },
  { value: 'approved', label: 'Approved' },
  { value: 'agreed', label: 'Agreed' },
  { value: 'locked', label: 'Locked' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'evaluated', label: 'Evaluated' },
  { value: 'closed', label: 'Closed' },
  { value: 'cancelled', label: 'Cancelled' }
];

export const subjectTypeOptions: Array<{ value: ScorecardSubjectType; label: string }> = [
  { value: 'entity', label: 'Organisation' },
  { value: 'organization_unit', label: 'Unit' },
  { value: 'committee', label: 'Committee' },
  { value: 'team', label: 'Team' },
  { value: 'initiative', label: 'Initiative' },
  { value: 'employee', label: 'Employee' },
  { value: 'strategic_theme', label: 'Theme' }
];

export const planAdequacyOptions: Array<{ value: PlanAdequacyVerdict; label: string }> = [
  { value: 'not_checked', label: 'Not Checked' },
  { value: 'adequate', label: 'Adequate' },
  { value: 'sub_standard', label: 'Sub-Standard' },
  { value: 'over_capacity', label: 'Over Capacity' }
];

export const alignmentTypeOptions: Array<{ value: ScorecardAlignmentType; label: string }> = [
  { value: 'identical', label: 'Identical' },
  { value: 'contributory', label: 'Contributory' },
  { value: 'influencing', label: 'Influencing' }
];

export const objectiveOriginOptions: Array<{ value: ScorecardObjectiveOrigin; label: string }> = [
  { value: 'planned', label: 'Planned' },
  { value: 'unplanned_assignment', label: 'Unplanned' },
  { value: 'committee_work', label: 'Committee' },
  { value: 'carried_over', label: 'Carried Over' },
  { value: 'extra_achievement', label: 'Extra' }
];

export const rollupMethodOptions: Array<{ value: RollupMethod; label: string }> = [
  { value: 'average', label: 'Average' },
  { value: 'weighted_average', label: 'Weighted Average' },
  { value: 'sum', label: 'Sum' },
  { value: 'highest', label: 'Highest' },
  { value: 'lowest', label: 'Lowest' },
  { value: 'none', label: 'None' }
];

export const measureUnitOptions: Array<{ value: MeasureUnitType; label: string }> = [
  { value: 'number', label: 'Number' },
  { value: 'percent', label: 'Percent (%)' },
  { value: 'currency', label: 'Currency' },
  { value: 'days', label: 'Days' },
  { value: 'hours', label: 'Hours' },
  { value: 'ratio', label: 'Ratio' },
  { value: 'milestone', label: 'Milestone' },
  { value: 'index', label: 'Index' },
  { value: 'rating', label: 'Rating' },
  { value: 'yes_no', label: 'Yes / No' },
  { value: 'other', label: 'Other' }
];

export const measureDimensionOptions: Array<{ value: MeasureDimension; label: string }> = [
  { value: 'quantity', label: 'Quantity' },
  { value: 'quality', label: 'Quality' },
  { value: 'time', label: 'Time' },
  { value: 'cost', label: 'Cost' },
  { value: 'efficiency', label: 'Efficiency' },
  { value: 'other', label: 'Other' }
];

export const measureAggregationOptions: Array<{ value: MeasureAggregation; label: string }> = [
  { value: 'sum', label: 'Sum' },
  { value: 'average', label: 'Average' },
  { value: 'last', label: 'Last Result' },
  { value: 'min', label: 'Minimum' },
  { value: 'max', label: 'Maximum' },
  { value: 'weighted_average', label: 'Weighted Average' }
];

export const targetOperatorOptions: Array<{ value: TargetOperator; label: string }> = [
  { value: 'at_least', label: 'At Least' },
  { value: 'at_most', label: 'At Most' },
  { value: 'more_than', label: 'More Than' },
  { value: 'less_than', label: 'Less Than' },
  { value: 'exactly', label: 'Exactly' },
  { value: 'between', label: 'Between' }
];

export const measurePolarityOptions: Array<{ value: MeasurePolarity; label: string }> = [
  { value: 'higher_is_better', label: 'Higher is Better' },
  { value: 'lower_is_better', label: 'Lower is Better' },
  { value: 'within_range', label: 'Within Range' }
];

export const measureScoringOptions: Array<{ value: MeasureScoringMethod; label: string }> = [
  { value: 'capped_linear', label: 'Capped Linear' },
  { value: 'linear', label: 'Linear' },
  { value: 'tiered', label: 'Tiered' },
  { value: 'banded_level', label: 'Banded' },
  { value: 'milestone', label: 'Milestone' },
  { value: 'binary', label: 'Binary' },
  { value: 'exact_target', label: 'Exact Target' },
  { value: 'qualitative', label: 'Qualitative' },
  { value: 'range_tolerance', label: 'Range Tolerance' }
];

export const measureFrequencyOptions: Array<{ value: MeasureFrequency; label: string }> = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'half_yearly', label: 'Half-Yearly' },
  { value: 'yearly', label: 'Yearly' }
];

export const rollupRelationOptions: Array<{ value: MeasureRollupRelation; label: string }> = [
  { value: 'cascaded', label: 'Cascaded' },
  { value: 'contributing', label: 'Contributing' },
  { value: 'supporting', label: 'Supporting' }
];

export function getScorecardStateLabel(s: ScorecardState): string {
  return scorecardStateOptions.find((o) => o.value === s)?.label || s;
}

export function getScorecardStateColor(s: ScorecardState): BadgeColor {
  switch (s) {
    case 'draft':
      return 'warning';
    case 'submitted':
      return 'blue';
    case 'reviewed':
      return 'indigo';
    case 'returned':
      return 'warning';
    case 'approved':
      return 'success';
    case 'agreed':
      return 'indigo';
    case 'locked':
      return 'purple';
    case 'in_progress':
      return 'primary';
    case 'evaluated':
      return 'blue';
    case 'closed':
      return 'success';
    case 'cancelled':
      return 'error';
  }
}

export function getSubjectTypeLabel(s: ScorecardSubjectType): string {
  return subjectTypeOptions.find((o) => o.value === s)?.label || s;
}

export function getSubjectTypeBadgeColor(s: ScorecardSubjectType): BadgeColor {
  switch (s) {
    case 'entity':
      return 'purple';
    case 'organization_unit':
      return 'indigo';
    case 'committee':
      return 'warning';
    case 'team':
      return 'blue';
    case 'initiative':
      return 'success';
    case 'employee':
      return 'primary';
    case 'strategic_theme':
      return 'indigo';
  }
}

export function getAlignmentBadgeColor(a: ScorecardAlignmentType): BadgeColor {
  if (a === 'identical') return 'indigo';
  if (a === 'contributory') return 'primary';
  return 'blue';
}

export function getAssignmentStateColor(s: CascadeAssignmentState): BadgeColor {
  if (s === 'approved') return 'success';
  if (s === 'proposed') return 'warning';
  return 'error';
}

export function getAdequacyBadgeColor(v: PlanAdequacyVerdict): BadgeColor {
  if (v === 'adequate') return 'success';
  if (v === 'sub_standard' || v === 'over_capacity') return 'error';
  return 'warning';
}

export function getAdequacyLabel(v: PlanAdequacyVerdict): string {
  return planAdequacyOptions.find((o) => o.value === v)?.label || v;
}

// ─── Levels and perspectives, read from Framework & Setup ────────────────────

export function scorecardLevelRefs(): PmsScorecardLevelRef[] {
  return scorecardLevelsStore
    .filter((l) => l.state === 1)
    .map((l) => ({
      id: l.id,
      performance_framework_id: l.performance_framework_id,
      code: l.code,
      name: l.name,
      subject: l.subject_lookup_value_id as ScorecardSubjectType,
      parent_id: l.parent_id,
      perspectives_locked: l.perspectives_locked,
      requires_agreement: l.requires_agreement,
      min_aligned_objectives: l.min_aligned_objectives,
      order: l.order
    }));
}

export function scorecardPerspectiveRefs(): PmsPerspectiveRef[] {
  return perspectivesStore
    .filter((x) => x.state === 1)
    .map((x) => ({
      id: x.id,
      performance_framework_id: x.performance_framework_id,
      code: x.code,
      name: x.name,
      role: x.role_lookup_value_id,
      min_weight_percent: x.min_weight_percent,
      max_weight_percent: x.max_weight_percent,
      default_weight_percent: x.default_weight_percent ?? 0,
      order: x.order
    }));
}

export function objectiveLevelIdFor(frameworkId: number, depth: number): number | null {
  return (
    objectiveLevelsStore.find((l) => l.performance_framework_id === frameworkId && l.depth === depth)
      ?.id ?? null
  );
}

export const getScorecardLevelById = (id?: number | null) =>
  scorecardLevelRefs().find((l) => l.id === id) || scorecardLevelRefs()[0];

export const getPerspectiveRefById = (id?: number | null) =>
  scorecardPerspectiveRefs().find((p) => p.id === id) || null;

/** The logged-in employee: the same person as in the top bar, until the backend provides the session. */
export const SIGNED_IN_EMPLOYEE_ID = 44;

export const employeeEmail = (e: PmsEmployeeRef): string =>
  `${e.name.toLowerCase().replace(/[^a-z]+/g, '.')}@haleta.et`;

/** How every employee dropdown lists people: photo, name and email. */
export const employeeOption = (e: PmsEmployeeRef) => ({
  value: String(e.id),
  label: e.name,
  description: employeeEmail(e),
  avatar: e.avatar,
  avatarName: e.name,
  tooltip: e.title
});

export const getEmployeeRefById = (id?: number | null) =>
  pmsEmployeesCatalog.find((e) => e.id === id) || null;

export const getOrgUnitRefById = (id?: number | null) =>
  pmsOrgUnitsCatalog.find((u) => u.id === id) || null;

export const getPeriodRefById = (id?: number | null) =>
  performancePeriodsStore.value.find((p) => p.id === id) || null;

export function resolveScorecardSubjectDisplay(card: ScorecardRecord): {
  subjectKindLabel: string;
  subjectName: string;
  subjectSub: string;
  avatar?: string;
} {
  const level = getScorecardLevelById(card.scorecard_level_id);
  const entityName = getEntityById(card.entity_id)?.name || 'Entity';

  switch (level.subject) {
    case 'entity':
      return {
        subjectKindLabel: 'Organisation',
        subjectName: entityName,
        subjectSub: level.name
      };
    case 'organization_unit': {
      const ou = getOrgUnitRefById(card.organization_unit_id);
      return {
        subjectKindLabel: 'Unit',
        subjectName: ou ? ou.name : entityName,
        subjectSub: ou ? `${ou.code} · ${entityName}` : level.name
      };
    }
    case 'employee': {
      const emp = getEmployeeRefById(card.employee_id);
      const ou = getOrgUnitRefById(card.organization_unit_id);
      return {
        subjectKindLabel: 'Employee',
        subjectName: emp ? emp.name : card.name,
        subjectSub: emp ? `${emp.title}${ou ? ` · ${ou.name}` : ''}` : level.name,
        avatar: emp?.avatar
      };
    }
    case 'team': {
      const team = pmsTeamsCatalog.find((t) => t.id === card.performance_team_id);
      const ou = getOrgUnitRefById(card.organization_unit_id);
      return {
        subjectKindLabel: 'Team',
        subjectName: team ? team.name : card.name,
        subjectSub: team ? `${team.code}${ou ? ` · ${ou.name}` : ''}` : level.name
      };
    }
    case 'committee': {
      const com = pmsCommitteesCatalog.find((c) => c.id === card.committee_id);
      return {
        subjectKindLabel: 'Committee',
        subjectName: com ? com.name : card.name,
        subjectSub: com ? `${com.code} · ${entityName}` : level.name
      };
    }
    case 'initiative': {
      const ini = pmsInitiativesCatalog.find((i) => i.id === card.strategic_initiative_id);
      return {
        subjectKindLabel: 'Initiative',
        subjectName: ini ? ini.name : card.name,
        subjectSub: ini ? `${ini.code} · ${entityName}` : level.name
      };
    }
    case 'strategic_theme': {
      const thm = pmsThemesCatalog.find((t) => t.id === card.strategic_theme_id);
      return {
        subjectKindLabel: 'Theme',
        subjectName: thm ? thm.name : card.name,
        subjectSub: thm ? `${thm.code} · ${entityName}` : level.name
      };
    }
  }
}

/** An amount in the measure's own currency. */
export const formatCurrencyAmount = (value: number, currency?: string | null): string =>
  `${currency || 'ETB'} ${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

export function formatMeasureTargetSummary(m: ScorecardMeasureRecord): string {
  if (m.target_text) return m.target_text;
  if (m.range_min != null && m.range_max != null) return `${m.range_min} to ${m.range_max}`;
  if (m.target_value === null) return '—';
  if (m.target_operator === 'between' && m.target_value_max != null) {
    return `${m.target_value} to ${m.target_value_max}`;
  }
  const opPrefix =
    m.target_operator === 'at_most'
      ? '≤ '
      : m.target_operator === 'at_least'
      ? '≥ '
      : m.target_operator === 'more_than'
      ? '> '
      : m.target_operator === 'less_than'
      ? '< '
      : m.target_operator === 'exactly'
      ? '= '
      : '';
  if (m.unit === 'percent') return `${opPrefix}${m.target_value}%`;
  if (m.unit === 'days') return `${opPrefix}${m.target_value} days`;
  if (m.unit === 'hours') return `${opPrefix}${m.target_value} hrs`;
  if (m.unit === 'currency') return formatCurrencyAmount(m.target_value, m.currency_id);
  return `${opPrefix}${m.target_value.toLocaleString()}`;
}

// ─── Seeded Stores Across All 10 Tables (hr_pms-v9.sql Examples) ─────────────

export const scorecardsStore = ref<ScorecardRecord[]>([
  {
    id: 1,
    code: 'SC-2018EC-0001',
    name: 'Institutional Scorecard',
    entity_id: 20,
    performance_period_id: 1,
    scorecard_level_id: 1,
    strategic_plan_id: 1,
    parent_id: null,
    organization_unit_id: null,
    committee_id: null,
    performance_team_id: null,
    strategic_initiative_id: null,
    strategic_theme_id: null,
    employee_id: null,
    job_position_id: null,
    supervisor_employee_id: 201,
    evaluation_scheme_id: 1,
    scorecard_state: 'in_progress',
    version: 1,
    revised_from_id: null,
    revision_reason: null,
    performance_form_template_id: 1,
    plan_adequacy: 'adequate',
    adequacy_note: null,
    adequacy_checked_at: '2026-07-15',
    adequacy_checked_by_employee_id: 201,
    monitoring_modality: 'Monthly executive review with Plan & Change Directorate verified results and citizen wing half-year survey.',
    locked_at: '2026-07-20',
    locked_by_employee_id: 201,
    reviewed_by_employee_id: 201,
    reviewed_at: '2026-07-16',
    returned_reason: null,
    approved_by_employee_id: 201,
    approved_at: '2026-07-18',
    state: 'active',
    logs: [
      { id: 103, category: 'workflow', actor: 'Girma Bekele', action: 'locked institutional scorecard SC-2018EC-0001 and started execution.', changed_at: '2026-07-20' },
      { id: 102, category: 'workflow', actor: 'Bureau Management Committee', action: 'approved institutional targets across all 4 BSC perspectives (100%).', changed_at: '2026-07-18' },
      { id: 101, category: 'cascade', actor: 'Goal Cascading Committee', action: 'cascaded institutional objectives to Licensing and Inspection work processes.', changed_at: '2026-07-15' }
    ]
  },
  {
    id: 2,
    code: 'SC-2018EC-0002',
    name: 'Licensing Scorecard',
    entity_id: 20,
    performance_period_id: 1,
    scorecard_level_id: 2,
    strategic_plan_id: 1,
    parent_id: 1,
    organization_unit_id: 51,
    committee_id: null,
    performance_team_id: null,
    strategic_initiative_id: null,
    strategic_theme_id: null,
    employee_id: null,
    job_position_id: null,
    supervisor_employee_id: 201,
    evaluation_scheme_id: 2,
    scorecard_state: 'in_progress',
    version: 1,
    revised_from_id: null,
    revision_reason: null,
    performance_form_template_id: 2,
    plan_adequacy: 'adequate',
    adequacy_note: null,
    adequacy_checked_at: '2026-07-18',
    adequacy_checked_by_employee_id: 201,
    monitoring_modality: 'Weekly unit progress meetings every Friday afternoon and monthly verified e-licensing backlog extracts.',
    locked_at: '2026-07-21',
    locked_by_employee_id: 201,
    reviewed_by_employee_id: 201,
    reviewed_at: '2026-07-19',
    returned_reason: null,
    approved_by_employee_id: 201,
    approved_at: '2026-07-20',
    state: 'active',
    logs: [
      { id: 202, category: 'workflow', actor: 'Girma Bekele', action: 'approved Licensing Process scorecard SC-2018EC-0002 via management committee mandate.', changed_at: '2026-07-20' },
      { id: 201, category: 'cascade', actor: 'Tigist Alemu', action: 'aligned work-process objectives to SC-2018EC-0001 and assigned indicator targets to examiners.', changed_at: '2026-07-17' }
    ]
  },
  {
    id: 3,
    code: 'SC-2018EC-0042',
    name: 'Selamawit Scorecard',
    entity_id: 20,
    performance_period_id: 2,
    scorecard_level_id: 3,
    strategic_plan_id: 1,
    parent_id: 2,
    organization_unit_id: 51,
    committee_id: null,
    performance_team_id: null,
    strategic_initiative_id: null,
    strategic_theme_id: null,
    employee_id: 204,
    job_position_id: 83,
    supervisor_employee_id: 202,
    evaluation_scheme_id: 3,
    scorecard_state: 'in_progress',
    version: 1,
    revised_from_id: null,
    revision_reason: null,
    performance_form_template_id: 3,
    plan_adequacy: 'adequate',
    adequacy_note: 'Matches Senior Licensing Examiner job description and weekly file capacity.',
    adequacy_checked_at: '2026-07-20',
    adequacy_checked_by_employee_id: 202,
    monitoring_modality: 'Daily file examination tally in 1-to-5 peer team stand-up and weekly Form 4 progress sign-off.',
    locked_at: '2026-07-22',
    locked_by_employee_id: 202,
    reviewed_by_employee_id: 202,
    reviewed_at: '2026-07-20',
    returned_reason: null,
    approved_by_employee_id: 202,
    approved_at: '2026-07-21',
    state: 'active',
    logs: [
      { id: 303, category: 'workflow', actor: 'Tigist Alemu', action: 'confirmed signed Performance Agreement PAG-2018EC-0042 and locked plan.', changed_at: '2026-07-22' },
      { id: 302, category: 'workflow', actor: 'Tigist Alemu', action: 'verified job adequacy and approved individual scorecard (100% weight).', changed_at: '2026-07-21' },
      { id: 301, category: 'cascade', actor: 'Selamawit Kebede', action: 'drafted H1 objectives cascaded from Licensing Process SC-2018EC-0002 plus tender committee duty.', changed_at: '2026-07-19' }
    ]
  },
  {
    id: 4,
    code: 'SC-2018EC-0048',
    name: 'Dawit Scorecard',
    entity_id: 20,
    performance_period_id: 2,
    scorecard_level_id: 3,
    strategic_plan_id: 1,
    parent_id: 2,
    organization_unit_id: 51,
    committee_id: null,
    performance_team_id: null,
    strategic_initiative_id: null,
    strategic_theme_id: null,
    employee_id: 203,
    job_position_id: 83,
    supervisor_employee_id: 202,
    evaluation_scheme_id: 3,
    scorecard_state: 'submitted',
    version: 2,
    revised_from_id: 3,
    revision_reason: 'Adjusted commercial renewal target volume following e-licensing portal rollout.',
    performance_form_template_id: 3,
    plan_adequacy: 'not_checked',
    adequacy_note: null,
    adequacy_checked_at: null,
    adequacy_checked_by_employee_id: null,
    monitoring_modality: 'Weekly peer-team review and monthly licensing registry audit.',
    locked_at: null,
    locked_by_employee_id: null,
    reviewed_by_employee_id: null,
    reviewed_at: null,
    returned_reason: null,
    approved_by_employee_id: null,
    approved_at: null,
    state: 'active',
    logs: [
      { id: 402, category: 'revision', actor: 'Dawit Teshome', action: 'submitted revised scorecard version v2 for supervisor adequacy check and approval.', changed_at: '2026-12-09' },
      { id: 401, category: 'workflow', actor: 'Tigist Alemu', action: 'requested target realignment after e-licensing turnaround target was tightened.', changed_at: '2026-12-08' }
    ]
  },
  {
    id: 5,
    code: 'SC-FY27-0107',
    name: 'Rahel Scorecard',
    entity_id: 3,
    performance_period_id: 4,
    scorecard_level_id: 8,
    strategic_plan_id: 2,
    parent_id: null,
    organization_unit_id: 6,
    committee_id: null,
    performance_team_id: null,
    strategic_initiative_id: null,
    strategic_theme_id: null,
    employee_id: 22,
    job_position_id: 84,
    supervisor_employee_id: 44,
    evaluation_scheme_id: 4,
    scorecard_state: 'agreed',
    version: 1,
    revised_from_id: null,
    revision_reason: null,
    performance_form_template_id: 4,
    plan_adequacy: 'adequate',
    adequacy_note: null,
    adequacy_checked_at: '2026-08-01',
    adequacy_checked_by_employee_id: 44,
    monitoring_modality: 'Monthly general ledger close checklist and payroll reconciliation variance log.',
    locked_at: null,
    locked_by_employee_id: null,
    reviewed_by_employee_id: 44,
    reviewed_at: '2026-08-01',
    returned_reason: null,
    approved_by_employee_id: 44,
    approved_at: '2026-08-02',
    state: 'active',
    logs: [
      { id: 502, category: 'workflow', actor: 'Marta Tadesse', action: 'approved stretch target on F09 monthly close cycle and counter-signed agreement.', changed_at: '2026-08-02' },
      { id: 501, category: 'workflow', actor: 'Rahel Desta', action: 'submitted FY 2027 payroll & accounting scorecard.', changed_at: '2026-07-30' }
    ]
  },
  {
    id: 6,
    code: 'SC-2026-0003',
    name: 'WASH Scorecard',
    entity_id: 30,
    performance_period_id: 6,
    scorecard_level_id: 11,
    strategic_plan_id: 3,
    parent_id: null,
    organization_unit_id: 61,
    committee_id: null,
    performance_team_id: null,
    strategic_initiative_id: 15,
    strategic_theme_id: null,
    employee_id: null,
    job_position_id: null,
    supervisor_employee_id: 301,
    evaluation_scheme_id: 5,
    scorecard_state: 'draft',
    version: 1,
    revised_from_id: null,
    revision_reason: null,
    performance_form_template_id: null,
    plan_adequacy: 'not_checked',
    adequacy_note: null,
    adequacy_checked_at: null,
    adequacy_checked_by_employee_id: null,
    monitoring_modality: 'Quarterly M&E field verification visits and donor consortium joint reviews.',
    locked_at: null,
    locked_by_employee_id: null,
    reviewed_by_employee_id: null,
    reviewed_at: null,
    returned_reason: null,
    approved_by_employee_id: null,
    approved_at: null,
    state: 'active',
    logs: [
      { id: 601, category: 'workflow', actor: 'Samuel Getachew', action: 'created programme LogFrame scorecard draft SC-2026-0003.', changed_at: '2026-12-05' }
    ]
  },

  // Scorecard 7 (Planning draft, data on every tab)
  {
    id: 7,
    code: 'SC-2018EC-0060',
    name: 'Planning Scorecard',
    entity_id: 20,
    performance_period_id: 1,
    scorecard_level_id: 2,
    strategic_plan_id: 1,
    parent_id: 1,
    organization_unit_id: 53,
    committee_id: null,
    performance_team_id: null,
    strategic_initiative_id: null,
    strategic_theme_id: null,
    employee_id: null,
    job_position_id: null,
    supervisor_employee_id: 201,
    evaluation_scheme_id: 2,
    scorecard_state: 'draft',
    version: 1,
    revised_from_id: null,
    revision_reason: null,
    performance_form_template_id: 1,
    plan_adequacy: 'not_checked',
    adequacy_note: null,
    adequacy_checked_at: null,
    adequacy_checked_by_employee_id: null,
    monitoring_modality: 'Monthly desk review of verified results, with a quarterly joint session with the institution.',
    locked_at: null,
    locked_by_employee_id: null,
    reviewed_by_employee_id: null,
    reviewed_at: null,
    returned_reason: null,
    approved_by_employee_id: null,
    approved_at: null,
    state: 'active',
    logs: [
      { id: 701, category: 'workflow', actor: 'Girma Bekele', action: 'created draft scorecard SC-2018EC-0060.', changed_at: '2026-12-25' }
    ]
  }
]);

export const scorecardPerspectivesStore = ref<ScorecardPerspectiveRecord[]>([
  // Scorecard 1 (Org)
  { id: 1, scorecard_id: 1, perspective_id: 1, weight_percent: 25, order: 1 },
  { id: 2, scorecard_id: 1, perspective_id: 2, weight_percent: 15, order: 2 },
  { id: 3, scorecard_id: 1, perspective_id: 3, weight_percent: 35, order: 3 },
  { id: 4, scorecard_id: 1, perspective_id: 4, weight_percent: 25, order: 4 },
  // Scorecard 2 (Licensing Unit)
  { id: 5, scorecard_id: 2, perspective_id: 1, weight_percent: 25, order: 1 },
  { id: 6, scorecard_id: 2, perspective_id: 2, weight_percent: 15, order: 2 },
  { id: 7, scorecard_id: 2, perspective_id: 3, weight_percent: 35, order: 3 },
  { id: 8, scorecard_id: 2, perspective_id: 4, weight_percent: 25, order: 4 },
  // Scorecard 3 (Selamawit)
  { id: 9, scorecard_id: 3, perspective_id: 1, weight_percent: 25, order: 1 },
  { id: 10, scorecard_id: 3, perspective_id: 2, weight_percent: 10, order: 2 },
  { id: 11, scorecard_id: 3, perspective_id: 3, weight_percent: 40, order: 3 },
  { id: 12, scorecard_id: 3, perspective_id: 4, weight_percent: 25, order: 4 },
  // Scorecard 4 (Dawit — Submitted)
  { id: 13, scorecard_id: 4, perspective_id: 1, weight_percent: 25, order: 1 },
  { id: 14, scorecard_id: 4, perspective_id: 2, weight_percent: 15, order: 2 },
  { id: 15, scorecard_id: 4, perspective_id: 3, weight_percent: 35, order: 3 },
  { id: 16, scorecard_id: 4, perspective_id: 4, weight_percent: 25, order: 4 },
  // Scorecard 5 (Rahel — Corporate BSC)
  { id: 17, scorecard_id: 5, perspective_id: 5, weight_percent: 30, order: 1 },
  { id: 18, scorecard_id: 5, perspective_id: 6, weight_percent: 25, order: 2 },
  { id: 19, scorecard_id: 5, perspective_id: 7, weight_percent: 25, order: 3 },
  { id: 20, scorecard_id: 5, perspective_id: 8, weight_percent: 20, order: 4 },
  // Scorecard 6 (Programme)
  { id: 21, scorecard_id: 6, perspective_id: 9, weight_percent: 60, order: 1 },
  { id: 22, scorecard_id: 6, perspective_id: 10, weight_percent: 40, order: 2 },

  // Scorecard 7 (Planning draft, data on every tab)
  { id: 101, scorecard_id: 7, perspective_id: 1, weight_percent: 25, order: 1 },
  { id: 102, scorecard_id: 7, perspective_id: 2, weight_percent: 15, order: 2 },
  { id: 103, scorecard_id: 7, perspective_id: 3, weight_percent: 35, order: 3 },
  { id: 104, scorecard_id: 7, perspective_id: 4, weight_percent: 25, order: 4 }
]);

export const scorecardObjectivesStore = ref<ScorecardObjectiveRecord[]>([
  // Scorecard 1 (Org)
  { id: 1, scorecard_id: 1, scorecard_perspective_id: 1, parent_id: null, objective_level_id: 1, code: 'C1', name: 'Raise Citizen Satisfaction', statement: 'Deliver transparent, predictable trade registration and licensing across all service windows.', weight_percent: 25, absolute_weight_percent: 25, rollup_method: 'average', realignment_required: false, realignment_note: null, origin: 'planned', committee_id: null, is_mandatory: true, order: 1 },
  { id: 2, scorecard_id: 1, scorecard_perspective_id: 2, parent_id: null, objective_level_id: 1, code: 'F1', name: 'Improve Fee Stewardship', statement: 'Maintain accurate fee collection and zero audit findings across operating units.', weight_percent: 15, absolute_weight_percent: 15, rollup_method: 'sum', realignment_required: false, realignment_note: null, origin: 'planned', committee_id: null, is_mandatory: false, order: 2 },
  { id: 3, scorecard_id: 1, scorecard_perspective_id: 3, parent_id: null, objective_level_id: 1, code: 'IP1', name: 'Shorten Licence Turnaround', statement: 'Digitize intake verification and eliminate redundant manual sign-offs.', weight_percent: 35, absolute_weight_percent: 35, rollup_method: 'average', realignment_required: false, realignment_note: null, origin: 'planned', committee_id: null, is_mandatory: true, order: 3 },
  { id: 4, scorecard_id: 1, scorecard_perspective_id: 4, parent_id: null, objective_level_id: 1, code: 'LG1', name: 'Expand Portal Adoption', statement: 'Equip front-desk and back-office examiners on the new digital portal.', weight_percent: 25, absolute_weight_percent: 25, rollup_method: 'average', realignment_required: false, realignment_note: null, origin: 'planned', committee_id: null, is_mandatory: false, order: 4 },

  // Scorecard 2 (Licensing Unit)
  { id: 5, scorecard_id: 2, scorecard_perspective_id: 5, parent_id: null, objective_level_id: 1, code: 'C1.1', name: 'Raise Desk Satisfaction', statement: 'Reduce applicant callbacks and incomplete submission rejections.', weight_percent: 25, absolute_weight_percent: 25, rollup_method: 'average', realignment_required: false, realignment_note: null, origin: 'planned', committee_id: null, is_mandatory: false, order: 1 },
  { id: 6, scorecard_id: 2, scorecard_perspective_id: 6, parent_id: null, objective_level_id: 1, code: 'F1.1', name: 'Timely Fee Reconciliation', statement: 'Reconcile daily e-payment receipts against issued licence certificates.', weight_percent: 15, absolute_weight_percent: 15, rollup_method: 'average', realignment_required: false, realignment_note: null, origin: 'planned', committee_id: null, is_mandatory: false, order: 2 },
  { id: 7, scorecard_id: 2, scorecard_perspective_id: 7, parent_id: null, objective_level_id: 1, code: 'IP1.1', name: 'Faster Licence Issuance', statement: 'Complete verified licence issuance within the 5-day statutory service standard.', weight_percent: 35, absolute_weight_percent: 35, rollup_method: 'sum', realignment_required: false, realignment_note: null, origin: 'planned', committee_id: null, is_mandatory: false, order: 3 },
  { id: 8, scorecard_id: 2, scorecard_perspective_id: 8, parent_id: null, objective_level_id: 1, code: 'LG1.1', name: 'Online Renewal Shift', statement: 'Migrate walk-in renewals to verified online self-service submissions.', weight_percent: 25, absolute_weight_percent: 25, rollup_method: 'average', realignment_required: false, realignment_note: null, origin: 'planned', committee_id: null, is_mandatory: false, order: 4 },

  // Scorecard 3 (Selamawit Individual)
  { id: 9, scorecard_id: 3, scorecard_perspective_id: 9, parent_id: null, objective_level_id: 4, code: 'C1.4', name: 'Zero Unresolved Complaints', statement: 'Provide clear first-time document checklists to every assigned applicant.', weight_percent: 25, absolute_weight_percent: 25, rollup_method: 'average', realignment_required: false, realignment_note: null, origin: 'planned', committee_id: null, is_mandatory: true, order: 1 },
  { id: 10, scorecard_id: 3, scorecard_perspective_id: 10, parent_id: null, objective_level_id: 4, code: 'F1.4', name: 'Verify Fee Receipts', statement: 'Confirm 100% receipt match prior to digital signature routing.', weight_percent: 10, absolute_weight_percent: 10, rollup_method: 'average', realignment_required: false, realignment_note: null, origin: 'planned', committee_id: null, is_mandatory: false, order: 2 },
  { id: 11, scorecard_id: 3, scorecard_perspective_id: 11, parent_id: null, objective_level_id: 4, code: 'IP1.4', name: 'Timely File Examination', statement: 'Examine and clear 320 new licence applications within 5 working days.', weight_percent: 34, absolute_weight_percent: 34, rollup_method: 'sum', realignment_required: false, realignment_note: null, origin: 'planned', committee_id: null, is_mandatory: false, order: 3 },
  { id: 12, scorecard_id: 3, scorecard_perspective_id: 11, parent_id: null, objective_level_id: 4, code: 'IP9', name: 'Tender Committee Duty', statement: 'Complete technical compliance evaluations for assigned Q1-Q2 tenders.', weight_percent: 6, absolute_weight_percent: 6, rollup_method: 'none', realignment_required: false, realignment_note: null, origin: 'committee_work', committee_id: 21, is_mandatory: false, order: 4 },
  { id: 13, scorecard_id: 3, scorecard_perspective_id: 12, parent_id: null, objective_level_id: 4, code: 'LG1.4', name: 'Digital Portal Coaching', statement: 'Guide walk-in traders through online renewal filing and complete 2 skill modules.', weight_percent: 25, absolute_weight_percent: 25, rollup_method: 'average', realignment_required: false, realignment_note: null, origin: 'planned', committee_id: null, is_mandatory: false, order: 5 },

  // Scorecard 4 (Dawit — Submitted with Realignment Notice)
  { id: 14, scorecard_id: 4, scorecard_perspective_id: 13, parent_id: null, objective_level_id: 4, code: 'C1.3', name: 'Seamless Renewal Service', statement: 'Deliver error-free renewal certificates on first review.', weight_percent: 25, absolute_weight_percent: 25, rollup_method: 'average', realignment_required: false, realignment_note: null, origin: 'planned', committee_id: null, is_mandatory: false, order: 1 },
  { id: 15, scorecard_id: 4, scorecard_perspective_id: 14, parent_id: null, objective_level_id: 4, code: 'F1.3', name: 'Zero Fee Exceptions', statement: 'Zero unverified fee waivers across assigned files.', weight_percent: 15, absolute_weight_percent: 15, rollup_method: 'average', realignment_required: false, realignment_note: null, origin: 'planned', committee_id: null, is_mandatory: false, order: 2 },
  { id: 16, scorecard_id: 4, scorecard_perspective_id: 15, parent_id: null, objective_level_id: 4, code: 'IP1.3', name: 'Clear Corporate Files', statement: 'Examine 280 corporate files within the turnaround target.', weight_percent: 35, absolute_weight_percent: 35, rollup_method: 'sum', realignment_required: true, realignment_note: 'The goal above, Faster Licence Issuance, changed its target from 6 days to 5 days.', origin: 'planned', committee_id: null, is_mandatory: false, order: 3 },
  { id: 17, scorecard_id: 4, scorecard_perspective_id: 16, parent_id: null, objective_level_id: 4, code: 'LG1.3', name: 'Lead Portal Clinics', statement: 'Facilitate weekly change-army knowledge sharing sessions.', weight_percent: 25, absolute_weight_percent: 25, rollup_method: 'average', realignment_required: false, realignment_note: null, origin: 'planned', committee_id: null, is_mandatory: false, order: 4 },

  // Scorecard 5 (Rahel Corporate BSC)
  { id: 18, scorecard_id: 5, scorecard_perspective_id: 17, parent_id: null, objective_level_id: 2, code: 'F2', name: 'Faster Monthly Close', statement: 'Close monthly payroll and general ledger reconciliations by working day 5.', weight_percent: 55, absolute_weight_percent: 55, rollup_method: 'average', realignment_required: false, realignment_note: null, origin: 'planned', committee_id: null, is_mandatory: false, order: 1 },
  { id: 19, scorecard_id: 5, scorecard_perspective_id: 19, parent_id: null, objective_level_id: 2, code: 'OP2', name: 'Accurate Tax Filings', statement: 'Zero late statutory filings across HQ and retail branches.', weight_percent: 45, absolute_weight_percent: 45, rollup_method: 'average', realignment_required: false, realignment_note: null, origin: 'planned', committee_id: null, is_mandatory: false, order: 2 },

  // Scorecard 6 (Programme Draft)
  { id: 20, scorecard_id: 6, scorecard_perspective_id: 21, parent_id: null, objective_level_id: null, code: 'OUT-1', name: 'Expand Rural Water', statement: 'Commission solar-powered rural water schemes with trained community committees.', weight_percent: 60, absolute_weight_percent: 60, rollup_method: 'sum', realignment_required: false, realignment_note: null, origin: 'planned', committee_id: null, is_mandatory: true, order: 1 },

  // Scorecard 7 (Planning draft, data on every tab)
  { id: 101, scorecard_id: 7, scorecard_perspective_id: 101, parent_id: null, objective_level_id: 1, code: 'C1', name: 'Improve Planning Service', statement: 'Directorates get clear, timely planning support.', weight_percent: 25, absolute_weight_percent: 25, rollup_method: 'average', realignment_required: false, realignment_note: null, origin: 'planned', committee_id: null, is_mandatory: true, order: 1 },
  { id: 102, scorecard_id: 7, scorecard_perspective_id: 101, parent_id: 101, objective_level_id: 2, code: 'C1.1', name: 'Raise Directorate Satisfaction', statement: 'Directorates rate planning support as useful.', weight_percent: 60, absolute_weight_percent: 15, rollup_method: 'average', realignment_required: false, realignment_note: null, origin: 'planned', committee_id: null, is_mandatory: false, order: 1 },
  { id: 103, scorecard_id: 7, scorecard_perspective_id: 101, parent_id: 101, objective_level_id: 2, code: 'C1.2', name: 'Cut Plan Rework', statement: 'Fewer plans are returned for correction.', weight_percent: 40, absolute_weight_percent: 10, rollup_method: 'average', realignment_required: false, realignment_note: null, origin: 'planned', committee_id: null, is_mandatory: false, order: 2 },
  { id: 104, scorecard_id: 7, scorecard_perspective_id: 102, parent_id: null, objective_level_id: 1, code: 'F1', name: 'Use Budget Well', statement: 'Planning activities stay within the approved budget.', weight_percent: 15, absolute_weight_percent: 15, rollup_method: 'average', realignment_required: false, realignment_note: null, origin: 'planned', committee_id: null, is_mandatory: false, order: 2 },
  { id: 105, scorecard_id: 7, scorecard_perspective_id: 103, parent_id: null, objective_level_id: 1, code: 'IP1', name: 'Strengthen Plan Cycle', statement: 'Plans are prepared and followed up on time.', weight_percent: 35, absolute_weight_percent: 35, rollup_method: 'average', realignment_required: false, realignment_note: null, origin: 'planned', committee_id: null, is_mandatory: false, order: 3 },
  { id: 106, scorecard_id: 7, scorecard_perspective_id: 103, parent_id: 105, objective_level_id: 2, code: 'IP1.1', name: 'Submit Plans On Time', statement: 'Unit plans reach approval by the deadline.', weight_percent: 50, absolute_weight_percent: 17.5, rollup_method: 'average', realignment_required: false, realignment_note: null, origin: 'planned', committee_id: null, is_mandatory: false, order: 1 },
  { id: 107, scorecard_id: 7, scorecard_perspective_id: 103, parent_id: 105, objective_level_id: 2, code: 'IP1.2', name: 'Follow Up Monthly', statement: 'Every directorate gets a monthly follow-up.', weight_percent: 50, absolute_weight_percent: 17.5, rollup_method: 'average', realignment_required: false, realignment_note: null, origin: 'planned', committee_id: null, is_mandatory: false, order: 2 },
  { id: 108, scorecard_id: 7, scorecard_perspective_id: 104, parent_id: null, objective_level_id: 1, code: 'LG1', name: 'Grow Planning Skills', statement: 'Planning staff are trained on the performance system.', weight_percent: 25, absolute_weight_percent: 25, rollup_method: 'average', realignment_required: false, realignment_note: null, origin: 'planned', committee_id: null, is_mandatory: false, order: 4 }
]);

export const scorecardObjectiveLinksStore = ref<ScorecardObjectiveLinkRecord[]>([
  { id: 1, scorecard_objective_id: 5, parent_scorecard_objective_id: 1, alignment: 'influencing', contribution_percent: null, rollup_method: 'average', note: 'Licensing front-desk satisfaction drives 45% of bureau citizen survey respondents.' },
  { id: 2, scorecard_objective_id: 7, parent_scorecard_objective_id: 3, alignment: 'identical', contribution_percent: 100, rollup_method: 'average', note: 'Direct cascade of statutory 5-day turnaround mandate.' },
  { id: 3, scorecard_objective_id: 8, parent_scorecard_objective_id: 4, alignment: 'contributory', contribution_percent: 60, rollup_method: 'average', note: 'Licensing accounts for 60% of e-portal transaction volume.' },
  { id: 4, scorecard_objective_id: 11, parent_scorecard_objective_id: 7, alignment: 'contributory', contribution_percent: 25, rollup_method: 'sum', note: 'Selamawit carries 25% (320 of 1,280 files) of Team 1 H1 intake.' },
  { id: 5, scorecard_objective_id: 16, parent_scorecard_objective_id: 7, alignment: 'contributory', contribution_percent: 25, rollup_method: 'sum', note: 'Dawit carries complex corporate licence files.' },
  // Draft scorecard SC-2018EC-0060
  { id: 101, scorecard_objective_id: 101, parent_scorecard_objective_id: 1, alignment: 'influencing', contribution_percent: null, rollup_method: 'average', note: null },
  { id: 102, scorecard_objective_id: 104, parent_scorecard_objective_id: 2, alignment: 'contributory', contribution_percent: 20, rollup_method: 'average', note: null }
]);

const scorecardMeasureSeed: ScorecardMeasureRecord[] = [
  // Org Scorecard 1
  { id: 1, scorecard_objective_id: 1, measure_id: 1, name: 'Citizen Satisfaction', description: 'Weighted citizen wing and service window survey score.', unit: 'percent', polarity: 'higher_is_better', scoring_method: 'capped_linear', frequency: 'half_yearly', parent_scorecard_measure_id: null, weight_percent: 100, baseline_value: 62, target_operator: 'at_least', target_value: 75, threshold_value: 65, stretch_value: 85, target_text: null, rollup_relation: 'cascaded', excluded_from_rollup: false, requires_evidence: true, is_bonus: false, remark: 'Independent survey report attached at H1/H2.', order: 1 },
  { id: 2, scorecard_objective_id: 2, measure_id: null, name: 'Fee Audit Rate', description: 'Share of audited fee batches with zero discrepancy.', unit: 'percent', polarity: 'higher_is_better', scoring_method: 'linear', frequency: 'quarterly', parent_scorecard_measure_id: null, weight_percent: 100, baseline_value: 94, target_operator: 'at_least', target_value: 99, threshold_value: null, stretch_value: 100, target_text: null, rollup_relation: 'cascaded', excluded_from_rollup: false, requires_evidence: true, is_bonus: false, remark: null, order: 1 },
  { id: 3, scorecard_objective_id: 3, measure_id: 2, name: 'Licence Turnaround', description: 'Mean working days from complete filing to certificate release.', unit: 'days', polarity: 'lower_is_better', scoring_method: 'capped_linear', frequency: 'monthly', parent_scorecard_measure_id: null, weight_percent: 100, baseline_value: 9, target_operator: 'at_most', target_value: 5, threshold_value: 7, stretch_value: 4, target_text: null, rollup_relation: 'cascaded', excluded_from_rollup: false, requires_evidence: true, is_bonus: false, remark: 'Pulled from e-licensing timestamp log.', order: 1 },
  { id: 4, scorecard_objective_id: 4, measure_id: 8, name: 'Portal Adoption Rate', description: 'Percentage of renewals submitted via online self-service.', unit: 'percent', polarity: 'higher_is_better', scoring_method: 'linear', frequency: 'quarterly', parent_scorecard_measure_id: null, weight_percent: 100, baseline_value: 38, target_operator: 'at_least', target_value: 70, threshold_value: 50, stretch_value: 80, target_text: null, rollup_relation: 'cascaded', excluded_from_rollup: false, requires_evidence: false, is_bonus: false, remark: null, order: 1 },

  // Unit Scorecard 2
  { id: 5, scorecard_objective_id: 5, measure_id: 1, name: 'Applicant Satisfaction', description: 'Exit survey satisfaction score for licensing applicants.', unit: 'percent', polarity: 'higher_is_better', scoring_method: 'capped_linear', frequency: 'quarterly', parent_scorecard_measure_id: 1, weight_percent: 100, baseline_value: 64, target_operator: 'at_least', target_value: 78, threshold_value: 68, stretch_value: 88, target_text: null, rollup_relation: 'contributing', excluded_from_rollup: false, requires_evidence: true, is_bonus: false, remark: null, order: 1 },
  { id: 6, scorecard_objective_id: 6, measure_id: null, name: 'Daily Fee Reconciliation', description: 'Share of working days reconciled by 17:00.', unit: 'percent', polarity: 'higher_is_better', scoring_method: 'linear', frequency: 'monthly', parent_scorecard_measure_id: 2, weight_percent: 100, baseline_value: 90, target_operator: 'at_least', target_value: 98, threshold_value: null, stretch_value: 100, target_text: null, rollup_relation: 'contributing', excluded_from_rollup: false, requires_evidence: false, is_bonus: false, remark: null, order: 1 },
  { id: 7, scorecard_objective_id: 7, measure_id: 2, name: 'Licence Turnaround', description: 'Mean working days across all licensing teams.', unit: 'days', polarity: 'lower_is_better', scoring_method: 'capped_linear', frequency: 'monthly', parent_scorecard_measure_id: 3, weight_percent: 60, baseline_value: 9, target_operator: 'at_most', target_value: 5, threshold_value: 7, stretch_value: 4, target_text: null, rollup_relation: 'cascaded', excluded_from_rollup: false, requires_evidence: true, is_bonus: false, remark: null, order: 1 },
  { id: 8, scorecard_objective_id: 7, measure_id: 6, name: 'Verified Licence Files', description: 'Total verified new trade licence files in budget year.', unit: 'number', polarity: 'higher_is_better', scoring_method: 'capped_linear', frequency: 'monthly', parent_scorecard_measure_id: null, weight_percent: 40, baseline_value: 2100, target_operator: 'at_least', target_value: 2560, threshold_value: 2200, stretch_value: 2800, target_text: null, rollup_relation: 'contributing', excluded_from_rollup: false, requires_evidence: true, is_bonus: false, remark: 'Split across Teams 1 and 2.', order: 2 },
  { id: 9, scorecard_objective_id: 8, measure_id: 8, name: 'Portal Adoption Rate', description: 'Online share of commercial licence renewals.', unit: 'percent', polarity: 'higher_is_better', scoring_method: 'linear', frequency: 'quarterly', parent_scorecard_measure_id: 4, weight_percent: 100, baseline_value: 40, target_operator: 'at_least', target_value: 72, threshold_value: 55, stretch_value: 82, target_text: null, rollup_relation: 'cascaded', excluded_from_rollup: false, requires_evidence: false, is_bonus: false, remark: null, order: 1 },

  // Individual Scorecard 3 (Selamawit)
  { id: 10, scorecard_objective_id: 9, measure_id: null, name: 'Justified Complaints', description: 'Verified applicant complaints upheld by process leader.', unit: 'number', polarity: 'lower_is_better', scoring_method: 'banded_level', frequency: 'monthly', parent_scorecard_measure_id: 5, weight_percent: 100, baseline_value: 3, target_operator: 'at_most', target_value: 0, threshold_value: 2, stretch_value: 0, target_text: null, rollup_relation: 'supporting', excluded_from_rollup: true, requires_evidence: false, is_bonus: false, remark: 'Graded on 4-level standard scale.', order: 1 },
  { id: 11, scorecard_objective_id: 10, measure_id: null, name: 'Receipt Match Rate', description: 'Percentage of released files with verified payment receipt.', unit: 'percent', polarity: 'higher_is_better', scoring_method: 'exact_target', frequency: 'monthly', parent_scorecard_measure_id: 6, weight_percent: 100, baseline_value: 99, target_operator: 'at_least', target_value: 100, threshold_value: 98, stretch_value: 100, target_text: null, rollup_relation: 'contributing', excluded_from_rollup: false, requires_evidence: true, is_bonus: false, remark: null, order: 1 },
  { id: 12, scorecard_objective_id: 11, measure_id: 2, name: 'Examiner Turnaround', description: 'Average days to examine assigned new-licence files.', unit: 'days', polarity: 'lower_is_better', scoring_method: 'capped_linear', frequency: 'monthly', parent_scorecard_measure_id: 7, weight_percent: 55, baseline_value: 8.5, target_operator: 'at_most', target_value: 5, threshold_value: 6.5, stretch_value: 4, target_text: null, rollup_relation: 'cascaded', excluded_from_rollup: false, requires_evidence: true, is_bonus: false, remark: null, order: 1 },
  { id: 13, scorecard_objective_id: 11, measure_id: 6, name: 'Verified Licence Files', description: 'H1 quota of verified new trade licence files.', unit: 'number', polarity: 'higher_is_better', scoring_method: 'capped_linear', frequency: 'monthly', parent_scorecard_measure_id: 8, weight_percent: 45, baseline_value: 270, target_operator: 'at_least', target_value: 320, threshold_value: 280, stretch_value: 350, target_text: null, rollup_relation: 'cascaded', excluded_from_rollup: false, requires_evidence: true, is_bonus: false, remark: 'Q1: 150 files, Q2: 170 files.', order: 2 },
  { id: 14, scorecard_objective_id: 12, measure_id: null, name: 'On-Time Tender Reviews', description: 'Share of tender evaluation sittings completed on schedule.', unit: 'percent', polarity: 'higher_is_better', scoring_method: 'linear', frequency: 'quarterly', parent_scorecard_measure_id: null, weight_percent: 100, baseline_value: 100, target_operator: 'at_least', target_value: 100, threshold_value: 90, stretch_value: 100, target_text: null, rollup_relation: 'supporting', excluded_from_rollup: true, requires_evidence: true, is_bonus: false, remark: 'Rated by Tender Committee Chair.', order: 1 },
  { id: 15, scorecard_objective_id: 13, measure_id: null, name: 'Assisted Online Filings', description: 'Traders onboarded onto self-service e-licensing portal.', unit: 'number', polarity: 'higher_is_better', scoring_method: 'linear', frequency: 'monthly', parent_scorecard_measure_id: 9, weight_percent: 100, baseline_value: 60, target_operator: 'at_least', target_value: 120, threshold_value: 90, stretch_value: 140, target_text: null, rollup_relation: 'contributing', excluded_from_rollup: false, requires_evidence: false, is_bonus: false, remark: null, order: 1 },

  // Individual Scorecard 4 (Dawit — Submitted)
  { id: 16, scorecard_objective_id: 14, measure_id: null, name: 'Certificate Accuracy', description: 'Corporate renewal certificates issued with zero correction.', unit: 'percent', polarity: 'higher_is_better', scoring_method: 'capped_linear', frequency: 'monthly', parent_scorecard_measure_id: 5, weight_percent: 100, baseline_value: 95, target_operator: 'at_least', target_value: 98, threshold_value: 95, stretch_value: 100, target_text: null, rollup_relation: 'contributing', excluded_from_rollup: false, requires_evidence: false, is_bonus: false, remark: null, order: 1 },
  { id: 17, scorecard_objective_id: 15, measure_id: null, name: 'Fee Exception Count', description: 'Audit exceptions on corporate renewal assessments.', unit: 'number', polarity: 'lower_is_better', scoring_method: 'exact_target', frequency: 'monthly', parent_scorecard_measure_id: 6, weight_percent: 100, baseline_value: 1, target_operator: 'at_most', target_value: 0, threshold_value: 1, stretch_value: 0, target_text: null, rollup_relation: 'contributing', excluded_from_rollup: false, requires_evidence: true, is_bonus: false, remark: null, order: 1 },
  { id: 18, scorecard_objective_id: 16, measure_id: 2, name: 'Corporate File Turnaround', description: 'Mean working days for complex corporate licence files.', unit: 'days', polarity: 'lower_is_better', scoring_method: 'capped_linear', frequency: 'monthly', parent_scorecard_measure_id: 7, weight_percent: 100, baseline_value: 7.5, target_operator: 'at_most', target_value: 4.5, threshold_value: 6, stretch_value: 3.5, target_text: null, rollup_relation: 'cascaded', excluded_from_rollup: false, requires_evidence: true, is_bonus: false, remark: 'Updated to 4.5 days in v2.', order: 1 },
  { id: 19, scorecard_objective_id: 17, measure_id: null, name: 'Peer Portal Clinics', description: 'Weekly 1-to-5 coaching sessions facilitated.', unit: 'number', polarity: 'higher_is_better', scoring_method: 'linear', frequency: 'monthly', parent_scorecard_measure_id: null, weight_percent: 100, baseline_value: 12, target_operator: 'at_least', target_value: 20, threshold_value: 16, stretch_value: 24, target_text: null, rollup_relation: 'supporting', excluded_from_rollup: true, requires_evidence: true, is_bonus: false, remark: null, order: 1 },

  // Scorecard 5 (Rahel Corporate BSC)
  { id: 20, scorecard_objective_id: 18, measure_id: 7, name: 'Monthly Close Days', description: 'Working days from month-end to signed trial balance.', unit: 'days', polarity: 'lower_is_better', scoring_method: 'tiered', frequency: 'monthly', parent_scorecard_measure_id: null, weight_percent: 100, baseline_value: 9, target_operator: 'at_most', target_value: 5, threshold_value: 7, stretch_value: 4, target_text: null, rollup_relation: 'cascaded', excluded_from_rollup: false, requires_evidence: true, is_bonus: false, remark: 'Stretch agreed at 4 days.', order: 1 },
  { id: 21, scorecard_objective_id: 19, measure_id: null, name: 'On-Time Tax Filings', description: 'Percentage of monthly ERCA & POESSA filings submitted before deadline.', unit: 'percent', polarity: 'higher_is_better', scoring_method: 'exact_target', frequency: 'monthly', parent_scorecard_measure_id: null, weight_percent: 100, baseline_value: 98, target_operator: 'at_least', target_value: 100, threshold_value: 96, stretch_value: 100, target_text: null, rollup_relation: 'cascaded', excluded_from_rollup: false, requires_evidence: true, is_bonus: false, remark: null, order: 1 },

  // Scorecard 6 (Programme Draft — intentionally 60% incomplete draft per Rule 7!)
  { id: 22, scorecard_objective_id: 20, measure_id: 9, name: 'Water Points Built', description: 'Solar boreholes tested and handed over to WASH committees.', unit: 'number', polarity: 'higher_is_better', scoring_method: 'linear', frequency: 'quarterly', parent_scorecard_measure_id: null, weight_percent: 100, baseline_value: 14, target_operator: 'at_least', target_value: 32, threshold_value: 24, stretch_value: 38, target_text: null, rollup_relation: 'cascaded', excluded_from_rollup: false, requires_evidence: true, is_bonus: false, remark: 'Remaining 40% output indicators in draft.', order: 1 },

  // Scorecard 7 (Planning draft, data on every tab)
  { id: 101, scorecard_objective_id: 102, measure_id: null, name: 'Satisfaction Score', description: 'Average rating from directorate survey.', unit: 'percent', polarity: 'higher_is_better', scoring_method: 'capped_linear', frequency: 'quarterly', parent_scorecard_measure_id: null, weight_percent: 100, baseline_value: 68, target_operator: 'at_least', target_value: 80, threshold_value: 70, stretch_value: 90, target_text: null, rollup_relation: 'contributing', excluded_from_rollup: false, requires_evidence: true, is_bonus: false, remark: null, order: 1 },
  { id: 102, scorecard_objective_id: 103, measure_id: null, name: 'Returned Plans', description: 'Plans sent back for correction.', unit: 'number', polarity: 'lower_is_better', scoring_method: 'banded_level', frequency: 'quarterly', parent_scorecard_measure_id: null, weight_percent: 100, baseline_value: 6, target_operator: 'at_most', target_value: 1, threshold_value: 3, stretch_value: 0, target_text: null, rollup_relation: 'contributing', excluded_from_rollup: false, requires_evidence: true, is_bonus: false, remark: null, order: 1 },
  { id: 103, scorecard_objective_id: 104, measure_id: null, name: 'Budget Utilisation', description: 'Share of the planning budget used as planned.', unit: 'percent', polarity: 'higher_is_better', scoring_method: 'linear', frequency: 'quarterly', parent_scorecard_measure_id: null, weight_percent: 100, baseline_value: 86, target_operator: 'at_least', target_value: 95, threshold_value: 88, stretch_value: 100, target_text: null, rollup_relation: 'contributing', excluded_from_rollup: false, requires_evidence: true, is_bonus: false, remark: null, order: 1 },
  { id: 104, scorecard_objective_id: 106, measure_id: null, name: 'On-Time Submissions', description: 'Unit plans submitted by the deadline.', unit: 'percent', polarity: 'higher_is_better', scoring_method: 'capped_linear', frequency: 'quarterly', parent_scorecard_measure_id: null, weight_percent: 100, baseline_value: 75, target_operator: 'at_least', target_value: 95, threshold_value: 85, stretch_value: 100, target_text: null, rollup_relation: 'contributing', excluded_from_rollup: false, requires_evidence: true, is_bonus: false, remark: null, order: 1 },
  { id: 105, scorecard_objective_id: 107, measure_id: null, name: 'Follow-Up Visits', description: 'Monthly follow-ups completed.', unit: 'number', polarity: 'higher_is_better', scoring_method: 'linear', frequency: 'monthly', parent_scorecard_measure_id: null, weight_percent: 100, baseline_value: 70, target_operator: 'at_least', target_value: 108, threshold_value: 90, stretch_value: 120, target_text: null, rollup_relation: 'contributing', excluded_from_rollup: false, requires_evidence: true, is_bonus: false, remark: null, order: 1 },
  { id: 106, scorecard_objective_id: 108, measure_id: null, name: 'Staff Trained', description: 'Planning staff who finished system training.', unit: 'percent', polarity: 'higher_is_better', scoring_method: 'linear', frequency: 'quarterly', parent_scorecard_measure_id: null, weight_percent: 100, baseline_value: 40, target_operator: 'at_least', target_value: 90, threshold_value: 70, stretch_value: 100, target_text: null, rollup_relation: 'contributing', excluded_from_rollup: false, requires_evidence: true, is_bonus: false, remark: null, order: 1 }
];

const measureOwnValues = (measureId: number | null) => {
  const m = measureId === null ? undefined : measuresStore.value.find((x) => x.id === measureId);
  return (
    m && {
      unit: m.unit,
      polarity: m.polarity,
      scoring_method: m.scoring_method,
      frequency: m.frequency,
      aggregation: m.aggregation,
      currency_id: m.currency,
      rating_scale_id: m.rating_scale_id,
      range_min: m.range_min,
      range_max: m.range_max
    }
  );
};

/** Polarity already says how a target reads, so the operator is only saved when it differs. */
export const operatorFromPolarity = (polarity: MeasurePolarity | ''): TargetOperator | null =>
  polarity === 'within_range' ? null : polarity === 'lower_is_better' ? 'at_most' : 'at_least';

/** Keeps only what the scorecard changed; everything equal to the picked measure is left null. */
export function toStoredScorecardMeasure(row: ScorecardMeasureRecord): StoredScorecardMeasure {
  const own = measureOwnValues(row.measure_id);
  const stored: Record<string, unknown> = { ...row };
  if (row.target_operator === operatorFromPolarity(row.polarity)) stored.target_operator = null;
  if (!own) return stored as unknown as StoredScorecardMeasure;
  (Object.keys(own) as InheritedMeasureKey[]).forEach((key) => {
    if ((row[key] ?? null) === (own[key] ?? null)) stored[key] = null;
  });
  // Changing these would make it a different measure, so a scorecard never overrides them
  stored.unit = null;
  stored.polarity = null;
  return stored as unknown as StoredScorecardMeasure;
}

/** A scorecard may add proof to a shared measure, never drop it. */
export const measureRequiresEvidence = (measureId: number | null): boolean =>
  measureId !== null && Boolean(measuresStore.value.find((m) => m.id === measureId)?.requires_evidence);

function resolveScorecardMeasure(row: StoredScorecardMeasure): ScorecardMeasureRecord {
  const own = measureOwnValues(row.measure_id);
  const target_operator =
    row.target_operator ?? operatorFromPolarity(own?.polarity ?? row.polarity ?? '');
  if (!own) return { ...row, target_operator } as ScorecardMeasureRecord;
  const resolved: Record<string, unknown> = {
    ...row,
    target_operator,
    requires_evidence: row.requires_evidence || measureRequiresEvidence(row.measure_id)
  };
  (Object.keys(own) as InheritedMeasureKey[]).forEach((key) => {
    resolved[key] = row[key] ?? own[key];
  });
  if (resolved.scoring_method !== 'qualitative') resolved.rating_scale_id = row.rating_scale_id ?? null;
  return resolved as unknown as ScorecardMeasureRecord;
}

/** The saved rows. Write here; read `scorecardMeasuresStore`. */
export const scorecardMeasureRowsStore = ref<StoredScorecardMeasure[]>(
  scorecardMeasureSeed.map(toStoredScorecardMeasure)
);

/** Every scorecard measure with its blanks filled from the picked measure. Read-only. */
export const scorecardMeasuresStore = computed<ScorecardMeasureRecord[]>(() =>
  scorecardMeasureRowsStore.value.map(resolveScorecardMeasure)
);

/** True while any scorecard still reads its definition from this measure. */
export const isMeasureOnScorecard = (measureId: number): boolean =>
  scorecardMeasureRowsStore.value.some((m) => m.measure_id === measureId);

export const scorecardMeasureTargetsStore = ref<ScorecardMeasureTargetRecord[]>([
  { id: 1, scorecard_measure_id: 13, bucket: 'quarter', bucket_start: '2026-07-08', bucket_end: '2026-10-10', target_value: 150, is_cumulative: false },
  { id: 2, scorecard_measure_id: 13, bucket: 'quarter', bucket_start: '2026-10-11', bucket_end: '2027-01-07', target_value: 170, is_cumulative: false },
  { id: 3, scorecard_measure_id: 13, bucket: 'month', bucket_start: '2026-07-08', bucket_end: '2026-08-06', target_value: 48, is_cumulative: false },
  { id: 4, scorecard_measure_id: 13, bucket: 'month', bucket_start: '2026-08-07', bucket_end: '2026-09-05', target_value: 52, is_cumulative: false },
  { id: 5, scorecard_measure_id: 7, bucket: 'quarter', bucket_start: '2026-07-08', bucket_end: '2026-10-10', target_value: 6, is_cumulative: false },
  { id: 6, scorecard_measure_id: 7, bucket: 'quarter', bucket_start: '2026-10-11', bucket_end: '2027-01-07', target_value: 5, is_cumulative: false },
  { id: 7, scorecard_measure_id: 3, bucket: 'half_year', bucket_start: '2026-07-08', bucket_end: '2027-01-07', target_value: 5.5, is_cumulative: false },
  { id: 8, scorecard_measure_id: 3, bucket: 'half_year', bucket_start: '2027-01-08', bucket_end: '2027-07-07', target_value: 5, is_cumulative: false },

  // Scorecard 7 (Planning draft, data on every tab)
  { id: 101, scorecard_measure_id: 104, bucket: 'quarter', bucket_start: '2026-07-08', bucket_end: '2026-10-10', target_value: 80, is_cumulative: false },
  { id: 102, scorecard_measure_id: 104, bucket: 'quarter', bucket_start: '2026-10-11', bucket_end: '2027-01-07', target_value: 85, is_cumulative: false },
  { id: 103, scorecard_measure_id: 104, bucket: 'quarter', bucket_start: '2027-01-08', bucket_end: '2027-04-08', target_value: 90, is_cumulative: false },
  { id: 104, scorecard_measure_id: 104, bucket: 'quarter', bucket_start: '2027-04-09', bucket_end: '2027-07-07', target_value: 95, is_cumulative: false }
]);

export const scorecardMeasureStandardsStore = ref<ScorecardMeasureStandardRecord[]>([
  { id: 1, scorecard_measure_id: 10, level_label: 'Level 4', level_points: 4, min_value: 0, max_value: 0, standard_text: 'Zero justified applicant complaints', order: 1 },
  { id: 2, scorecard_measure_id: 10, level_label: 'Level 3', level_points: 3, min_value: 1, max_value: 2, standard_text: '1 to 2 minor complaints resolved within 24 hours', order: 2 },
  { id: 3, scorecard_measure_id: 10, level_label: 'Level 2', level_points: 2, min_value: 3, max_value: 5, standard_text: '3 to 5 complaints requiring supervisor intervention', order: 3 },
  { id: 4, scorecard_measure_id: 10, level_label: 'Level 1', level_points: 1, min_value: 6, max_value: null, standard_text: '6 or more justified complaints', order: 4 },

  // Scorecard 7 (Planning draft, data on every tab)
  { id: 101, scorecard_measure_id: 102, level_label: 'Level 4', level_points: 4, min_value: 0, max_value: 1, standard_text: 'At most one plan returned', order: 1 },
  { id: 102, scorecard_measure_id: 102, level_label: 'Level 3', level_points: 3, min_value: 2, max_value: 3, standard_text: 'Two or three plans returned', order: 2 },
  { id: 103, scorecard_measure_id: 102, level_label: 'Level 2', level_points: 2, min_value: 4, max_value: 5, standard_text: 'Four or five plans returned', order: 3 },
  { id: 104, scorecard_measure_id: 102, level_label: 'Level 1', level_points: 1, min_value: 6, max_value: null, standard_text: 'Six or more plans returned', order: 4 }
]);

export const scorecardMeasureRollupSourcesStore = ref<ScorecardMeasureRollupSourceRecord[]>([
  { id: 1, parent_scorecard_measure_id: 3, source_scorecard_measure_id: 7, bucket: 'half_year', bucket_start: '2026-07-08', rollup_method: 'average', contribution_percent: 100, source_value: 5.2, contributed_value: 5.2, computed_at: '2026-12-08' },
  { id: 2, parent_scorecard_measure_id: 8, source_scorecard_measure_id: 13, bucket: 'quarter', bucket_start: '2026-07-08', rollup_method: 'sum', contribution_percent: 100, source_value: 158, contributed_value: 158, computed_at: '2026-10-12' },
  { id: 3, parent_scorecard_measure_id: 7, source_scorecard_measure_id: 12, bucket: 'quarter', bucket_start: '2026-07-08', rollup_method: 'average', contribution_percent: 50, source_value: 4.8, contributed_value: 2.4, computed_at: '2026-10-12' },
  { id: 4, parent_scorecard_measure_id: 7, source_scorecard_measure_id: 18, bucket: 'quarter', bucket_start: '2026-07-08', rollup_method: 'average', contribution_percent: 50, source_value: 5.6, contributed_value: 2.8, computed_at: '2026-10-12' }
]);

export const scorecardMeasureAssignmentsStore = ref<ScorecardMeasureAssignmentRecord[]>([
  { id: 1, scorecard_measure_id: 3, organization_unit_id: 51, job_position_id: null, employee_id: null, contribution_percent: 70, target_value: 5, assignment_state: 'approved', approved_at: '2026-07-16', note: 'Primary licensing intake unit.', cascaded_scorecard_measure_id: 7 },
  { id: 2, scorecard_measure_id: 3, organization_unit_id: 52, job_position_id: null, employee_id: null, contribution_percent: 30, target_value: 5, assignment_state: 'approved', approved_at: '2026-07-16', note: 'Pre-licence site inspection turnaround.', cascaded_scorecard_measure_id: null },
  { id: 3, scorecard_measure_id: 8, organization_unit_id: null, job_position_id: null, employee_id: 204, contribution_percent: 25, target_value: 320, assignment_state: 'approved', approved_at: '2026-07-19', note: 'H1 individual file quota.', cascaded_scorecard_measure_id: 13 },
  { id: 4, scorecard_measure_id: 8, organization_unit_id: null, job_position_id: null, employee_id: 203, contribution_percent: 25, target_value: 280, assignment_state: 'proposed', approved_at: null, note: 'Pending v2 target review.', cascaded_scorecard_measure_id: 18 },
  { id: 5, scorecard_measure_id: 4, organization_unit_id: 51, job_position_id: null, employee_id: null, contribution_percent: 60, target_value: 72, assignment_state: 'approved', approved_at: '2026-07-16', note: 'Commercial online renewals target.', cascaded_scorecard_measure_id: 9 },
  { id: 6, scorecard_measure_id: 8, organization_unit_id: 52, job_position_id: null, employee_id: null, contribution_percent: 50, target_value: 1280, assignment_state: 'approved', approved_at: '2026-07-19', note: 'Files that need a site inspection.', cascaded_scorecard_measure_id: null }
]);

export const scorecardApprovalsStore = ref<ScorecardApprovalRecord[]>([
  // Scorecard 1
  { id: 1, scorecard_id: 1, step_order: 1, step_name: 'Technical Review', approver_name: 'Tigist Alemu', approver_role: 'Planning Coordinator', approval_state: 'approved', approved_at: '2026-07-16', remarks: 'All 4 perspective weights within Directive 404 ranges.' },
  { id: 2, scorecard_id: 1, step_order: 2, step_name: 'Committee Approval', approver_name: 'Girma Bekele', approver_role: 'Bureau Head', approval_state: 'approved', approved_at: '2026-07-18', remarks: 'Approved by management committee sitting #02.' },
  // Scorecard 2
  { id: 3, scorecard_id: 2, step_order: 1, step_name: 'Alignment Check', approver_name: 'Cascading Committee', approver_role: 'Cascading Mandate', approval_state: 'approved', approved_at: '2026-07-19', remarks: '100% parent objective coverage verified.' },
  { id: 4, scorecard_id: 2, step_order: 2, step_name: 'Executive Approval', approver_name: 'Girma Bekele', approver_role: 'Bureau Head', approval_state: 'approved', approved_at: '2026-07-20', remarks: 'Approved for H1/H2 execution.' },
  // Scorecard 3
  { id: 5, scorecard_id: 3, step_order: 1, step_name: 'Supervisor Approval', approver_name: 'Tigist Alemu', approver_role: 'Licensing Director', approval_state: 'approved', approved_at: '2026-07-21', remarks: 'Adequate against Senior Examiner job description.' },
  // Scorecard 4 (Submitted — Pending Supervisor Decision!)
  { id: 6, scorecard_id: 4, step_order: 1, step_name: 'Team Check', approver_name: 'Dawit Teshome', approver_role: 'Licensing Team 1', approval_state: 'approved', approved_at: '2026-12-09', remarks: 'Reviewed in weekly 1-to-5 planning sitting.' },
  { id: 7, scorecard_id: 4, step_order: 2, step_name: 'Supervisor Approval', approver_name: 'Tigist Alemu', approver_role: 'Licensing Director', approval_state: 'pending', approved_at: null, remarks: null },
  // Scorecard 5
  { id: 8, scorecard_id: 5, step_order: 1, step_name: 'Director Approval', approver_name: 'Marta Tadesse', approver_role: 'Finance Director', approval_state: 'approved', approved_at: '2026-08-02', remarks: 'Stretch target on F09 close cycle agreed.' }
]);

// ─── Derived Getters ─────────────────────────────────────────────────────────

export function getScorecardPerspectives(scorecardId: number) {
  return scorecardPerspectivesStore.value
    .filter((p) => p.scorecard_id === scorecardId)
    .sort((a, b) => a.order - b.order);
}

export function getScorecardObjectives(scorecardId: number) {
  return scorecardObjectivesStore.value
    .filter((o) => o.scorecard_id === scorecardId)
    .sort((a, b) => a.order - b.order);
}

export function getScorecardMeasures(scorecardId: number) {
  const objIds = new Set(getScorecardObjectives(scorecardId).map((o) => o.id));
  return scorecardMeasuresStore.value.filter((m) => objIds.has(m.scorecard_objective_id));
}

/** Top-level objectives only: child weights are shares of their parent and total 100 on their own. */
export function getScorecardTotalWeight(scorecardId: number): number {
  const objs = getScorecardObjectives(scorecardId).filter((o) => o.parent_id === null);
  return Number(objs.reduce((sum, o) => sum + Number(o.weight_percent || 0), 0).toFixed(2));
}

/** A perspective's weight must stay inside the range its framework allows. */
export function getPerspectiveRangeError(
  perspectiveId: number,
  weight: number | string | null | undefined
): string | undefined {
  if (weight === '' || weight === null || weight === undefined) return undefined;
  const ref = getPerspectiveRefById(perspectiveId);
  if (!ref) return undefined;
  const value = Number(weight);
  const tooLow = ref.min_weight_percent !== null && value < ref.min_weight_percent;
  const tooHigh = ref.max_weight_percent !== null && value > ref.max_weight_percent;
  if (!tooLow && !tooHigh) return undefined;
  return `${ref.name} allows ${ref.min_weight_percent ?? 0}% to ${ref.max_weight_percent ?? 100}%`;
}

export function hasScorecardRealignmentFlag(scorecardId: number): boolean {
  return getScorecardObjectives(scorecardId).some((o) => o.realignment_required);
}

export function generateScorecardCode(periodId: number): string {
  const period = getPeriodRefById(periodId);
  const tag = period ? period.code.replace(/^PP-/, '') : '2026';
  // Highest number in use + 1: counting records would repeat a code after a delete.
  const highest = scorecardsStore.value.reduce(
    (max, card) => Math.max(max, Number(card.code.split('-').pop()) || 0),
    42
  );
  return `SC-${tag}-${String(highest + 1).padStart(4, '0')}`;
}

// ─── Lifecycle protection ────────────────────────────────────────────────────

/** Only a draft or returned plan is edited directly; a locked plan changes through a new version. */
export function isScorecardEditable(state: ScorecardState): boolean {
  return state === 'draft' || state === 'returned';
}

export function findNewerVersion(card: ScorecardRecord): ScorecardRecord | undefined {
  return scorecardsStore.value.find(
    (s) => s.revised_from_id === card.id && s.scorecard_state !== 'cancelled'
  );
}

/** A returned plan is superseded once its replacement is submitted. */
export function retireReturnedVersion(card: ScorecardRecord) {
  const previous = scorecardsStore.value.find((s) => s.id === card.revised_from_id);
  if (previous?.scorecard_state === 'returned') previous.scorecard_state = 'closed';
}

/** The live plan stays in effect until its replacement is locked. */
export function closeReplacedVersion(card: ScorecardRecord) {
  const previous = scorecardsStore.value.find((s) => s.id === card.revised_from_id);
  if (previous && previous.scorecard_state !== 'cancelled') previous.scorecard_state = 'closed';
}

/** Status changes a user may make by hand. Approval, agreement and lock happen on the plan itself. */
export const SCORECARD_MANUAL_TRANSITIONS: Record<ScorecardState, ScorecardState[]> = {
  draft: ['cancelled'],
  submitted: ['cancelled'],
  reviewed: ['cancelled'],
  returned: ['cancelled'],
  approved: ['cancelled'],
  agreed: ['cancelled'],
  locked: ['evaluated'],
  in_progress: ['evaluated'],
  evaluated: ['closed'],
  closed: [],
  cancelled: []
};

export const SCORECARD_WORKFLOW_NEXT: Partial<Record<ScorecardState, ScorecardState>> = {
  draft: 'submitted',
  submitted: 'approved',
  reviewed: 'approved',
  approved: 'agreed',
  agreed: 'in_progress'
};

type ChildStore = { value: Array<{ id: number }> };

function copyRows(store: ChildStore, key: string, idMap: Map<number, number>) {
  let next = Math.max(0, ...store.value.map((r) => r.id)) + 1;
  const copies = store.value
    .filter((r) => idMap.has((r as any)[key]))
    .map((r) => ({ ...r, id: next++, [key]: idMap.get((r as any)[key]) }));
  store.value.push(...copies);
}

/** A new version keeps the targets, standards, assignments and links of the rows it carries over. */
export function carryOverScorecardChildren(
  objectiveIds: Map<number, number>,
  measureIds: Map<number, number>
) {
  copyRows(scorecardObjectiveLinksStore, 'scorecard_objective_id', objectiveIds);
  copyRows(scorecardMeasureTargetsStore, 'scorecard_measure_id', measureIds);
  copyRows(scorecardMeasureStandardsStore, 'scorecard_measure_id', measureIds);
  copyRows(scorecardMeasureAssignmentsStore, 'scorecard_measure_id', measureIds);
}

/** Removing an objective or measure removes what hangs off it. */
export function removeScorecardChildren(objectiveIds: Set<number>, measureIds: Set<number>) {
  scorecardObjectiveLinksStore.value = scorecardObjectiveLinksStore.value.filter(
    (l) =>
      !objectiveIds.has(l.scorecard_objective_id) &&
      !objectiveIds.has(l.parent_scorecard_objective_id)
  );
  scorecardMeasureTargetsStore.value = scorecardMeasureTargetsStore.value.filter(
    (r) => !measureIds.has(r.scorecard_measure_id)
  );
  scorecardMeasureStandardsStore.value = scorecardMeasureStandardsStore.value.filter(
    (r) => !measureIds.has(r.scorecard_measure_id)
  );
  scorecardMeasureAssignmentsStore.value = scorecardMeasureAssignmentsStore.value.filter(
    (r) => !measureIds.has(r.scorecard_measure_id)
  );
  scorecardMeasureRollupSourcesStore.value = scorecardMeasureRollupSourcesStore.value.filter(
    (r) =>
      !measureIds.has(r.parent_scorecard_measure_id) &&
      !measureIds.has(r.source_scorecard_measure_id)
  );
}

// ─── One plan per period, level and subject ──────────────────────────────────

const SUBJECT_COLUMN: Partial<Record<ScorecardSubjectType, keyof ScorecardRecord>> = {
  organization_unit: 'organization_unit_id',
  employee: 'employee_id',
  team: 'performance_team_id',
  committee: 'committee_id',
  initiative: 'strategic_initiative_id',
  strategic_theme: 'strategic_theme_id'
};

/** Every saved version for the same window, level and subject, whatever its status. */
export function findScorecardsForSubject(
  periodId: number,
  levelId: number,
  subject: ScorecardSubjectType,
  subjectId: number | null
): ScorecardRecord[] {
  const column = SUBJECT_COLUMN[subject];
  if (!periodId || !levelId || (column && !subjectId)) return [];
  return scorecardsStore.value.filter(
    (card) =>
      card.performance_period_id === periodId &&
      card.scorecard_level_id === levelId &&
      (!column || card[column] === subjectId)
  );
}

// ─── Sample plans for Performance Agreements ─────────────────────────────────

/** An approved copy of Rahel's scorecard for someone else, so each step of signing has a plan behind it. */
function addSamplePlan(id: number, code: string, name: string, own: Partial<ScorecardRecord>) {
  const source = scorecardsStore.value.find((s) => s.id === 5)!;
  const shift = id * 1000;
  scorecardsStore.value.push({
    ...source,
    scorecard_state: 'approved',
    ...own,
    id,
    code,
    name,
    logs: [{ id: shift + 1, category: 'workflow', actor: 'Marta Tadesse', action: `approved scorecard ${code}.`, changed_at: '2026-12-21' }]
  });
  const objectives = scorecardObjectivesStore.value.filter((o) => o.scorecard_id === source.id);
  const ids = new Set(objectives.map((o) => o.id));
  scorecardPerspectivesStore.value.push(
    ...scorecardPerspectivesStore.value
      .filter((x) => x.scorecard_id === source.id)
      .map((x) => ({ ...x, id: x.id + shift, scorecard_id: id }))
  );
  scorecardObjectivesStore.value.push(
    ...objectives.map((o) => ({ ...o, id: o.id + shift, scorecard_id: id, scorecard_perspective_id: o.scorecard_perspective_id === null ? null : o.scorecard_perspective_id + shift }))
  );
  scorecardMeasureRowsStore.value.push(
    ...scorecardMeasureRowsStore.value
      .filter((m) => ids.has(m.scorecard_objective_id))
      .map((m) => ({ ...m, id: m.id + shift, scorecard_objective_id: m.scorecard_objective_id + shift }))
  );
}

addSamplePlan(8, 'SC-FY27-0010', 'Finance Scorecard', { scorecard_state: 'locked', scorecard_level_id: 7, employee_id: null, job_position_id: null, supervisor_employee_id: 45 });
addSamplePlan(9, 'SC-FY27-0108', 'Hana Scorecard', { employee_id: 46 });
addSamplePlan(10, 'SC-FY27-0109', 'Abel Scorecard', { employee_id: 47 });
