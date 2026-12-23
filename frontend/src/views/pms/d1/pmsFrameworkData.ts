import { reactive } from 'vue';
import type { BadgeColor } from '../../../components/common/ui/BaseBadge.vue';

// =============================================================================
//  Haleta ERP — PMS Section 14.1 (Designer 1: Framework & Structure)
//  Source of Truth: PMS/Designer 1 - hr_pms-v9.sql
//  Tables covered (8 of 8):
//    1. PerformanceDirective           [REF]
//    2. PerformanceFramework           [REF]
//    3. Perspective                    [LINE -> PerformanceFramework]
//    4. ScorecardLevel                 [LINE -> PerformanceFramework]
//    5. ObjectiveLevel                 [LINE -> PerformanceFramework]
//    6. InitiativeCriterion            [REF]
//    7. PerformanceReadinessItem       [DIST]
//    8. PerformanceRecordRetentionRule [REF]
// =============================================================================

export type LookupValueStatus = 'PENDING' | 'ACCEPT_FOR_ALL' | 'ACCEPT_FOR_THIS' | 'REJECT';
export type RecordState = 1 | 0; // 1 = active, 0 = inactive

export type PolicySourceType =
  | 'directive'
  | 'development_plan'
  | 'sector_strategy'
  | 'proclamation'
  | 'regulation'
  | 'international_commitment'
  | 'group_strategy'
  | 'other';

export type FrameworkType =
  | 'balanced_scorecard'
  | 'results_based'
  | 'kpi'
  | 'okr'
  | 'hybrid';

export type FrameworkPublicationState =
  | 'draft'
  | 'pending_approval'
  | 'published'
  | 'superseded';

export type PerformancePeriodType =
  | 'strategic'
  | 'annual'
  | 'half_year'
  | 'quarter'
  | 'month';

export type AnnualResultMethod =
  | 'average_of_periods'
  | 'last_period'
  | 'weighted_periods';

export type ShortServiceRule =
  | 'carry_forward_previous'
  | 'prorate'
  | 'skip';

export type TrackingDepth =
  | 'quarter'
  | 'month'
  | 'half_month'
  | 'week'
  | 'day';

export type PerformanceTeamType =
  | 'change_army_1to5'
  | 'squad'
  | 'shift_crew'
  | 'quality_circle'
  | 'project_team'
  | 'other';

export type DistributionPolicy = 'none' | 'advisory' | 'justify' | 'enforce';
export type DistributionScope = 'entity' | 'organization_unit';
export type EvaluationSliceMatch = 'first_match' | 'explicit_only';
export type WeightMode = 'share_of_parent' | 'share_of_total';

export type MeasureScoringMethod =
  | 'linear'
  | 'capped_linear'
  | 'tiered'
  | 'binary'
  | 'milestone'
  | 'qualitative'
  | 'banded_level'
  | 'exact_target'
  | 'range_tolerance';

export type PerspectiveRole = 'goal' | 'constraint' | 'enabler';

export type ScorecardSubject =
  | 'entity'
  | 'organization_unit'
  | 'committee'
  | 'team'
  | 'initiative'
  | 'employee'
  | 'strategic_theme';

export type PlanningMode = 'assigned_top_down' | 'self_drafted' | 'negotiated';

export type AccountabilityHolderRule =
  | 'subject_unit_head'
  | 'parent_unit_head'
  | 'ancestor_level_head'
  | 'entity_head';

export type PerformanceMandateType =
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

export type ReadinessCheckCode =
  | 'fiscal_calendar'
  | 'performance_cycle'
  | 'perspectives'
  | 'perspective_weights'
  | 'rating_bands'
  | 'scorecard_levels'
  | 'forms'
  | 'employee_master'
  | 'notification_gateway';

export type RetentionAnchor =
  | 'period_end'
  | 'approval_date'
  | 'signature_date'
  | 'separation_date';

export type RetentionDisposal =
  | 'archive'
  | 'anonymise'
  | 'destroy'
  | 'keep_forever';

// ─── Table 1: PerformanceDirective [REF] ─────────────────────────────────────
export interface PerformanceDirectiveRecord {
  id: number;
  uuid: string;
  code: string;
  name: string;
  directive_number: string | null;
  issuing_body: string | null;
  issued_date: string | null;
  instrument_type_lookup_value_id: PolicySourceType;
  parent_id: number | null;
  effective_from: string;
  effective_to: string | null;
  superseded_by_id: number | null;
  summary: string | null;
  attachment_ref: string | null; // DocumentAttachment ('HR:PerformanceDirective')
  entity_id: string | null; // null = platform seed
  is_system: boolean;
  status_lookup_value_id: LookupValueStatus;
  user_id: number;
  state: RecordState;
  created_at: string;
  updated_at: string;
}

// ─── Table 2: PerformanceFramework [REF] ─────────────────────────────────────
export interface PerformanceFrameworkRecord {
  id: number;
  uuid: string;
  code: string;
  name: string;
  description: string | null;
  framework_type_lookup_value_id: FrameworkType;
  performance_directive_id: number | null;
  entity_id: string | null; // null = platform seed
  cloned_from_id: number | null;
  version: number;
  effective_from: string;
  effective_to: string | null;
  locked_at: string | null;
  change_reason: string | null;
  publication_state_lookup_value_id: FrameworkPublicationState;
  published_at: string | null;
  published_by_employee_id: string | null;
  publication_workflow_id: string | null;
  forbid_self_approval: boolean;
  uses_capacity_check: boolean;
  achievement_cap_percent: number | null;
  achievement_floor_percent: number | null;
  score_max: number;
  criterion_rating_scale_id: string;
  evaluation_period_type_lookup_value_id: PerformancePeriodType;
  strategic_horizon_years: number | null;
  annual_result_method_lookup_value_id: AnnualResultMethod;
  agreement_due_days: number | null;
  evaluation_due_days: number | null;
  min_service_months: number | null;
  short_service_rule_lookup_value_id: ShortServiceRule | null;
  service_deducting_leave_codes: string[];
  tracking_depth_lookup_value_id: TrackingDepth;
  uses_perspectives: boolean;
  uses_weights: boolean;
  uses_team_review: boolean;
  team_type_lookup_value_id: PerformanceTeamType | null;
  team_min_members: number | null;
  team_max_members: number | null;
  uses_stakeholder_evaluation: boolean;
  distribution_policy_lookup_value_id: DistributionPolicy;
  distribution_scope_lookup_value_id: DistributionScope | null;
  uses_incentive: boolean;
  uses_measure_dimensions: boolean;
  uses_measure_standards: boolean;
  slice_match_lookup_value_id: EvaluationSliceMatch;
  weight_mode_lookup_value_id: WeightMode;
  weight_total: number;
  default_scoring_method_lookup_value_id: MeasureScoringMethod | null;
  bonus_cap_percent: number | null;
  report_accept_note_required: boolean;
  max_themes: number | null;
  max_objectives: number | null;
  max_measures: number | null;
  min_objectives: number | null;
  min_measures: number | null;
  is_system: boolean;
  status_lookup_value_id: LookupValueStatus;
  user_id: number;
  state: RecordState;
  created_at: string;
  updated_at: string;
}

// ─── Table 3: Perspective [LINE] ─────────────────────────────────────────────
export interface PerspectiveRecord {
  id: number;
  uuid: string;
  performance_framework_id: number;
  code: string;
  name: string;
  description: string | null;
  role_lookup_value_id: PerspectiveRole;
  order: number;
  min_weight_percent: number | null;
  max_weight_percent: number | null;
  default_weight_percent: number | null;
  colour: string | null;
  state: RecordState;
}

// ─── Table 4: ScorecardLevel [LINE] ──────────────────────────────────────────
export interface ScorecardLevelRecord {
  id: number;
  uuid: string;
  performance_framework_id: number;
  code: string;
  name: string;
  subject_lookup_value_id: ScorecardSubject;
  parent_id: number | null;
  order: number;
  period_type_lookup_value_id: PerformancePeriodType;
  requires_agreement: boolean;
  agreement_period_type_lookup_value_id: PerformancePeriodType | null;
  agreement_counterparty_rule_lookup_value_id: AccountabilityHolderRule | null;
  agreement_counterparty_scorecard_level_id: number | null;
  agreement_counterparty_mandate_lookup_value_id: PerformanceMandateType | null;
  perspectives_locked: boolean;
  planning_mode_lookup_value_id: PlanningMode;
  requires_self_assessment: boolean;
  max_objectives: number | null;
  max_measures: number | null;
  min_objectives: number | null;
  min_measures: number | null;
  min_aligned_objectives: number | null;
  state: RecordState;
}

// ─── Table 5: ObjectiveLevel [LINE] ──────────────────────────────────────────
export interface ObjectiveLevelRecord {
  id: number;
  uuid: string;
  performance_framework_id: number;
  code: string;
  name: string;
  depth: number;
  carries_measures: boolean;
  measures_on_parent: boolean;
  is_cascaded: boolean;
  requires_assignment: boolean;
  state: RecordState;
}

// ─── Table 6: InitiativeCriterion [REF] ──────────────────────────────────────
export interface InitiativeCriterionRecord {
  id: number;
  uuid: string;
  performance_framework_id: number | null;
  code: string;
  name: string;
  description: string | null;
  weight_percent: number;
  max_points: number;
  entity_id: string | null;
  status_lookup_value_id: LookupValueStatus;
  user_id: number;
  state: RecordState;
  created_at: string;
  updated_at: string;
}

// ─── Table 7: PerformanceReadinessItem [DIST] ────────────────────────────────
export interface PerformanceReadinessItemRecord {
  id: number;
  uuid: string;
  tenant_id: number;
  entity_id: string;
  performance_framework_id: number | null;
  check_lookup_value_id: ReadinessCheckCode;
  is_blocking: boolean;
  is_satisfied: boolean;
  detail: string | null;
  last_checked_at: string | null;
  resolved_at: string | null;
  resolved_by_employee_id: string | null;
  waived_at: string | null;
  waived_by_employee_id: string | null;
  waiver_reason: string | null;
  order: number;
  user_id: number;
  state: RecordState;
}

// ─── Table 8: PerformanceRecordRetentionRule [REF] ───────────────────────────
export interface PerformanceRecordRetentionRuleRecord {
  id: number;
  uuid: string;
  code: string;
  name: string;
  retention_years: number;
  record_class: string;
  performance_framework_id: number | null;
  retention_from_lookup_value_id: RetentionAnchor;
  disposal_action_lookup_value_id: RetentionDisposal;
  is_legal_hold_exempt: boolean;
  note: string | null;
  performance_directive_id: number | null;
  entity_id: string | null;
  is_system: boolean;
  status_lookup_value_id: LookupValueStatus;
  user_id: number;
  state: RecordState;
  created_at: string;
  updated_at: string;
}

// =============================================================================
//  Lookup Options & Reference Catalogs (14.0.1 + Core/HR/D3 refs)
// =============================================================================

export const pmsEntityOptions = [
  { value: '3', label: 'Haleta Group HQ' },
  { value: '7', label: 'Haleta Retail' },
  { value: '9', label: 'Haleta East Region' },
  { value: '20', label: 'Federal Trade Bureau' },
  { value: '30', label: 'Lisan Relief' }
];

export const pmsEmployeeOptions = [
  { value: '7', label: 'Abebe Bikila (HR Director)' },
  { value: '14', label: 'Marta Tadesse (PMS Admin)' },
  { value: '201', label: 'Ato Girma Tesfaye (Bureau Head)' },
  { value: '202', label: 'W/ro Tigist Alemu (Licensing Leader)' },
  { value: '301', label: 'Dr. Dawit Bekele (Country Director)' }
];

export const pmsWorkflowOptions = [
  { value: 'WF-PMS-PUB-01', label: 'Executive Framework Publication' },
  { value: 'WF-PMS-PUB-02', label: 'Board Governance Approval' },
  { value: 'WF-PMS-PUB-03', label: 'Ministry Directive Sign-off' }
];

// Referenced from D3 RatingScale (read-only FK picker for criterion_rating_scale_id)
export const ratingScaleOptions = [
  { value: 'FIVE_POINT', label: 'Five-point (5 best)' },
  { value: 'FOUR_POINT', label: 'Four-point (4 best)' },
  { value: 'HML', label: 'High / Medium / Low' },
  { value: 'FOUR_LEVEL', label: 'Level 4..1 (4 best)' }
];

// Referenced from HR LeaveType (service_deducting_leave_codes)
export const hrLeaveCodeOptions = [
  { value: 'LWOP', label: 'Leave Without Pay (LWOP)' },
  { value: 'STUDY_UNPAID', label: 'Unpaid Study Leave' },
  { value: 'SUSPENSION', label: 'Disciplinary Suspension' },
  { value: 'SABBATICAL', label: 'Extended Sabbatical' }
];

export const lookupValueStatusOptions: Array<{ value: LookupValueStatus; label: string }> = [
  { value: 'ACCEPT_FOR_ALL', label: 'Accepted (All Entities)' },
  { value: 'ACCEPT_FOR_THIS', label: 'Accepted (This Entity)' },
  { value: 'PENDING', label: 'Pending Review' },
  { value: 'REJECT', label: 'Rejected' }
];

export const policySourceTypeOptions: Array<{ value: PolicySourceType; label: string }> = [
  { value: 'directive', label: 'Directive' },
  { value: 'development_plan', label: 'Development Plan' },
  { value: 'sector_strategy', label: 'Sector Strategy' },
  { value: 'proclamation', label: 'Proclamation' },
  { value: 'regulation', label: 'Regulation' },
  { value: 'international_commitment', label: 'International Commitment' },
  { value: 'group_strategy', label: 'Group Strategy' },
  { value: 'other', label: 'Other' }
];

export const frameworkTypeOptions: Array<{ value: FrameworkType; label: string }> = [
  { value: 'balanced_scorecard', label: 'Balanced Scorecard' },
  { value: 'results_based', label: 'Results Based' },
  { value: 'kpi', label: 'KPI' },
  { value: 'okr', label: 'OKR' },
  { value: 'hybrid', label: 'Hybrid' }
];

export const publicationStateOptions: Array<{ value: FrameworkPublicationState; label: string }> = [
  { value: 'draft', label: 'Draft' },
  { value: 'pending_approval', label: 'Pending Approval' },
  { value: 'published', label: 'Published' },
  { value: 'superseded', label: 'Superseded' }
];

export const periodTypeOptions: Array<{ value: PerformancePeriodType; label: string }> = [
  { value: 'strategic', label: 'Strategic' },
  { value: 'annual', label: 'Annual' },
  { value: 'half_year', label: 'Half Year' },
  { value: 'quarter', label: 'Quarter' },
  { value: 'month', label: 'Month' }
];

export const annualResultMethodOptions: Array<{ value: AnnualResultMethod; label: string }> = [
  { value: 'average_of_periods', label: 'Average of Periods' },
  { value: 'last_period', label: 'Last Period' },
  { value: 'weighted_periods', label: 'Weighted Periods' }
];

export const shortServiceRuleOptions: Array<{ value: ShortServiceRule; label: string }> = [
  { value: 'carry_forward_previous', label: 'Carry Forward Previous' },
  { value: 'prorate', label: 'Prorate' },
  { value: 'skip', label: 'Skip' }
];

export const trackingDepthOptions: Array<{ value: TrackingDepth; label: string }> = [
  { value: 'quarter', label: 'Quarter' },
  { value: 'month', label: 'Month' },
  { value: 'half_month', label: 'Half Month' },
  { value: 'week', label: 'Week' },
  { value: 'day', label: 'Day' }
];

export const teamTypeOptions: Array<{ value: PerformanceTeamType; label: string }> = [
  { value: 'change_army_1to5', label: 'Change Army (1-to-5)' },
  { value: 'squad', label: 'Squad' },
  { value: 'shift_crew', label: 'Shift Crew' },
  { value: 'quality_circle', label: 'Quality Circle' },
  { value: 'project_team', label: 'Project Team' },
  { value: 'other', label: 'Other' }
];

export const distributionPolicyOptions: Array<{ value: DistributionPolicy; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'advisory', label: 'Advisory' },
  { value: 'justify', label: 'Justify' },
  { value: 'enforce', label: 'Enforce' }
];

export const distributionScopeOptions: Array<{ value: DistributionScope; label: string }> = [
  { value: 'entity', label: 'Entity' },
  { value: 'organization_unit', label: 'Organization Unit' }
];

export const sliceMatchOptions: Array<{ value: EvaluationSliceMatch; label: string }> = [
  { value: 'first_match', label: 'First Match' },
  { value: 'explicit_only', label: 'Explicit Only' }
];

export const weightModeOptions: Array<{ value: WeightMode; label: string }> = [
  { value: 'share_of_parent', label: 'Share of Parent' },
  { value: 'share_of_total', label: 'Share of Total' }
];

export const scoringMethodOptions: Array<{ value: MeasureScoringMethod; label: string }> = [
  { value: 'linear', label: 'Linear' },
  { value: 'capped_linear', label: 'Capped Linear' },
  { value: 'tiered', label: 'Tiered' },
  { value: 'binary', label: 'Binary' },
  { value: 'milestone', label: 'Milestone' },
  { value: 'qualitative', label: 'Qualitative' },
  { value: 'banded_level', label: 'Banded Level' },
  { value: 'exact_target', label: 'Exact Target' },
  { value: 'range_tolerance', label: 'Range Tolerance' }
];

export const perspectiveRoleOptions: Array<{ value: PerspectiveRole; label: string }> = [
  { value: 'goal', label: 'Goal' },
  { value: 'constraint', label: 'Constraint' },
  { value: 'enabler', label: 'Enabler' }
];

export const scorecardSubjectOptions: Array<{ value: ScorecardSubject; label: string }> = [
  { value: 'entity', label: 'Entity' },
  { value: 'organization_unit', label: 'Organization Unit' },
  { value: 'committee', label: 'Committee' },
  { value: 'team', label: 'Team' },
  { value: 'initiative', label: 'Initiative' },
  { value: 'employee', label: 'Employee' },
  { value: 'strategic_theme', label: 'Strategic Theme' }
];

export const planningModeOptions: Array<{ value: PlanningMode; label: string }> = [
  { value: 'assigned_top_down', label: 'Assigned Top-Down' },
  { value: 'self_drafted', label: 'Self Drafted' },
  { value: 'negotiated', label: 'Negotiated' }
];

export const accountabilityHolderRuleOptions: Array<{
  value: AccountabilityHolderRule;
  label: string;
}> = [
  { value: 'subject_unit_head', label: 'Subject Unit Head' },
  { value: 'parent_unit_head', label: 'Parent Unit Head' },
  { value: 'ancestor_level_head', label: 'Ancestor Level Head' },
  { value: 'entity_head', label: 'Entity Head' }
];

export const performanceMandateOptions: Array<{ value: PerformanceMandateType; label: string }> = [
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

export const readinessCheckOptions: Array<{ value: ReadinessCheckCode; label: string }> = [
  { value: 'fiscal_calendar', label: 'Fiscal Calendar' },
  { value: 'performance_cycle', label: 'Performance Cycle' },
  { value: 'perspectives', label: 'Perspectives' },
  { value: 'perspective_weights', label: 'Perspective Weights' },
  { value: 'rating_bands', label: 'Rating Bands' },
  { value: 'scorecard_levels', label: 'Scorecard Levels' },
  { value: 'forms', label: 'Controlled Forms' },
  { value: 'employee_master', label: 'Employee Master' },
  { value: 'notification_gateway', label: 'Notification Gateway' }
];

export const retentionAnchorOptions: Array<{ value: RetentionAnchor; label: string }> = [
  { value: 'period_end', label: 'Period End' },
  { value: 'approval_date', label: 'Approval Date' },
  { value: 'signature_date', label: 'Signature Date' },
  { value: 'separation_date', label: 'Separation Date' }
];

export const retentionDisposalOptions: Array<{ value: RetentionDisposal; label: string }> = [
  { value: 'archive', label: 'Archive' },
  { value: 'anonymise', label: 'Anonymise' },
  { value: 'destroy', label: 'Destroy' },
  { value: 'keep_forever', label: 'Keep Forever' }
];

export const recordClassOptions = [
  { value: 'Appraisal', label: 'Appraisal' },
  { value: 'PerformanceAgreement', label: 'PerformanceAgreement' },
  { value: 'ScorecardMeasureActual', label: 'ScorecardMeasureActual' },
  { value: 'DocumentAttachment:HR:Appraisal', label: 'DocumentAttachment:HR:Appraisal' },
  { value: 'PerformanceReview', label: 'PerformanceReview' },
  { value: 'Scorecard', label: 'Scorecard' },
  { value: 'StrategicPlan', label: 'StrategicPlan' },
  { value: 'AppraisalAppeal', label: 'AppraisalAppeal' }
];

// =============================================================================
//  Label & Badge Helpers
// =============================================================================

export function getEntityLabel(entityId: string | null | undefined): string {
  if (!entityId) return 'Platform Seed';
  return pmsEntityOptions.find((e) => e.value === String(entityId))?.label || `Entity #${entityId}`;
}

export function getEmployeeLabel(employeeId: string | null | undefined): string {
  if (!employeeId) return '—';
  return pmsEmployeeOptions.find((e) => e.value === String(employeeId))?.label || `Employee #${employeeId}`;
}

export function getOptionLabel(
  options: Array<{ value: string; label: string }>,
  val: string | null | undefined
): string {
  if (!val) return '—';
  return options.find((o) => o.value === val)?.label || val;
}

export function getLookupStatusColor(status: LookupValueStatus): BadgeColor {
  switch (status) {
    case 'ACCEPT_FOR_ALL':
      return 'success';
    case 'ACCEPT_FOR_THIS':
      return 'primary';
    case 'PENDING':
      return 'warning';
    case 'REJECT':
      return 'error';
    default:
      return 'blue';
  }
}

export function getPublicationStateColor(state: FrameworkPublicationState): BadgeColor {
  switch (state) {
    case 'published':
      return 'success';
    case 'pending_approval':
      return 'warning';
    case 'draft':
      return 'blue';
    case 'superseded':
      return 'purple';
    default:
      return 'blue';
  }
}

export function getPerspectiveRoleColor(role: PerspectiveRole): BadgeColor {
  switch (role) {
    case 'goal':
      return 'primary';
    case 'constraint':
      return 'warning';
    case 'enabler':
      return 'indigo';
    default:
      return 'blue';
  }
}

export function getDisposalColor(action: RetentionDisposal): BadgeColor {
  switch (action) {
    case 'archive':
      return 'blue';
    case 'anonymise':
      return 'purple';
    case 'destroy':
      return 'warning';
    case 'keep_forever':
      return 'indigo';
    default:
      return 'blue';
  }
}

export function getPolicyTypeColor(type: PolicySourceType): BadgeColor {
  switch (type) {
    case 'directive':
      return 'primary';
    case 'development_plan':
      return 'indigo';
    case 'sector_strategy':
      return 'blue';
    case 'proclamation':
      return 'purple';
    case 'regulation':
      return 'warning';
    case 'group_strategy':
      return 'success';
    default:
      return 'blue';
  }
}

// =============================================================================
//  Seeded Reactive Stores (Matches PMS/Designer 1 - hr_pms-v9.sql Examples)
// =============================================================================

export const directivesStore = reactive<PerformanceDirectiveRecord[]>([
  {
    id: 1,
    uuid: 'dir-0001-404',
    code: 'ET_DIR_404_2021',
    name: 'Federal Civil Service Performance Directive',
    directive_number: '404/2021',
    issuing_body: 'Civil Service Commission',
    issued_date: '2021-06-15',
    instrument_type_lookup_value_id: 'directive',
    parent_id: null,
    effective_from: '2021-07-08',
    effective_to: null,
    superseded_by_id: null,
    summary: 'Governs balanced scorecard planning, half-year evaluations, 70/15/10/5 rating splits, and mandatory performance agreements across public bodies.',
    attachment_ref: 'Directive_404_2021_Official.pdf',
    entity_id: null,
    is_system: true,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 1,
    created_at: '2026-07-01',
    updated_at: '2026-07-01'
  },
  {
    id: 2,
    uuid: 'dir-0002-308',
    code: 'ET_DIR_308_2014',
    name: 'Legacy Civil Service Directive',
    directive_number: '308/2014',
    issuing_body: 'Civil Service Commission',
    issued_date: '2014-06-20',
    instrument_type_lookup_value_id: 'directive',
    parent_id: null,
    effective_from: '2014-07-08',
    effective_to: '2021-07-07',
    superseded_by_id: 1,
    summary: 'Superseded by Directive 404/2021. Retained for historical audit reference and legacy appraisal retention rules.',
    attachment_ref: 'Directive_308_2014_Archive.pdf',
    entity_id: null,
    is_system: true,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 0,
    created_at: '2026-07-01',
    updated_at: '2026-07-01'
  },
  {
    id: 3,
    uuid: 'dir-0003-tydp',
    code: 'ET_TYDP_2021_2030',
    name: 'Ten-Year Development Plan',
    directive_number: 'TYDP 2021-2030',
    issuing_body: 'Ministry of Planning and Development',
    issued_date: '2021-03-10',
    instrument_type_lookup_value_id: 'development_plan',
    parent_id: null,
    effective_from: '2021-07-08',
    effective_to: '2030-07-07',
    superseded_by_id: null,
    summary: 'National ten-year development pathway establishing sector strategic pillars and multi-year outcome targets.',
    attachment_ref: 'Ten_Year_Development_Plan_2021_2030.pdf',
    entity_id: null,
    is_system: true,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 1,
    created_at: '2026-07-01',
    updated_at: '2026-07-01'
  },
  {
    id: 4,
    uuid: 'dir-0004-trade',
    code: 'ET_TRADE_STRAT',
    name: 'Trade Sector Transformation Strategy',
    directive_number: 'TSTS-2022',
    issuing_body: 'Ministry of Trade and Regional Integration',
    issued_date: '2022-05-01',
    instrument_type_lookup_value_id: 'sector_strategy',
    parent_id: 3,
    effective_from: '2022-07-08',
    effective_to: '2030-07-07',
    superseded_by_id: null,
    summary: 'Sector strategy nested under the Ten-Year Development Plan focusing on trade licensing efficiency and inspection quality.',
    attachment_ref: 'Trade_Sector_Strategy_2022.pdf',
    entity_id: null,
    is_system: true,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 1,
    created_at: '2026-07-01',
    updated_at: '2026-07-01'
  },
  {
    id: 5,
    uuid: 'dir-0005-haleta',
    code: 'HALETA_PERF_MANUAL',
    name: 'Haleta Group Performance Manual',
    directive_number: 'HGM-PMS-01',
    issuing_body: 'Haleta Group Executive Board',
    issued_date: '2026-06-01',
    instrument_type_lookup_value_id: 'group_strategy',
    parent_id: null,
    effective_from: '2026-07-08',
    effective_to: null,
    superseded_by_id: null,
    summary: 'Corporate performance manual for Haleta Group operating entities covering annual BSC cascading, tiered scoring, and incentive eligibility.',
    attachment_ref: 'Haleta_Performance_Manual_2026.pdf',
    entity_id: '3',
    is_system: false,
    status_lookup_value_id: 'ACCEPT_FOR_THIS',
    user_id: 14,
    state: 1,
    created_at: '2026-07-01',
    updated_at: '2026-07-01'
  }
]);

export const frameworksStore = reactive<PerformanceFrameworkRecord[]>([
  {
    id: 1,
    uuid: 'fw-0001-et404',
    code: 'ET_DIRECTIVE_404',
    name: 'Directive 404 Public BSC',
    description: 'Platform seed implementing Federal Civil Service Performance Directive 404/2021 with four perspectives, half-year evaluation, change-army peer reviews, and justified distribution.',
    framework_type_lookup_value_id: 'balanced_scorecard',
    performance_directive_id: 1,
    entity_id: null,
    cloned_from_id: null,
    version: 1,
    effective_from: '2026-07-08',
    effective_to: null,
    locked_at: '2026-07-10T09:00:00Z',
    change_reason: 'Initial platform seed aligned with Directive 404/2021.',
    publication_state_lookup_value_id: 'published',
    published_at: '2026-07-08T08:00:00Z',
    published_by_employee_id: '201',
    publication_workflow_id: 'WF-PMS-PUB-03',
    forbid_self_approval: true,
    uses_capacity_check: true,
    achievement_cap_percent: 120,
    achievement_floor_percent: 0,
    score_max: 100,
    criterion_rating_scale_id: 'FIVE_POINT',
    evaluation_period_type_lookup_value_id: 'half_year',
    strategic_horizon_years: 5,
    annual_result_method_lookup_value_id: 'average_of_periods',
    agreement_due_days: 15,
    evaluation_due_days: 20,
    min_service_months: 3,
    short_service_rule_lookup_value_id: 'carry_forward_previous',
    service_deducting_leave_codes: ['LWOP', 'SUSPENSION'],
    tracking_depth_lookup_value_id: 'day',
    uses_perspectives: true,
    uses_weights: true,
    uses_team_review: true,
    team_type_lookup_value_id: 'change_army_1to5',
    team_min_members: 3,
    team_max_members: 6,
    uses_stakeholder_evaluation: true,
    distribution_policy_lookup_value_id: 'justify',
    distribution_scope_lookup_value_id: 'organization_unit',
    uses_incentive: false,
    uses_measure_dimensions: true,
    uses_measure_standards: true,
    slice_match_lookup_value_id: 'first_match',
    weight_mode_lookup_value_id: 'share_of_parent',
    weight_total: 100,
    default_scoring_method_lookup_value_id: 'capped_linear',
    bonus_cap_percent: null,
    report_accept_note_required: true,
    max_themes: 5,
    max_objectives: 12,
    max_measures: 25,
    min_objectives: 3,
    min_measures: 4,
    is_system: true,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 1,
    created_at: '2026-07-01',
    updated_at: '2026-07-08'
  },
  {
    id: 2,
    uuid: 'fw-0002-corp',
    code: 'CORPORATE_BSC',
    name: 'Corporate Balanced Scorecard',
    description: 'Enterprise balanced scorecard seed designed for commercial groups with annual evaluations, tiered measure scoring, and incentive plan integration.',
    framework_type_lookup_value_id: 'balanced_scorecard',
    performance_directive_id: 5,
    entity_id: null,
    cloned_from_id: null,
    version: 1,
    effective_from: '2026-07-08',
    effective_to: null,
    locked_at: null,
    change_reason: 'Initial corporate platform seed.',
    publication_state_lookup_value_id: 'published',
    published_at: '2026-07-08T08:00:00Z',
    published_by_employee_id: '7',
    publication_workflow_id: 'WF-PMS-PUB-01',
    forbid_self_approval: true,
    uses_capacity_check: false,
    achievement_cap_percent: 130,
    achievement_floor_percent: 0,
    score_max: 100,
    criterion_rating_scale_id: 'FIVE_POINT',
    evaluation_period_type_lookup_value_id: 'annual',
    strategic_horizon_years: 3,
    annual_result_method_lookup_value_id: 'weighted_periods',
    agreement_due_days: 20,
    evaluation_due_days: 30,
    min_service_months: 6,
    short_service_rule_lookup_value_id: 'prorate',
    service_deducting_leave_codes: ['LWOP'],
    tracking_depth_lookup_value_id: 'month',
    uses_perspectives: true,
    uses_weights: true,
    uses_team_review: false,
    team_type_lookup_value_id: null,
    team_min_members: null,
    team_max_members: null,
    uses_stakeholder_evaluation: false,
    distribution_policy_lookup_value_id: 'none',
    distribution_scope_lookup_value_id: null,
    uses_incentive: true,
    uses_measure_dimensions: false,
    uses_measure_standards: false,
    slice_match_lookup_value_id: 'explicit_only',
    weight_mode_lookup_value_id: 'share_of_parent',
    weight_total: 100,
    default_scoring_method_lookup_value_id: 'tiered',
    bonus_cap_percent: 10,
    report_accept_note_required: false,
    max_themes: 4,
    max_objectives: 10,
    max_measures: 20,
    min_objectives: 3,
    min_measures: 3,
    is_system: true,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 1,
    created_at: '2026-07-01',
    updated_at: '2026-07-08'
  },
  {
    id: 3,
    uuid: 'fw-0003-rbm',
    code: 'RBM_LOGFRAME',
    name: 'Results-Based LogFrame',
    description: 'Programme and donor-funded NGO framework structuring impact, outcomes, outputs, and activities with linear scoring.',
    framework_type_lookup_value_id: 'results_based',
    performance_directive_id: null,
    entity_id: null,
    cloned_from_id: null,
    version: 1,
    effective_from: '2026-07-08',
    effective_to: null,
    locked_at: null,
    change_reason: 'Initial RBM LogFrame seed for NGOs.',
    publication_state_lookup_value_id: 'published',
    published_at: '2026-07-08T08:00:00Z',
    published_by_employee_id: '301',
    publication_workflow_id: 'WF-PMS-PUB-02',
    forbid_self_approval: true,
    uses_capacity_check: false,
    achievement_cap_percent: 100,
    achievement_floor_percent: 0,
    score_max: 100,
    criterion_rating_scale_id: 'FOUR_POINT',
    evaluation_period_type_lookup_value_id: 'annual',
    strategic_horizon_years: 5,
    annual_result_method_lookup_value_id: 'last_period',
    agreement_due_days: 30,
    evaluation_due_days: 30,
    min_service_months: 3,
    short_service_rule_lookup_value_id: 'skip',
    service_deducting_leave_codes: [],
    tracking_depth_lookup_value_id: 'quarter',
    uses_perspectives: true,
    uses_weights: false,
    uses_team_review: false,
    team_type_lookup_value_id: null,
    team_min_members: null,
    team_max_members: null,
    uses_stakeholder_evaluation: true,
    distribution_policy_lookup_value_id: 'none',
    distribution_scope_lookup_value_id: null,
    uses_incentive: false,
    uses_measure_dimensions: false,
    uses_measure_standards: false,
    slice_match_lookup_value_id: 'first_match',
    weight_mode_lookup_value_id: 'share_of_total',
    weight_total: 100,
    default_scoring_method_lookup_value_id: 'linear',
    bonus_cap_percent: null,
    report_accept_note_required: false,
    max_themes: 6,
    max_objectives: 15,
    max_measures: 30,
    min_objectives: 2,
    min_measures: 2,
    is_system: true,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 1,
    created_at: '2026-07-01',
    updated_at: '2026-07-08'
  },
  {
    id: 4,
    uuid: 'fw-0004-dim',
    code: 'DIMENSIONAL_BSC',
    name: 'Dimensional Balanced Scorecard',
    description: 'Dimensional BSC seed requiring explicit quantity, quality, time, and cost standards per measure row with banded-level scoring.',
    framework_type_lookup_value_id: 'balanced_scorecard',
    performance_directive_id: 1,
    entity_id: null,
    cloned_from_id: null,
    version: 1,
    effective_from: '2026-07-08',
    effective_to: null,
    locked_at: null,
    change_reason: 'Initial dimensional BSC seed.',
    publication_state_lookup_value_id: 'published',
    published_at: '2026-07-08T08:00:00Z',
    published_by_employee_id: '7',
    publication_workflow_id: 'WF-PMS-PUB-01',
    forbid_self_approval: true,
    uses_capacity_check: true,
    achievement_cap_percent: 120,
    achievement_floor_percent: 0,
    score_max: 100,
    criterion_rating_scale_id: 'FOUR_LEVEL',
    evaluation_period_type_lookup_value_id: 'half_year',
    strategic_horizon_years: 5,
    annual_result_method_lookup_value_id: 'average_of_periods',
    agreement_due_days: 15,
    evaluation_due_days: 15,
    min_service_months: 3,
    short_service_rule_lookup_value_id: 'prorate',
    service_deducting_leave_codes: ['LWOP'],
    tracking_depth_lookup_value_id: 'week',
    uses_perspectives: true,
    uses_weights: true,
    uses_team_review: true,
    team_type_lookup_value_id: 'quality_circle',
    team_min_members: 4,
    team_max_members: 8,
    uses_stakeholder_evaluation: false,
    distribution_policy_lookup_value_id: 'advisory',
    distribution_scope_lookup_value_id: 'entity',
    uses_incentive: false,
    uses_measure_dimensions: true,
    uses_measure_standards: true,
    slice_match_lookup_value_id: 'first_match',
    weight_mode_lookup_value_id: 'share_of_parent',
    weight_total: 100,
    default_scoring_method_lookup_value_id: 'banded_level',
    bonus_cap_percent: null,
    report_accept_note_required: true,
    max_themes: 5,
    max_objectives: 10,
    max_measures: 20,
    min_objectives: 3,
    min_measures: 3,
    is_system: true,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 1,
    created_at: '2026-07-01',
    updated_at: '2026-07-08'
  },
  {
    id: 5,
    uuid: 'fw-0005-simple',
    code: 'SIMPLE_KPI',
    name: 'Simple KPI Tracker',
    description: 'Lightweight flat KPI framework with perspectives, weights, team reviews, stakeholder evaluations, and incentives turned off for lean teams.',
    framework_type_lookup_value_id: 'kpi',
    performance_directive_id: null,
    entity_id: null,
    cloned_from_id: null,
    version: 1,
    effective_from: '2026-07-08',
    effective_to: null,
    locked_at: null,
    change_reason: 'Minimalist KPI seed for small organisations.',
    publication_state_lookup_value_id: 'published',
    published_at: '2026-07-08T08:00:00Z',
    published_by_employee_id: '14',
    publication_workflow_id: 'WF-PMS-PUB-01',
    forbid_self_approval: true,
    uses_capacity_check: false,
    achievement_cap_percent: 100,
    achievement_floor_percent: 0,
    score_max: 100,
    criterion_rating_scale_id: 'FIVE_POINT',
    evaluation_period_type_lookup_value_id: 'quarter',
    strategic_horizon_years: 1,
    annual_result_method_lookup_value_id: 'average_of_periods',
    agreement_due_days: 10,
    evaluation_due_days: 10,
    min_service_months: 1,
    short_service_rule_lookup_value_id: 'skip',
    service_deducting_leave_codes: [],
    tracking_depth_lookup_value_id: 'month',
    uses_perspectives: false,
    uses_weights: false,
    uses_team_review: false,
    team_type_lookup_value_id: null,
    team_min_members: null,
    team_max_members: null,
    uses_stakeholder_evaluation: false,
    distribution_policy_lookup_value_id: 'none',
    distribution_scope_lookup_value_id: null,
    uses_incentive: false,
    uses_measure_dimensions: false,
    uses_measure_standards: false,
    slice_match_lookup_value_id: 'first_match',
    weight_mode_lookup_value_id: 'share_of_parent',
    weight_total: 100,
    default_scoring_method_lookup_value_id: 'linear',
    bonus_cap_percent: null,
    report_accept_note_required: false,
    max_themes: null,
    max_objectives: 8,
    max_measures: 12,
    min_objectives: 1,
    min_measures: 2,
    is_system: true,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 1,
    created_at: '2026-07-01',
    updated_at: '2026-07-08'
  },
  {
    id: 6,
    uuid: 'fw-0006-ftb404',
    code: 'FTB_404',
    name: 'Federal Trade Bureau 404',
    description: 'Federal Trade Bureau tenant clone of ET_DIRECTIVE_404 tailored for licensing and inspection work processes.',
    framework_type_lookup_value_id: 'balanced_scorecard',
    performance_directive_id: 1,
    entity_id: '20',
    cloned_from_id: 1,
    version: 1,
    effective_from: '2026-07-08',
    effective_to: null,
    locked_at: null,
    change_reason: 'Cloned from ET_DIRECTIVE_404 for 2018EC go-live setup.',
    publication_state_lookup_value_id: 'draft',
    published_at: null,
    published_by_employee_id: null,
    publication_workflow_id: null,
    forbid_self_approval: true,
    uses_capacity_check: true,
    achievement_cap_percent: 120,
    achievement_floor_percent: 0,
    score_max: 100,
    criterion_rating_scale_id: 'FIVE_POINT',
    evaluation_period_type_lookup_value_id: 'half_year',
    strategic_horizon_years: 5,
    annual_result_method_lookup_value_id: 'average_of_periods',
    agreement_due_days: 15,
    evaluation_due_days: 20,
    min_service_months: 3,
    short_service_rule_lookup_value_id: 'carry_forward_previous',
    service_deducting_leave_codes: ['LWOP', 'SUSPENSION'],
    tracking_depth_lookup_value_id: 'day',
    uses_perspectives: true,
    uses_weights: true,
    uses_team_review: true,
    team_type_lookup_value_id: 'change_army_1to5',
    team_min_members: 3,
    team_max_members: 5,
    uses_stakeholder_evaluation: true,
    distribution_policy_lookup_value_id: 'justify',
    distribution_scope_lookup_value_id: 'organization_unit',
    uses_incentive: false,
    uses_measure_dimensions: true,
    uses_measure_standards: true,
    slice_match_lookup_value_id: 'first_match',
    weight_mode_lookup_value_id: 'share_of_parent',
    weight_total: 100,
    default_scoring_method_lookup_value_id: 'capped_linear',
    bonus_cap_percent: null,
    report_accept_note_required: true,
    max_themes: 5,
    max_objectives: 12,
    max_measures: 24,
    min_objectives: 3,
    min_measures: 4,
    is_system: false,
    status_lookup_value_id: 'ACCEPT_FOR_THIS',
    user_id: 201,
    state: 1,
    created_at: '2026-07-05',
    updated_at: '2026-07-09'
  }
]);

export const perspectivesStore = reactive<PerspectiveRecord[]>([
  // ET_DIRECTIVE_404 (id: 1)
  {
    id: 1,
    uuid: 'persp-1',
    performance_framework_id: 1,
    code: 'CUSTOMER',
    name: 'Customer / Citizen',
    description: 'How do citizens and licensed traders experience our service delivery?',
    role_lookup_value_id: 'goal',
    order: 1,
    min_weight_percent: 20,
    max_weight_percent: 25,
    default_weight_percent: 25,
    colour: '#0B529C',
    state: 1
  },
  {
    id: 2,
    uuid: 'persp-2',
    performance_framework_id: 1,
    code: 'FINANCE',
    name: 'Finance',
    description: 'How responsibly do we steward public budget and internal revenue?',
    role_lookup_value_id: 'constraint',
    order: 2,
    min_weight_percent: 10,
    max_weight_percent: 15,
    default_weight_percent: 15,
    colour: '#009966',
    state: 1
  },
  {
    id: 3,
    uuid: 'persp-3',
    performance_framework_id: 1,
    code: 'INTERNAL_PROCESS',
    name: 'Internal Process',
    description: 'Which core operational processes must we excel at to satisfy citizens?',
    role_lookup_value_id: 'enabler',
    order: 3,
    min_weight_percent: 30,
    max_weight_percent: 40,
    default_weight_percent: 35,
    colour: '#E17100',
    state: 1
  },
  {
    id: 4,
    uuid: 'persp-4',
    performance_framework_id: 1,
    code: 'LEARNING_GROWTH',
    name: 'Learning & Growth',
    description: 'How do we build staff capability, systems, and ethical culture?',
    role_lookup_value_id: 'enabler',
    order: 4,
    min_weight_percent: 20,
    max_weight_percent: 30,
    default_weight_percent: 25,
    colour: '#8200DB',
    state: 1
  },
  // CORPORATE_BSC (id: 2)
  {
    id: 5,
    uuid: 'persp-5',
    performance_framework_id: 2,
    code: 'FINANCIAL',
    name: 'Financial',
    description: 'How should we appear to shareholders to succeed financially?',
    role_lookup_value_id: 'goal',
    order: 1,
    min_weight_percent: 25,
    max_weight_percent: 35,
    default_weight_percent: 30,
    colour: '#009966',
    state: 1
  },
  {
    id: 6,
    uuid: 'persp-6',
    performance_framework_id: 2,
    code: 'CUSTOMER',
    name: 'Customer',
    description: 'How should we appear to our customers to achieve our vision?',
    role_lookup_value_id: 'goal',
    order: 2,
    min_weight_percent: 20,
    max_weight_percent: 30,
    default_weight_percent: 25,
    colour: '#0B529C',
    state: 1
  },
  {
    id: 7,
    uuid: 'persp-7',
    performance_framework_id: 2,
    code: 'INTERNAL_PROCESS',
    name: 'Internal Operations',
    description: 'What business processes must we excel at?',
    role_lookup_value_id: 'enabler',
    order: 3,
    min_weight_percent: 20,
    max_weight_percent: 30,
    default_weight_percent: 25,
    colour: '#E17100',
    state: 1
  },
  {
    id: 8,
    uuid: 'persp-8',
    performance_framework_id: 2,
    code: 'LEARNING_GROWTH',
    name: 'People & Capability',
    description: 'How will we sustain our ability to change and improve?',
    role_lookup_value_id: 'enabler',
    order: 4,
    min_weight_percent: 15,
    max_weight_percent: 25,
    default_weight_percent: 20,
    colour: '#8200DB',
    state: 1
  },
  // RBM_LOGFRAME (id: 3)
  {
    id: 9,
    uuid: 'persp-9',
    performance_framework_id: 3,
    code: 'OUTCOME',
    name: 'Outcomes',
    description: 'Long-term behavioural and institutional changes achieved for beneficiaries.',
    role_lookup_value_id: 'goal',
    order: 1,
    min_weight_percent: null,
    max_weight_percent: null,
    default_weight_percent: null,
    colour: '#0B529C',
    state: 1
  },
  {
    id: 10,
    uuid: 'persp-10',
    performance_framework_id: 3,
    code: 'OUTPUT',
    name: 'Outputs',
    description: 'Direct deliverables produced by programme activities.',
    role_lookup_value_id: 'enabler',
    order: 2,
    min_weight_percent: null,
    max_weight_percent: null,
    default_weight_percent: null,
    colour: '#009966',
    state: 1
  },
  // FTB_404 (id: 6 — tenant clone of ET_DIRECTIVE_404)
  {
    id: 11,
    uuid: 'persp-11',
    performance_framework_id: 6,
    code: 'CUSTOMER',
    name: 'Customer / Citizen',
    description: 'Licensed traders and citizens receiving trade bureau services.',
    role_lookup_value_id: 'goal',
    order: 1,
    min_weight_percent: 20,
    max_weight_percent: 25,
    default_weight_percent: 25,
    colour: '#0B529C',
    state: 1
  },
  {
    id: 12,
    uuid: 'persp-12',
    performance_framework_id: 6,
    code: 'FINANCE',
    name: 'Finance',
    description: 'Budget utilization and fee revenue stewardship.',
    role_lookup_value_id: 'constraint',
    order: 2,
    min_weight_percent: 10,
    max_weight_percent: 15,
    default_weight_percent: 15,
    colour: '#009966',
    state: 1
  },
  {
    id: 13,
    uuid: 'persp-13',
    performance_framework_id: 6,
    code: 'INTERNAL_PROCESS',
    name: 'Internal Process',
    description: 'Licensing turnaround, market inspection, and complaint handling.',
    role_lookup_value_id: 'enabler',
    order: 3,
    min_weight_percent: 30,
    max_weight_percent: 40,
    default_weight_percent: 35,
    colour: '#E17100',
    state: 1
  },
  {
    id: 14,
    uuid: 'persp-14',
    performance_framework_id: 6,
    code: 'LEARNING_GROWTH',
    name: 'Learning & Growth',
    description: 'Digital licensing readiness, staff skills, and integrity culture.',
    role_lookup_value_id: 'enabler',
    order: 4,
    min_weight_percent: 20,
    max_weight_percent: 30,
    default_weight_percent: 25,
    colour: '#8200DB',
    state: 1
  }
]);

export const scorecardLevelsStore = reactive<ScorecardLevelRecord[]>([
  // ET_DIRECTIVE_404 (id: 1)
  {
    id: 1,
    uuid: 'sl-1',
    performance_framework_id: 1,
    code: 'ORGANISATION',
    name: 'Organisation',
    subject_lookup_value_id: 'entity',
    parent_id: null,
    order: 1,
    period_type_lookup_value_id: 'annual',
    requires_agreement: false,
    agreement_period_type_lookup_value_id: null,
    agreement_counterparty_rule_lookup_value_id: null,
    agreement_counterparty_scorecard_level_id: null,
    agreement_counterparty_mandate_lookup_value_id: null,
    perspectives_locked: false,
    planning_mode_lookup_value_id: 'assigned_top_down',
    requires_self_assessment: false,
    max_objectives: 12,
    max_measures: 25,
    min_objectives: 4,
    min_measures: 8,
    min_aligned_objectives: null,
    state: 1
  },
  {
    id: 2,
    uuid: 'sl-2',
    performance_framework_id: 1,
    code: 'WORK_PROCESS',
    name: 'Work Process',
    subject_lookup_value_id: 'organization_unit',
    parent_id: 1,
    order: 2,
    period_type_lookup_value_id: 'annual',
    requires_agreement: true,
    agreement_period_type_lookup_value_id: 'annual',
    agreement_counterparty_rule_lookup_value_id: 'entity_head',
    agreement_counterparty_scorecard_level_id: null,
    agreement_counterparty_mandate_lookup_value_id: null,
    perspectives_locked: true,
    planning_mode_lookup_value_id: 'negotiated',
    requires_self_assessment: false,
    max_objectives: 10,
    max_measures: 20,
    min_objectives: 3,
    min_measures: 5,
    min_aligned_objectives: 2,
    state: 1
  },
  {
    id: 3,
    uuid: 'sl-3',
    performance_framework_id: 1,
    code: 'INDIVIDUAL',
    name: 'Individual',
    subject_lookup_value_id: 'employee',
    parent_id: 2,
    order: 3,
    period_type_lookup_value_id: 'half_year',
    requires_agreement: true,
    agreement_period_type_lookup_value_id: 'half_year',
    agreement_counterparty_rule_lookup_value_id: null,
    agreement_counterparty_scorecard_level_id: null,
    agreement_counterparty_mandate_lookup_value_id: null,
    perspectives_locked: true,
    planning_mode_lookup_value_id: 'negotiated',
    requires_self_assessment: true,
    max_objectives: 8,
    max_measures: 15,
    min_objectives: 3,
    min_measures: 4,
    min_aligned_objectives: 2,
    state: 1
  },
  {
    id: 4,
    uuid: 'sl-4',
    performance_framework_id: 1,
    code: 'PEER_GROUP',
    name: 'Peer Group',
    subject_lookup_value_id: 'team',
    parent_id: 2,
    order: 3,
    period_type_lookup_value_id: 'quarter',
    requires_agreement: false,
    agreement_period_type_lookup_value_id: null,
    agreement_counterparty_rule_lookup_value_id: null,
    agreement_counterparty_scorecard_level_id: null,
    agreement_counterparty_mandate_lookup_value_id: null,
    perspectives_locked: true,
    planning_mode_lookup_value_id: 'self_drafted',
    requires_self_assessment: false,
    max_objectives: 5,
    max_measures: 10,
    min_objectives: 2,
    min_measures: 2,
    min_aligned_objectives: 1,
    state: 1
  },
  // CORPORATE_BSC (id: 2)
  {
    id: 6,
    uuid: 'sl-6',
    performance_framework_id: 2,
    code: 'BOARD',
    name: 'Executive Board',
    subject_lookup_value_id: 'committee',
    parent_id: null,
    order: 1,
    period_type_lookup_value_id: 'annual',
    requires_agreement: false,
    agreement_period_type_lookup_value_id: null,
    agreement_counterparty_rule_lookup_value_id: null,
    agreement_counterparty_scorecard_level_id: null,
    agreement_counterparty_mandate_lookup_value_id: null,
    perspectives_locked: false,
    planning_mode_lookup_value_id: 'assigned_top_down',
    requires_self_assessment: false,
    max_objectives: 10,
    max_measures: 20,
    min_objectives: 4,
    min_measures: 6,
    min_aligned_objectives: null,
    state: 1
  },
  {
    id: 7,
    uuid: 'sl-7',
    performance_framework_id: 2,
    code: 'DEPARTMENT',
    name: 'Department',
    subject_lookup_value_id: 'organization_unit',
    parent_id: 6,
    order: 2,
    period_type_lookup_value_id: 'annual',
    requires_agreement: true,
    agreement_period_type_lookup_value_id: 'annual',
    agreement_counterparty_rule_lookup_value_id: 'parent_unit_head',
    agreement_counterparty_scorecard_level_id: null,
    agreement_counterparty_mandate_lookup_value_id: null,
    perspectives_locked: false,
    planning_mode_lookup_value_id: 'negotiated',
    requires_self_assessment: false,
    max_objectives: 8,
    max_measures: 16,
    min_objectives: 3,
    min_measures: 4,
    min_aligned_objectives: 2,
    state: 1
  },
  {
    id: 8,
    uuid: 'sl-8',
    performance_framework_id: 2,
    code: 'EMPLOYEE',
    name: 'Employee',
    subject_lookup_value_id: 'employee',
    parent_id: 7,
    order: 3,
    period_type_lookup_value_id: 'annual',
    requires_agreement: true,
    agreement_period_type_lookup_value_id: 'annual',
    agreement_counterparty_rule_lookup_value_id: null,
    agreement_counterparty_scorecard_level_id: null,
    agreement_counterparty_mandate_lookup_value_id: null,
    perspectives_locked: false,
    planning_mode_lookup_value_id: 'negotiated',
    requires_self_assessment: false,
    max_objectives: 6,
    max_measures: 12,
    min_objectives: 3,
    min_measures: 3,
    min_aligned_objectives: 1,
    state: 1
  },
  // RBM_LOGFRAME (id: 3)
  {
    id: 10,
    uuid: 'sl-10',
    performance_framework_id: 3,
    code: 'COUNTRY_OFFICE',
    name: 'Country Office',
    subject_lookup_value_id: 'entity',
    parent_id: null,
    order: 1,
    period_type_lookup_value_id: 'annual',
    requires_agreement: false,
    agreement_period_type_lookup_value_id: null,
    agreement_counterparty_rule_lookup_value_id: null,
    agreement_counterparty_scorecard_level_id: null,
    agreement_counterparty_mandate_lookup_value_id: null,
    perspectives_locked: false,
    planning_mode_lookup_value_id: 'assigned_top_down',
    requires_self_assessment: false,
    max_objectives: 12,
    max_measures: 25,
    min_objectives: 2,
    min_measures: 3,
    min_aligned_objectives: null,
    state: 1
  },
  {
    id: 11,
    uuid: 'sl-11',
    performance_framework_id: 3,
    code: 'PROGRAMME',
    name: 'Programme',
    subject_lookup_value_id: 'initiative',
    parent_id: 10,
    order: 2,
    period_type_lookup_value_id: 'annual',
    requires_agreement: false,
    agreement_period_type_lookup_value_id: null,
    agreement_counterparty_rule_lookup_value_id: null,
    agreement_counterparty_scorecard_level_id: null,
    agreement_counterparty_mandate_lookup_value_id: null,
    perspectives_locked: false,
    planning_mode_lookup_value_id: 'negotiated',
    requires_self_assessment: false,
    max_objectives: 10,
    max_measures: 20,
    min_objectives: 2,
    min_measures: 2,
    min_aligned_objectives: 1,
    state: 1
  },
  // SIMPLE_KPI (id: 5)
  {
    id: 12,
    uuid: 'sl-12',
    performance_framework_id: 5,
    code: 'COMPANY',
    name: 'Company',
    subject_lookup_value_id: 'entity',
    parent_id: null,
    order: 1,
    period_type_lookup_value_id: 'quarter',
    requires_agreement: false,
    agreement_period_type_lookup_value_id: null,
    agreement_counterparty_rule_lookup_value_id: null,
    agreement_counterparty_scorecard_level_id: null,
    agreement_counterparty_mandate_lookup_value_id: null,
    perspectives_locked: false,
    planning_mode_lookup_value_id: 'assigned_top_down',
    requires_self_assessment: false,
    max_objectives: 6,
    max_measures: 10,
    min_objectives: 1,
    min_measures: 2,
    min_aligned_objectives: null,
    state: 1
  },
  {
    id: 13,
    uuid: 'sl-13',
    performance_framework_id: 5,
    code: 'STAFF',
    name: 'Staff',
    subject_lookup_value_id: 'employee',
    parent_id: 12,
    order: 2,
    period_type_lookup_value_id: 'quarter',
    requires_agreement: false,
    agreement_period_type_lookup_value_id: null,
    agreement_counterparty_rule_lookup_value_id: null,
    agreement_counterparty_scorecard_level_id: null,
    agreement_counterparty_mandate_lookup_value_id: null,
    perspectives_locked: false,
    planning_mode_lookup_value_id: 'self_drafted',
    requires_self_assessment: false,
    max_objectives: 5,
    max_measures: 8,
    min_objectives: 1,
    min_measures: 2,
    min_aligned_objectives: null,
    state: 1
  },
  // FTB_404 (id: 6)
  {
    id: 14,
    uuid: 'sl-14',
    performance_framework_id: 6,
    code: 'ORGANISATION',
    name: 'Bureau',
    subject_lookup_value_id: 'entity',
    parent_id: null,
    order: 1,
    period_type_lookup_value_id: 'annual',
    requires_agreement: false,
    agreement_period_type_lookup_value_id: null,
    agreement_counterparty_rule_lookup_value_id: null,
    agreement_counterparty_scorecard_level_id: null,
    agreement_counterparty_mandate_lookup_value_id: null,
    perspectives_locked: false,
    planning_mode_lookup_value_id: 'assigned_top_down',
    requires_self_assessment: false,
    max_objectives: 12,
    max_measures: 24,
    min_objectives: 4,
    min_measures: 8,
    min_aligned_objectives: null,
    state: 1
  },
  {
    id: 15,
    uuid: 'sl-15',
    performance_framework_id: 6,
    code: 'WORK_PROCESS',
    name: 'Work Process',
    subject_lookup_value_id: 'organization_unit',
    parent_id: 14,
    order: 2,
    period_type_lookup_value_id: 'annual',
    requires_agreement: true,
    agreement_period_type_lookup_value_id: 'annual',
    agreement_counterparty_rule_lookup_value_id: 'entity_head',
    agreement_counterparty_scorecard_level_id: null,
    agreement_counterparty_mandate_lookup_value_id: null,
    perspectives_locked: true,
    planning_mode_lookup_value_id: 'negotiated',
    requires_self_assessment: false,
    max_objectives: 10,
    max_measures: 18,
    min_objectives: 3,
    min_measures: 5,
    min_aligned_objectives: 2,
    state: 1
  },
  {
    id: 16,
    uuid: 'sl-16',
    performance_framework_id: 6,
    code: 'INDIVIDUAL',
    name: 'Individual',
    subject_lookup_value_id: 'employee',
    parent_id: 15,
    order: 3,
    period_type_lookup_value_id: 'half_year',
    requires_agreement: true,
    agreement_period_type_lookup_value_id: 'half_year',
    agreement_counterparty_rule_lookup_value_id: null,
    agreement_counterparty_scorecard_level_id: null,
    agreement_counterparty_mandate_lookup_value_id: null,
    perspectives_locked: true,
    planning_mode_lookup_value_id: 'negotiated',
    requires_self_assessment: true,
    max_objectives: 8,
    max_measures: 15,
    min_objectives: 3,
    min_measures: 4,
    min_aligned_objectives: 2,
    state: 1
  }
]);

export const objectiveLevelsStore = reactive<ObjectiveLevelRecord[]>([
  // ET_DIRECTIVE_404 (id: 1)
  {
    id: 1,
    uuid: 'ol-1',
    performance_framework_id: 1,
    code: 'GOAL',
    name: 'Strategic Goal',
    depth: 1,
    carries_measures: true,
    measures_on_parent: true,
    is_cascaded: true,
    requires_assignment: true,
    state: 1
  },
  {
    id: 4,
    uuid: 'ol-4',
    performance_framework_id: 1,
    code: 'INDIVIDUAL_GOAL',
    name: 'Individual Goal',
    depth: 2,
    carries_measures: true,
    measures_on_parent: false,
    is_cascaded: false,
    requires_assignment: false,
    state: 1
  },
  // CORPORATE_BSC (id: 2)
  {
    id: 2,
    uuid: 'ol-2',
    performance_framework_id: 2,
    code: 'STRATEGIC_OBJECTIVE',
    name: 'Strategic Objective',
    depth: 1,
    carries_measures: false,
    measures_on_parent: false,
    is_cascaded: true,
    requires_assignment: false,
    state: 1
  },
  {
    id: 3,
    uuid: 'ol-3',
    performance_framework_id: 2,
    code: 'SPECIFIC_OBJECTIVE',
    name: 'Specific Objective',
    depth: 2,
    carries_measures: true,
    measures_on_parent: false,
    is_cascaded: false,
    requires_assignment: false,
    state: 1
  },
  // DIMENSIONAL_BSC (id: 4)
  {
    id: 5,
    uuid: 'ol-5',
    performance_framework_id: 4,
    code: 'FOCUS_AREA',
    name: 'Focus Area',
    depth: 1,
    carries_measures: true,
    measures_on_parent: true,
    is_cascaded: true,
    requires_assignment: true,
    state: 1
  },
  // SIMPLE_KPI (id: 5)
  {
    id: 6,
    uuid: 'ol-6',
    performance_framework_id: 5,
    code: 'KPI_TARGET',
    name: 'KPI Goal',
    depth: 1,
    carries_measures: true,
    measures_on_parent: false,
    is_cascaded: false,
    requires_assignment: false,
    state: 1
  },
  // FTB_404 (id: 6)
  {
    id: 7,
    uuid: 'ol-7',
    performance_framework_id: 6,
    code: 'GOAL',
    name: 'Strategic Goal',
    depth: 1,
    carries_measures: true,
    measures_on_parent: true,
    is_cascaded: true,
    requires_assignment: true,
    state: 1
  },
  {
    id: 8,
    uuid: 'ol-8',
    performance_framework_id: 6,
    code: 'INDIVIDUAL_GOAL',
    name: 'Individual Goal',
    depth: 2,
    carries_measures: true,
    measures_on_parent: false,
    is_cascaded: false,
    requires_assignment: false,
    state: 1
  }
]);

export const initiativeCriteriaStore = reactive<InitiativeCriterionRecord[]>([
  {
    id: 1,
    uuid: 'ic-1',
    performance_framework_id: null,
    code: 'STRATEGY_LINK',
    name: 'Linkage to Strategy',
    description: 'Measures how directly the initiative closes a strategic performance gap on the strategy map.',
    weight_percent: 45,
    max_points: 10,
    entity_id: null,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 1,
    created_at: '2026-07-01',
    updated_at: '2026-07-01'
  },
  {
    id: 2,
    uuid: 'ic-2',
    performance_framework_id: null,
    code: 'NPV',
    name: 'Net Present Value',
    description: 'Expected financial return or public value net of lifecycle expenditure.',
    weight_percent: 15,
    max_points: 10,
    entity_id: null,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 1,
    created_at: '2026-07-01',
    updated_at: '2026-07-01'
  },
  {
    id: 3,
    uuid: 'ic-3',
    performance_framework_id: null,
    code: 'TOTAL_COST',
    name: 'Total Cost',
    description: 'Lower capital and operating cost scores higher points.',
    weight_percent: 10,
    max_points: 10,
    entity_id: null,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 1,
    created_at: '2026-07-01',
    updated_at: '2026-07-01'
  },
  {
    id: 4,
    uuid: 'ic-4',
    performance_framework_id: null,
    code: 'KEY_PERSONNEL',
    name: 'Resource Requirements',
    description: 'Availability of required specialist skills and internal capacity.',
    weight_percent: 10,
    max_points: 10,
    entity_id: null,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 1,
    created_at: '2026-07-01',
    updated_at: '2026-07-01'
  },
  {
    id: 5,
    uuid: 'ic-5',
    performance_framework_id: null,
    code: 'TIME_TO_COMPLETE',
    name: 'Time to Complete',
    description: 'Faster delivery within the current strategic horizon receives higher points.',
    weight_percent: 10,
    max_points: 10,
    entity_id: null,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 1,
    created_at: '2026-07-01',
    updated_at: '2026-07-01'
  },
  {
    id: 6,
    uuid: 'ic-6',
    performance_framework_id: null,
    code: 'DEPENDENCIES',
    name: 'Dependencies',
    description: 'Fewer external blockers and cross-agency dependencies yield higher points.',
    weight_percent: 10,
    max_points: 10,
    entity_id: null,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 1,
    created_at: '2026-07-01',
    updated_at: '2026-07-01'
  }
]);

export const readinessItemsStore = reactive<PerformanceReadinessItemRecord[]>([
  {
    id: 1,
    uuid: 'ri-1',
    tenant_id: 1,
    entity_id: '20',
    performance_framework_id: 6,
    check_lookup_value_id: 'fiscal_calendar',
    is_blocking: true,
    is_satisfied: true,
    detail: null,
    last_checked_at: '2026-07-09T10:15:00Z',
    resolved_at: '2026-07-06T14:20:00Z',
    resolved_by_employee_id: '14',
    waived_at: null,
    waived_by_employee_id: null,
    waiver_reason: null,
    order: 1,
    user_id: 14,
    state: 1
  },
  {
    id: 2,
    uuid: 'ri-2',
    tenant_id: 1,
    entity_id: '20',
    performance_framework_id: 6,
    check_lookup_value_id: 'perspective_weights',
    is_blocking: true,
    is_satisfied: true,
    detail: null,
    last_checked_at: '2026-07-09T10:15:00Z',
    resolved_at: '2026-07-07T09:40:00Z',
    resolved_by_employee_id: '14',
    waived_at: null,
    waived_by_employee_id: null,
    waiver_reason: null,
    order: 2,
    user_id: 14,
    state: 1
  },
  {
    id: 3,
    uuid: 'ri-3',
    tenant_id: 1,
    entity_id: '20',
    performance_framework_id: 6,
    check_lookup_value_id: 'forms',
    is_blocking: true,
    is_satisfied: false,
    detail: 'Forms 13 and 17 not registered',
    last_checked_at: '2026-07-09T10:15:00Z',
    resolved_at: null,
    resolved_by_employee_id: null,
    waived_at: null,
    waived_by_employee_id: null,
    waiver_reason: null,
    order: 3,
    user_id: 14,
    state: 1
  },
  {
    id: 4,
    uuid: 'ri-4',
    tenant_id: 1,
    entity_id: '20',
    performance_framework_id: null,
    check_lookup_value_id: 'employee_master',
    is_blocking: true,
    is_satisfied: false,
    detail: '12 employees have no job position',
    last_checked_at: '2026-07-09T10:15:00Z',
    resolved_at: null,
    resolved_by_employee_id: null,
    waived_at: null,
    waived_by_employee_id: null,
    waiver_reason: null,
    order: 4,
    user_id: 14,
    state: 1
  },
  {
    id: 5,
    uuid: 'ri-5',
    tenant_id: 1,
    entity_id: '20',
    performance_framework_id: null,
    check_lookup_value_id: 'notification_gateway',
    is_blocking: false,
    is_satisfied: false,
    detail: 'SMS gateway untested',
    last_checked_at: '2026-07-09T10:15:00Z',
    resolved_at: null,
    resolved_by_employee_id: null,
    waived_at: null,
    waived_by_employee_id: null,
    waiver_reason: null,
    order: 5,
    user_id: 14,
    state: 1
  },
  {
    id: 6,
    uuid: 'ri-6',
    tenant_id: 1,
    entity_id: '20',
    performance_framework_id: 6,
    check_lookup_value_id: 'scorecard_levels',
    is_blocking: true,
    is_satisfied: true,
    detail: null,
    last_checked_at: '2026-07-09T10:15:00Z',
    resolved_at: '2026-07-07T11:00:00Z',
    resolved_by_employee_id: '201',
    waived_at: null,
    waived_by_employee_id: null,
    waiver_reason: null,
    order: 6,
    user_id: 14,
    state: 1
  }
]);

export const retentionRulesStore = reactive<PerformanceRecordRetentionRuleRecord[]>([
  {
    id: 1,
    uuid: 'ret-1',
    code: 'RET_APPRAISAL',
    name: 'Employee Appraisal Retention',
    retention_years: 10,
    record_class: 'Appraisal',
    performance_framework_id: null,
    retention_from_lookup_value_id: 'separation_date',
    disposal_action_lookup_value_id: 'archive',
    is_legal_hold_exempt: false,
    note: 'Civil service statutory minimum for personnel appraisal archives under Directive 404/2021.',
    performance_directive_id: 1,
    entity_id: null,
    is_system: true,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 1,
    created_at: '2026-07-01',
    updated_at: '2026-07-01'
  },
  {
    id: 2,
    uuid: 'ret-2',
    code: 'RET_AGREEMENT',
    name: 'Performance Agreement Retention',
    retention_years: 10,
    record_class: 'PerformanceAgreement',
    performance_framework_id: null,
    retention_from_lookup_value_id: 'separation_date',
    disposal_action_lookup_value_id: 'archive',
    is_legal_hold_exempt: false,
    note: 'Signed performance contracts retained alongside personnel dossier.',
    performance_directive_id: 1,
    entity_id: null,
    is_system: true,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 1,
    created_at: '2026-07-01',
    updated_at: '2026-07-01'
  },
  {
    id: 3,
    uuid: 'ret-3',
    code: 'RET_ACTUAL',
    name: 'Measure Actuals Retention',
    retention_years: 7,
    record_class: 'ScorecardMeasureActual',
    performance_framework_id: null,
    retention_from_lookup_value_id: 'period_end',
    disposal_action_lookup_value_id: 'archive',
    is_legal_hold_exempt: false,
    note: 'Aligned with seven-year financial and operational audit cycle.',
    performance_directive_id: null,
    entity_id: null,
    is_system: true,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 1,
    created_at: '2026-07-01',
    updated_at: '2026-07-01'
  },
  {
    id: 4,
    uuid: 'ret-4',
    code: 'RET_EVIDENCE',
    name: 'Appraisal Evidence Retention',
    retention_years: 10,
    record_class: 'DocumentAttachment:HR:Appraisal',
    performance_framework_id: null,
    retention_from_lookup_value_id: 'separation_date',
    disposal_action_lookup_value_id: 'archive',
    is_legal_hold_exempt: false,
    note: 'Supporting documents attached to appraisals remain protected under grievance legal hold.',
    performance_directive_id: 1,
    entity_id: null,
    is_system: true,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    user_id: 1,
    state: 1,
    created_at: '2026-07-01',
    updated_at: '2026-07-01'
  },
  {
    id: 5,
    uuid: 'ret-5',
    code: 'RET_REVIEW',
    name: 'Review Minutes Retention',
    retention_years: 5,
    record_class: 'PerformanceReview',
    performance_framework_id: 2,
    retention_from_lookup_value_id: 'period_end',
    disposal_action_lookup_value_id: 'destroy',
    is_legal_hold_exempt: true,
    note: 'Haleta Group corporate retention policy for periodic review meeting notes.',
    performance_directive_id: 5,
    entity_id: '3',
    is_system: false,
    status_lookup_value_id: 'ACCEPT_FOR_THIS',
    user_id: 14,
    state: 1,
    created_at: '2026-07-05',
    updated_at: '2026-07-05'
  }
]);

// ─── Core DocumentAttachment ('HR:PerformanceDirective') ─────────────────────
export interface CoreDocumentAttachment {
  id: number;
  attachable_type: 'HR:PerformanceDirective';
  attachable_id: number;
  file_name: string;
  mime_type: string;
  file_size: number;
  uploaded_by: string;
  uploaded_at: string;
  data_url: string | null;
}

export const documentAttachmentsStore = reactive<CoreDocumentAttachment[]>([
  {
    id: 101,
    attachable_type: 'HR:PerformanceDirective',
    attachable_id: 1,
    file_name: 'Directive_404_2021_Official.pdf',
    mime_type: 'application/pdf',
    file_size: 482304,
    uploaded_by: 'Civil Service Commission',
    uploaded_at: '2026-07-01',
    data_url: null
  },
  {
    id: 102,
    attachable_type: 'HR:PerformanceDirective',
    attachable_id: 2,
    file_name: 'Directive_308_2014_Archive.pdf',
    mime_type: 'application/pdf',
    file_size: 356120,
    uploaded_by: 'Civil Service Commission',
    uploaded_at: '2026-07-01',
    data_url: null
  },
  {
    id: 103,
    attachable_type: 'HR:PerformanceDirective',
    attachable_id: 3,
    file_name: 'Ten_Year_Development_Plan_2021_2030.pdf',
    mime_type: 'application/pdf',
    file_size: 1245184,
    uploaded_by: 'Ministry of Planning and Development',
    uploaded_at: '2026-07-01',
    data_url: null
  },
  {
    id: 104,
    attachable_type: 'HR:PerformanceDirective',
    attachable_id: 4,
    file_name: 'Trade_Sector_Strategy_2022.pdf',
    mime_type: 'application/pdf',
    file_size: 742912,
    uploaded_by: 'Ministry of Trade and Regional Integration',
    uploaded_at: '2026-07-01',
    data_url: null
  },
  {
    id: 105,
    attachable_type: 'HR:PerformanceDirective',
    attachable_id: 5,
    file_name: 'Haleta_Performance_Manual_2026.pdf',
    mime_type: 'application/pdf',
    file_size: 618496,
    uploaded_by: 'Marta Tadesse (PMS Admin)',
    uploaded_at: '2026-07-01',
    data_url: null
  }
]);

export function getDirectiveAttachments(directiveId: number): CoreDocumentAttachment[] {
  return documentAttachmentsStore.filter(
    (att) => att.attachable_type === 'HR:PerformanceDirective' && att.attachable_id === directiveId
  );
}

export function upsertDirectiveAttachment(
  directiveId: number,
  file: { file_name: string; mime_type: string; file_size: number; data_url: string | null }
): void {
  const existingIdx = documentAttachmentsStore.findIndex(
    (att) => att.attachable_type === 'HR:PerformanceDirective' && att.attachable_id === directiveId
  );
  const nowDate = new Date().toISOString().split('T')[0];
  if (existingIdx !== -1) {
    documentAttachmentsStore[existingIdx] = {
      ...documentAttachmentsStore[existingIdx],
      file_name: file.file_name,
      mime_type: file.mime_type || 'application/pdf',
      file_size: file.file_size || 0,
      data_url: file.data_url,
      uploaded_at: nowDate
    };
  } else {
    documentAttachmentsStore.push({
      id: getNextId(documentAttachmentsStore),
      attachable_type: 'HR:PerformanceDirective',
      attachable_id: directiveId,
      file_name: file.file_name,
      mime_type: file.mime_type || 'application/pdf',
      file_size: file.file_size || 0,
      uploaded_by: 'Marta Tadesse (PMS Admin)',
      uploaded_at: nowDate,
      data_url: file.data_url
    });
  }
}

export function removeDirectiveAttachments(directiveId: number): void {
  for (let i = documentAttachmentsStore.length - 1; i >= 0; i--) {
    if (
      documentAttachmentsStore[i].attachable_type === 'HR:PerformanceDirective' &&
      documentAttachmentsStore[i].attachable_id === directiveId
    ) {
      documentAttachmentsStore.splice(i, 1);
    }
  }
}

/**
 * Business rule check: a PerformanceDirective can be deleted only if it is not
 * platform-seeded (`is_system`) and is not referenced by any framework, child/superseding
 * directive, or retention rule.
 */
export function canDeleteDirective(directive: PerformanceDirectiveRecord): boolean {
  if (directive.is_system) return false;
  const usedByFramework = frameworksStore.some((f) => f.performance_directive_id === directive.id);
  if (usedByFramework) return false;
  const usedByDirective = directivesStore.some(
    (d) => d.id !== directive.id && (d.parent_id === directive.id || d.superseded_by_id === directive.id)
  );
  if (usedByDirective) return false;
  const usedByRetention = retentionRulesStore.some(
    (r) => r.performance_directive_id === directive.id
  );
  if (usedByRetention) return false;
  return true;
}

/**
 * Builds a valid PDF 1.4 Blob for a directive DocumentAttachment when seeded metadata
 * does not carry an uploaded binary data_url, enabling live browser PDF preview and download.
 */
export function buildDirectivePdfBlob(
  directive: PerformanceDirectiveRecord,
  attachment: CoreDocumentAttachment
): Blob {
  const sanitize = (text: string) =>
    text
      .replace(/[^\x20-\x7E]/g, ' ')
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');

  const wrapLine = (text: string, maxChars = 76): string[] => {
    const words = sanitize(text).split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let current = '';
    for (const w of words) {
      if ((current + ' ' + w).trim().length > maxChars) {
        if (current) lines.push(current);
        current = w;
      } else {
        current = (current + ' ' + w).trim();
      }
    }
    if (current) lines.push(current);
    return lines;
  };

  const lines: Array<{ text: string; size: number; bold?: boolean }> = [
    { text: 'HALETA ERP - PERFORMANCE MANAGEMENT SYSTEM', size: 10, bold: true },
    { text: directive.name, size: 16, bold: true },
    { text: `Code: ${directive.code}   |   Official Number: ${directive.directive_number || 'N/A'}`, size: 11 },
    { text: `Issuing Body: ${directive.issuing_body || 'N/A'}`, size: 11 },
    {
      text: `Effective From: ${directive.effective_from}   |   Effective To: ${directive.effective_to || 'In Force'}`,
      size: 11
    },
    { text: `Document Attachment: ${attachment.file_name} (HR:PerformanceDirective)`, size: 10 },
    { text: '----------------------------------------------------------------------------', size: 10 }
  ];

  const summaryLines = wrapLine(
    directive.summary || 'Official policy instrument registered in Haleta ERP Performance Directives.'
  );
  for (const s of summaryLines) {
    lines.push({ text: s, size: 11 });
  }

  let y = 740;
  const streamParts: string[] = [];
  for (const line of lines) {
    const fontKey = line.bold ? '/F2' : '/F1';
    streamParts.push(`BT ${fontKey} ${line.size} Tf 50 ${y} Td (${sanitize(line.text)}) Tj ET`);
    y -= line.size + 8;
    if (y < 60) break;
  }

  const contentStream = streamParts.join('\n');
  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    `6 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}\nendstream\nendobj\n`
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// =============================================================================
//  Domain Helpers & Business Logic (Strictly Matching SQL Rules)
// =============================================================================

export function getDirectiveById(id: number | null | undefined) {
  if (!id) return null;
  return directivesStore.find((d) => d.id === id) || null;
}

export function getFrameworkById(id: number | null | undefined) {
  if (!id) return null;
  return frameworksStore.find((f) => f.id === id) || null;
}

export function getFrameworkPerspectives(frameworkId: number): PerspectiveRecord[] {
  return perspectivesStore
    .filter((p) => p.performance_framework_id === frameworkId)
    .sort((a, b) => a.order - b.order);
}

export function getFrameworkScorecardLevels(frameworkId: number): ScorecardLevelRecord[] {
  return scorecardLevelsStore
    .filter((l) => l.performance_framework_id === frameworkId)
    .sort((a, b) => a.order - b.order);
}

export function getFrameworkObjectiveLevels(frameworkId: number): ObjectiveLevelRecord[] {
  return objectiveLevelsStore
    .filter((l) => l.performance_framework_id === frameworkId)
    .sort((a, b) => a.depth - b.depth);
}

export function getFrameworkReadinessItems(
  frameworkId: number,
  entityId?: string | null
): PerformanceReadinessItemRecord[] {
  return readinessItemsStore
    .filter(
      (r) =>
        r.performance_framework_id === frameworkId ||
        (entityId && r.entity_id === entityId && r.performance_framework_id === null)
    )
    .sort((a, b) => a.order - b.order);
}

export function getNextId(list: Array<{ id: number }>): number {
  return list.reduce((max, r) => Math.max(max, r.id), 0) + 1;
}

export function generateCode(prefix: string, name: string): string {
  const slug = name
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 18);
  return `${prefix}_${slug || Date.now().toString().slice(-4)}`;
}

/**
 * Clone a platform seed or existing framework into a new tenant copy or next version.
 * Copies PerformanceFramework + all Perspective, ScorecardLevel (with remapped parent/counterparty IDs),
 * and ObjectiveLevel LINE rows.
 */
export function cloneFrameworkVersion(
  sourceId: number,
  options: {
    mode: 'clone_seed' | 'new_version';
    targetEntityId?: string | null;
    newCode?: string;
    newName?: string;
    effectiveFrom?: string;
    changeReason?: string;
  }
): PerformanceFrameworkRecord | null {
  const source = getFrameworkById(sourceId);
  if (!source) return null;

  const newFwId = getNextId(frameworksStore);
  const nowDate = new Date().toISOString().split('T')[0];

  const isNextVersion = options.mode === 'new_version';
  const entityId = isNextVersion ? source.entity_id : options.targetEntityId ?? '3';
  const code = isNextVersion
    ? source.code
    : options.newCode?.trim() || `${source.code}_CLONE`;

  const sameLineage = frameworksStore.filter(
    (f) => f.code === code && f.entity_id === entityId
  );
  const nextVer = sameLineage.reduce((max, f) => Math.max(max, f.version), 0) + 1;

  const newFw: PerformanceFrameworkRecord = {
    ...source,
    id: newFwId,
    uuid: `fw-${Date.now()}`,
    code,
    name: options.newName?.trim() || (isNextVersion ? source.name : `${source.name} Clone`),
    entity_id: entityId,
    cloned_from_id: source.id,
    version: isNextVersion ? nextVer : 1,
    effective_from: options.effectiveFrom || nowDate,
    effective_to: null,
    locked_at: null,
    change_reason:
      options.changeReason?.trim() ||
      (isNextVersion
        ? `New version cloned from v${source.version}`
        : `Cloned from seed ${source.code}`),
    publication_state_lookup_value_id: 'draft',
    published_at: null,
    published_by_employee_id: null,
    publication_workflow_id: null,
    service_deducting_leave_codes: [...source.service_deducting_leave_codes],
    is_system: false,
    status_lookup_value_id: entityId ? 'ACCEPT_FOR_THIS' : 'PENDING',
    state: 1,
    created_at: nowDate,
    updated_at: nowDate
  };

  frameworksStore.unshift(newFw);

  // Clone Perspectives
  const srcPersp = getFrameworkPerspectives(source.id);
  for (const p of srcPersp) {
    perspectivesStore.push({
      ...p,
      id: getNextId(perspectivesStore),
      uuid: `persp-${Date.now()}-${p.id}`,
      performance_framework_id: newFwId
    });
  }

  // Clone ScorecardLevels with parent_id & agreement_counterparty_scorecard_level_id remapping
  const srcLevels = getFrameworkScorecardLevels(source.id);
  const levelIdMap = new Map<number, number>();
  const clonedLevels: ScorecardLevelRecord[] = [];
  for (const lvl of srcLevels) {
    const mappedId = getNextId(scorecardLevelsStore) + clonedLevels.length;
    levelIdMap.set(lvl.id, mappedId);
    clonedLevels.push({
      ...lvl,
      id: mappedId,
      uuid: `sl-${Date.now()}-${lvl.id}`,
      performance_framework_id: newFwId
    });
  }
  for (const cl of clonedLevels) {
    cl.parent_id = cl.parent_id ? levelIdMap.get(cl.parent_id) ?? null : null;
    cl.agreement_counterparty_scorecard_level_id = cl.agreement_counterparty_scorecard_level_id
      ? levelIdMap.get(cl.agreement_counterparty_scorecard_level_id) ?? null
      : null;
    scorecardLevelsStore.push(cl);
  }

  // Clone ObjectiveLevels
  const srcObjLevels = getFrameworkObjectiveLevels(source.id);
  for (const ol of srcObjLevels) {
    objectiveLevelsStore.push({
      ...ol,
      id: getNextId(objectiveLevelsStore),
      uuid: `ol-${Date.now()}-${ol.id}`,
      performance_framework_id: newFwId
    });
  }

  return newFw;
}

/**
 * Computes readiness check results for a framework based on live Perspective / ScorecardLevel state
 * and stamps last_checked_at (and resolved_at if newly satisfied).
 */
export function runReadinessCheckEvaluation(entityId?: string, frameworkId?: number | null): number {
  const nowIso = new Date().toISOString();
  let updatedCount = 0;

  for (const item of readinessItemsStore) {
    if (entityId && item.entity_id !== entityId) continue;
    if (frameworkId && item.performance_framework_id !== null && item.performance_framework_id !== frameworkId) {
      continue;
    }

    item.last_checked_at = nowIso;
    updatedCount++;

    // Live evaluate schema-backed checks
    if (item.performance_framework_id) {
      const fw = getFrameworkById(item.performance_framework_id);
      if (fw) {
        if (item.check_lookup_value_id === 'perspectives' || item.check_lookup_value_id === 'perspective_weights') {
          if (!fw.uses_perspectives) {
            item.is_satisfied = true;
            item.detail = null;
          } else {
            const persps = getFrameworkPerspectives(fw.id).filter((p) => p.state === 1);
            const sum = persps.reduce((acc, p) => acc + (Number(p.default_weight_percent) || 0), 0);
            const missingDefault = persps.find((p) => p.default_weight_percent === null);
            if (persps.length === 0) {
              item.is_satisfied = false;
              item.detail = 'No active perspectives configured';
            } else if (fw.uses_weights && missingDefault) {
              item.is_satisfied = false;
              item.detail = `${missingDefault.code} has no default weight`;
            } else if (fw.uses_weights && Math.abs(sum - fw.weight_total) > 0.01) {
              item.is_satisfied = false;
              item.detail = `Default perspective weights sum to ${sum.toFixed(2)}% (expected ${fw.weight_total.toFixed(2)}%)`;
            } else {
              item.is_satisfied = true;
              item.detail = null;
            }
          }
        } else if (item.check_lookup_value_id === 'scorecard_levels') {
          const levels = getFrameworkScorecardLevels(fw.id).filter((l) => l.state === 1);
          if (levels.length === 0) {
            item.is_satisfied = false;
            item.detail = 'At least one active scorecard level is required';
          } else {
            item.is_satisfied = true;
            item.detail = null;
          }
        }
      }
    }

    if (item.is_satisfied && !item.resolved_at) {
      item.resolved_at = nowIso;
      item.resolved_by_employee_id = '14';
    }
  }

  return updatedCount;
}

/**
 * Checks whether a framework has any blocking, unsatisfied, unwaived readiness items.
 */
export function getBlockingReadinessGaps(framework: PerformanceFrameworkRecord): PerformanceReadinessItemRecord[] {
  const items = getFrameworkReadinessItems(framework.id, framework.entity_id);
  return items.filter(
    (item) => item.state === 1 && item.is_blocking && !item.is_satisfied && !item.waived_at
  );
}

/**
 * Formats a human-readable retention rule sentence (J1 Stage 5 design response).
 */
export function formatRetentionPolicySentence(rule: PerformanceRecordRetentionRuleRecord): string {
  const anchor = getOptionLabel(retentionAnchorOptions, rule.retention_from_lookup_value_id).toLowerCase();
  const disposal = getOptionLabel(retentionDisposalOptions, rule.disposal_action_lookup_value_id).toLowerCase();
  const holdText = rule.is_legal_hold_exempt
    ? 'Exempt from grievance/appeal legal holds.'
    : 'Kept past window while referenced by a grievance or appeal.';
  return `${rule.record_class} records are retained for ${rule.retention_years} year${rule.retention_years === 1 ? '' : 's'} from ${anchor}, then ${disposal}. ${holdText}`;
}

// Default perspective band colour (data value, not a CSS colour).
export const DEFAULT_PERSPECTIVE_COLOUR = '#0B529C';

// ─── Lookups used by Strategy, Measures and Governance pages ─────────────────
export const perspectiveColourOptions = [
  { value: '#0B529C', label: 'Brand Blue' },
  { value: '#009966', label: 'Emerald' },
  { value: '#E17100', label: 'Amber' },
  { value: '#8200DB', label: 'Purple' },
  { value: '#0069A8', label: 'Ocean' }
];

export function getFrameworkName(id: number | null | undefined): string {
  if (!id) return '—';
  const framework = getFrameworkById(id);
  return framework ? `${framework.name} (v${framework.version})` : `Framework #${id}`;
}

export function getDirectiveName(id: number | null | undefined): string {
  if (!id) return 'None';
  return getDirectiveById(id)?.name || `Directive #${id}`;
}

export function getPerspectiveName(id: number | null | undefined): string {
  if (!id) return '—';
  return perspectivesStore.find((p) => p.id === id)?.name || `Perspective #${id}`;
}
