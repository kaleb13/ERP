import { ref } from 'vue';
import type { BadgeColor } from '../../../components/common/ui/BaseBadge.vue';
import type { LookupShareStatus } from './d1Shared';

// ═════════════════════════════════════════════════════════════════════════════
// GROUP 1 — FRAMEWORK & SETUP (9 tables: 14.1 [8] + 14.2 [1])
// Source: PMS/Designer 1 - hr_pms-v9.sql
// Page 1.1 (PerformanceFramework, Perspective, ScorecardLevel, ObjectiveLevel)
// aligned 100% with hr_pms-v9.sql sections 14.0.1 & 14.1.
// ═════════════════════════════════════════════════════════════════════════════

export type FrameworkType = 'balanced_scorecard' | 'results_based' | 'kpi' | 'okr' | 'hybrid';
export type FrameworkPubState = 'draft' | 'pending_approval' | 'published' | 'superseded';
export type PerformancePeriodType = 'strategic' | 'annual' | 'half_year' | 'quarter' | 'month';
export type AnnualResultMethod = 'average_of_periods' | 'last_period' | 'weighted_periods';
export type ShortServiceRule = 'carry_forward_previous' | 'prorate' | 'skip';
export type WeightMode = 'share_of_parent' | 'share_of_total';
export type TrackingDepth = 'quarter' | 'month' | 'half_month' | 'week' | 'day';
export type DistributionPolicy = 'none' | 'advisory' | 'justify' | 'enforce';
export type DistributionScope = 'entity' | 'organization_unit';
export type SliceMatchMode = 'first_match' | 'explicit_only';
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
export type DirectiveType =
  | 'directive'
  | 'development_plan'
  | 'sector_strategy'
  | 'proclamation'
  | 'regulation'
  | 'international_commitment'
  | 'group_strategy'
  | 'other';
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
export type ReadinessState = 'satisfied' | 'waived' | 'blocking' | 'warning';
export type RetentionAnchor = 'period_end' | 'approval_date' | 'signature_date' | 'separation_date';
export type RetentionAction = 'archive' | 'anonymise' | 'destroy' | 'keep_forever';

export interface PerformanceDirectiveRecord {
  id: number;
  code: string;
  name: string;
  directive_number: string;
  issuing_body: string;
  issued_date: string | null;
  instrument_type: DirectiveType;
  parent_id: number | null;
  effective_from: string;
  effective_to: string | null;
  superseded_by_id: number | null;
  summary: string;
  entity_id: number | null;
  is_system: boolean;
  status: LookupShareStatus;
  state: 'active' | 'inactive';
}

export interface InitiativeCriterionRecord {
  id: number;
  performance_framework_id: number | null;
  code: string;
  name: string;
  description: string;
  weight_percent: number;
  max_points: number;
  entity_id: number | null;
  status: LookupShareStatus;
  state: 'active' | 'inactive';
}

export interface RetentionRuleRecord {
  id: number;
  code: string;
  name: string;
  record_class: string;
  retention_years: number;
  performance_framework_id: number | null;
  retention_from: RetentionAnchor;
  disposal_action: RetentionAction;
  is_legal_hold_exempt: boolean;
  note: string;
  performance_directive_id: number | null;
  entity_id: number | null;
  is_system: boolean;
  status: LookupShareStatus;
  state: 'active' | 'inactive';
}

export interface PerspectiveRow {
  id: number;
  performance_framework_id: number;
  code: string;
  name: string;
  description: string;
  role: PerspectiveRole;
  order: number;
  min_weight_percent: number | null;
  max_weight_percent: number | null;
  default_weight_percent: number | null;
  colour: string;
}

export interface ScorecardLevelRow {
  id: number;
  performance_framework_id: number;
  code: string;
  name: string;
  subject_type: ScorecardSubject;
  parent_id: number | null;
  order: number;
  period_type: PerformancePeriodType;
  requires_agreement: boolean;
  perspectives_locked: boolean;
  planning_mode: PlanningMode;
  requires_self_assessment: boolean;
  min_objectives: number | null;
  max_objectives: number | null;
  min_measures: number | null;
  max_measures: number | null;
  min_aligned_objectives: number | null;
}

export interface ObjectiveLevelRow {
  id: number;
  performance_framework_id: number;
  code: string;
  name: string;
  depth: number;
  carries_measures: boolean;
  measures_on_parent: boolean;
  is_cascaded: boolean;
  requires_assignment: boolean;
}

export interface PerformanceFrameworkRecord {
  id: number;
  code: string;
  name: string;
  description: string;
  framework_type: FrameworkType;
  performance_directive_id: number | null;
  entity_id: number | null;
  cloned_from_id: number | null;
  version: number;
  effective_from: string;
  effective_to: string | null;
  locked_at: string | null;
  change_reason: string;
  publication_state: FrameworkPubState;
  published_at: string | null;
  published_by_employee_id: number | null;
  forbid_self_approval: boolean;
  uses_capacity_check: boolean;
  achievement_cap_percent: number | null;
  achievement_floor_percent: number | null;
  score_max: number;
  evaluation_period_type: PerformancePeriodType;
  strategic_horizon_years: number | null;
  annual_result_method: AnnualResultMethod;
  agreement_due_days: number | null;
  evaluation_due_days: number | null;
  min_service_months: number | null;
  short_service_rule: ShortServiceRule | null;
  tracking_depth: TrackingDepth;
  uses_perspectives: boolean;
  uses_weights: boolean;
  uses_team_review: boolean;
  team_type: string | null;
  team_min_members: number | null;
  team_max_members: number | null;
  uses_stakeholder_evaluation: boolean;
  distribution_policy: DistributionPolicy;
  distribution_scope: DistributionScope | null;
  uses_incentive: boolean;
  uses_measure_dimensions: boolean;
  uses_measure_standards: boolean;
  slice_match: SliceMatchMode;
  weight_mode: WeightMode;
  weight_total: number;
  default_scoring_method: MeasureScoringMethod | null;
  bonus_cap_percent: number | null;
  report_accept_note_required: boolean;
  max_themes: number | null;
  max_objectives: number | null;
  max_measures: number | null;
  min_objectives: number | null;
  min_measures: number | null;
  is_system: boolean;
  status: LookupShareStatus;
  state: 'active' | 'inactive';
}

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

export interface PerformanceReadinessItemRecord {
  id: number;
  entity_id: number;
  performance_framework_id: number | null;
  check_key: string;
  is_blocking: boolean;
  is_satisfied: boolean;
  detail: string;
  last_checked_at: string | null;
  resolved_at: string | null;
  resolved_by_employee_id: number | null;
  waived_at: string | null;
  waived_by_employee_id: number | null;
  waiver_reason: string;
  order: number;
  state: 'active' | 'inactive';
}

// ─── Authoritative Option Catalogs (14.0.1) ──────────────────────────────────
export const frameworkTypeOptions = [
  { value: 'balanced_scorecard', label: 'Balanced Scorecard' },
  { value: 'results_based', label: 'Results Based' },
  { value: 'kpi', label: 'KPI' },
  { value: 'okr', label: 'OKR' },
  { value: 'hybrid', label: 'Hybrid' }
];

export const frameworkPubStateOptions: Array<{ value: FrameworkPubState; label: string }> = [
  { value: 'draft', label: 'Draft' },
  { value: 'pending_approval', label: 'Pending Approval' },
  { value: 'published', label: 'Published' },
  { value: 'superseded', label: 'Superseded' }
];

export const periodTypeOptions = [
  { value: 'strategic', label: 'Strategic' },
  { value: 'annual', label: 'Annual' },
  { value: 'half_year', label: 'Half Year' },
  { value: 'quarter', label: 'Quarter' },
  { value: 'month', label: 'Month' }
];

export const annualResultMethodOptions = [
  { value: 'average_of_periods', label: 'Average of Periods' },
  { value: 'last_period', label: 'Last Period' },
  { value: 'weighted_periods', label: 'Weighted Periods' }
];

export const shortServiceRuleOptions = [
  { value: 'carry_forward_previous', label: 'Carry Forward' },
  { value: 'prorate', label: 'Prorate' },
  { value: 'skip', label: 'Skip' }
];

export const weightModeOptions = [
  { value: 'share_of_parent', label: 'Share of Parent' },
  { value: 'share_of_total', label: 'Share of Total' }
];

export const trackingDepthOptions = [
  { value: 'quarter', label: 'Quarter' },
  { value: 'month', label: 'Month' },
  { value: 'half_month', label: 'Half Month' },
  { value: 'week', label: 'Week' },
  { value: 'day', label: 'Day' }
];

export const distributionPolicyOptions = [
  { value: 'none', label: 'None' },
  { value: 'advisory', label: 'Advisory' },
  { value: 'justify', label: 'Justify' },
  { value: 'enforce', label: 'Enforce' }
];

export const distributionScopeOptions = [
  { value: 'entity', label: 'Entity' },
  { value: 'organization_unit', label: 'Org Unit' }
];

export const sliceMatchOptions = [
  { value: 'first_match', label: 'First Match' },
  { value: 'explicit_only', label: 'Explicit Only' }
];

export const scoringMethodOptions = [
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

export const teamTypeOptions = [
  { value: 'change_army_1to5', label: 'Change Army (1-to-5)' },
  { value: 'squad', label: 'Squad' },
  { value: 'shift_crew', label: 'Shift Crew' },
  { value: 'quality_circle', label: 'Quality Circle' },
  { value: 'project_team', label: 'Project Team' },
  { value: 'other', label: 'Other' }
];

export const perspectiveRoleOptions = [
  { value: 'goal', label: 'Goal' },
  { value: 'constraint', label: 'Constraint' },
  { value: 'enabler', label: 'Enabler' }
];

export const scorecardSubjectOptions = [
  { value: 'entity', label: 'Entity' },
  { value: 'organization_unit', label: 'Org Unit' },
  { value: 'committee', label: 'Committee' },
  { value: 'team', label: 'Team' },
  { value: 'initiative', label: 'Initiative' },
  { value: 'employee', label: 'Employee' },
  { value: 'strategic_theme', label: 'Strategic Theme' }
];

export const planningModeOptions = [
  { value: 'assigned_top_down', label: 'Top Down' },
  { value: 'self_drafted', label: 'Self Drafted' },
  { value: 'negotiated', label: 'Negotiated' }
];

export const directiveTypeOptions = [
  { value: 'directive', label: 'Directive' },
  { value: 'development_plan', label: 'Development Plan' },
  { value: 'sector_strategy', label: 'Sector Strategy' },
  { value: 'proclamation', label: 'Proclamation' },
  { value: 'regulation', label: 'Regulation' },
  { value: 'international_commitment', label: 'Commitment' },
  { value: 'group_strategy', label: 'Group Strategy' },
  { value: 'other', label: 'Other' }
];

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

export const readinessStateOptions: Array<{ value: ReadinessState; label: string }> = [
  { value: 'satisfied', label: 'Satisfied' },
  { value: 'waived', label: 'Waived' },
  { value: 'blocking', label: 'Blocking' },
  { value: 'warning', label: 'Warning' }
];

export const readinessCheckLabels: Record<string, string> = {
  fiscal_calendar: 'Fiscal Calendar',
  performance_cycle: 'Performance Cycle',
  perspectives: 'Perspectives',
  perspective_weights: 'Perspective Weights',
  rating_bands: 'Rating Bands',
  scorecard_levels: 'Scorecard Levels',
  forms: 'Registered Forms',
  employee_master: 'Employee Master',
  notification_gateway: 'Notification Gateway'
};

export const retentionAnchorOptions = [
  { value: 'period_end', label: 'Period End' },
  { value: 'approval_date', label: 'Approval Date' },
  { value: 'signature_date', label: 'Signature Date' },
  { value: 'separation_date', label: 'Separation Date' }
];

export const retentionActionOptions = [
  { value: 'archive', label: 'Archive' },
  { value: 'anonymise', label: 'Anonymise' },
  { value: 'destroy', label: 'Destroy' },
  { value: 'keep_forever', label: 'Keep Forever' }
];

export const perspectiveColourOptions = [
  { value: '#0B529C', label: 'Brand Blue' },
  { value: '#009966', label: 'Emerald' },
  { value: '#E17100', label: 'Amber' },
  { value: '#8200DB', label: 'Purple' },
  { value: '#0069A8', label: 'Ocean' }
];

// ─── Seeded Stores (aligned with hr_pms-v9.sql example rows) ─────────────────
export const directivesStore = ref<PerformanceDirectiveRecord[]>([
  {
    id: 1,
    code: 'ET_DIR_404_2021',
    name: 'Civil Service Directive 404',
    directive_number: '404/2021',
    issuing_body: 'Civil Service Commission',
    issued_date: '2021-07-08',
    instrument_type: 'directive',
    parent_id: null,
    effective_from: '2021-07-08',
    effective_to: null,
    superseded_by_id: null,
    summary: 'Governs public sector BSC planning, half-year evaluations, and appeals.',
    entity_id: null,
    is_system: true,
    status: 'ACCEPT_FOR_ALL',
    state: 'active'
  },
  {
    id: 2,
    code: 'ET_DIR_308_2014',
    name: 'Civil Service Directive 308',
    directive_number: '308/2014',
    issuing_body: 'Civil Service Commission',
    issued_date: '2014-07-08',
    instrument_type: 'directive',
    parent_id: null,
    effective_from: '2014-07-08',
    effective_to: '2021-07-07',
    superseded_by_id: 1,
    summary: 'Superseded predecessor directive replaced by 404/2021.',
    entity_id: null,
    is_system: true,
    status: 'ACCEPT_FOR_ALL',
    state: 'inactive'
  },
  {
    id: 3,
    code: 'ET_TYDP_2021_2030',
    name: 'Ten-Year Development Plan',
    directive_number: 'TYDP-2030',
    issuing_body: 'Planning Commission',
    issued_date: '2021-07-08',
    instrument_type: 'development_plan',
    parent_id: null,
    effective_from: '2021-07-08',
    effective_to: '2030-07-07',
    superseded_by_id: null,
    summary: 'National ten-year development horizon.',
    entity_id: null,
    is_system: true,
    status: 'ACCEPT_FOR_ALL',
    state: 'active'
  },
  {
    id: 4,
    code: 'ET_TRADE_STRAT',
    name: 'Trade Sector Strategy',
    directive_number: 'TSS-2022',
    issuing_body: 'Ministry of Trade',
    issued_date: '2022-07-08',
    instrument_type: 'sector_strategy',
    parent_id: 3,
    effective_from: '2022-07-08',
    effective_to: '2030-07-07',
    superseded_by_id: null,
    summary: 'Digital trade licensing and fair market oversight strategy.',
    entity_id: null,
    is_system: true,
    status: 'ACCEPT_FOR_ALL',
    state: 'active'
  },
  {
    id: 5,
    code: 'HALETA_PERF_MANUAL',
    name: 'Haleta Performance Manual',
    directive_number: 'HB-POL-012',
    issuing_body: 'Haleta Board',
    issued_date: '2026-07-01',
    instrument_type: 'group_strategy',
    parent_id: null,
    effective_from: '2026-07-08',
    effective_to: null,
    superseded_by_id: null,
    summary: 'Group-wide corporate balanced scorecard and incentive policy.',
    entity_id: 3,
    is_system: false,
    status: 'ACCEPT_FOR_THIS',
    state: 'active'
  }
]);

export const initiativeCriteriaStore = ref<InitiativeCriterionRecord[]>([
  { id: 1, performance_framework_id: null, code: 'STRATEGY_LINK', name: 'Linkage to Strategy', description: 'Direct contribution to priority strategic objectives.', weight_percent: 45, max_points: 10, entity_id: null, status: 'ACCEPT_FOR_ALL', state: 'active' },
  { id: 2, performance_framework_id: null, code: 'NPV', name: 'Net Present Value', description: 'Expected financial or citizen return over lifecycle.', weight_percent: 15, max_points: 10, entity_id: null, status: 'ACCEPT_FOR_ALL', state: 'active' },
  { id: 3, performance_framework_id: null, code: 'TOTAL_COST', name: 'Total Cost', description: 'Total capital and operating outlay required.', weight_percent: 10, max_points: 10, entity_id: null, status: 'ACCEPT_FOR_ALL', state: 'active' },
  { id: 4, performance_framework_id: null, code: 'KEY_PERSONNEL', name: 'Resource Requirements', description: 'Staffing and specialized skill availability.', weight_percent: 10, max_points: 10, entity_id: null, status: 'ACCEPT_FOR_ALL', state: 'active' },
  { id: 5, performance_framework_id: null, code: 'TIME_TO_COMPLETE', name: 'Time to Complete', description: 'Speed of execution and early wins.', weight_percent: 10, max_points: 10, entity_id: null, status: 'ACCEPT_FOR_ALL', state: 'active' },
  { id: 6, performance_framework_id: null, code: 'DEPENDENCIES', name: 'Dependencies', description: 'Cross-unit or external prerequisites.', weight_percent: 10, max_points: 10, entity_id: null, status: 'ACCEPT_FOR_ALL', state: 'active' }
]);

export const retentionRulesStore = ref<RetentionRuleRecord[]>([
  { id: 1, code: 'RET_APPRAISAL', name: 'Appraisal Records', record_class: 'Appraisal', retention_years: 10, performance_framework_id: null, retention_from: 'separation_date', disposal_action: 'archive', is_legal_hold_exempt: false, note: 'Civil service archive mandate.', performance_directive_id: 1, entity_id: null, is_system: true, status: 'ACCEPT_FOR_ALL', state: 'active' },
  { id: 2, code: 'RET_AGREEMENT', name: 'Signed Agreements', record_class: 'PerformanceAgreement', retention_years: 10, performance_framework_id: null, retention_from: 'separation_date', disposal_action: 'archive', is_legal_hold_exempt: false, note: 'Contractual audit record.', performance_directive_id: 1, entity_id: null, is_system: true, status: 'ACCEPT_FOR_ALL', state: 'active' },
  { id: 3, code: 'RET_ACTUAL', name: 'Measure Readings', record_class: 'ScorecardMeasureActual', retention_years: 7, performance_framework_id: null, retention_from: 'period_end', disposal_action: 'archive', is_legal_hold_exempt: false, note: 'Financial audit retention.', performance_directive_id: null, entity_id: null, is_system: true, status: 'ACCEPT_FOR_ALL', state: 'active' },
  { id: 4, code: 'RET_EVIDENCE', name: 'Appraisal Attachments', record_class: 'DocumentAttachment:HR:Appraisal', retention_years: 10, performance_framework_id: null, retention_from: 'separation_date', disposal_action: 'archive', is_legal_hold_exempt: false, note: 'Supporting evidence files.', performance_directive_id: 1, entity_id: null, is_system: true, status: 'ACCEPT_FOR_ALL', state: 'active' },
  { id: 5, code: 'RET_REVIEW', name: 'Review Minutes', record_class: 'PerformanceReview', retention_years: 5, performance_framework_id: 2, retention_from: 'period_end', disposal_action: 'destroy', is_legal_hold_exempt: true, note: 'Corporate internal policy.', performance_directive_id: 5, entity_id: 3, is_system: false, status: 'ACCEPT_FOR_THIS', state: 'active' }
]);

export const frameworksStore = ref<PerformanceFrameworkRecord[]>([
  {
    id: 1,
    code: 'ET_DIRECTIVE_404',
    name: 'Directive 404 Seed',
    description: 'Platform seed implementing Civil Service Directive 404 with half-year evaluation and peer change-army review.',
    framework_type: 'balanced_scorecard',
    performance_directive_id: 1,
    entity_id: null,
    cloned_from_id: null,
    version: 1,
    effective_from: '2026-07-08',
    effective_to: null,
    locked_at: null,
    change_reason: '',
    publication_state: 'published',
    published_at: '2026-07-01',
    published_by_employee_id: 201,
    forbid_self_approval: true,
    uses_capacity_check: true,
    achievement_cap_percent: 120,
    achievement_floor_percent: 0,
    score_max: 100,
    evaluation_period_type: 'half_year',
    strategic_horizon_years: 5,
    annual_result_method: 'average_of_periods',
    agreement_due_days: 14,
    evaluation_due_days: 15,
    min_service_months: 3,
    short_service_rule: 'prorate',
    tracking_depth: 'day',
    uses_perspectives: true,
    uses_weights: true,
    uses_team_review: true,
    team_type: 'change_army_1to5',
    team_min_members: 3,
    team_max_members: 5,
    uses_stakeholder_evaluation: true,
    distribution_policy: 'justify',
    distribution_scope: 'organization_unit',
    uses_incentive: false,
    uses_measure_dimensions: false,
    uses_measure_standards: true,
    slice_match: 'first_match',
    weight_mode: 'share_of_total',
    weight_total: 100,
    default_scoring_method: 'capped_linear',
    bonus_cap_percent: null,
    report_accept_note_required: true,
    max_themes: 5,
    max_objectives: 12,
    max_measures: 24,
    min_objectives: 2,
    min_measures: 2,
    is_system: true,
    status: 'ACCEPT_FOR_ALL',
    state: 'active'
  },
  {
    id: 2,
    code: 'CORPORATE_BSC',
    name: 'Corporate BSC Seed',
    description: 'Platform corporate balanced scorecard with annual appraisal, tiered scoring, and variable-pay hooks.',
    framework_type: 'balanced_scorecard',
    performance_directive_id: 2,
    entity_id: null,
    cloned_from_id: null,
    version: 1,
    effective_from: '2026-07-08',
    effective_to: null,
    locked_at: null,
    change_reason: '',
    publication_state: 'published',
    published_at: '2026-07-01',
    published_by_employee_id: 7,
    forbid_self_approval: true,
    uses_capacity_check: false,
    achievement_cap_percent: 150,
    achievement_floor_percent: 0,
    score_max: 100,
    evaluation_period_type: 'annual',
    strategic_horizon_years: 3,
    annual_result_method: 'weighted_periods',
    agreement_due_days: 20,
    evaluation_due_days: 30,
    min_service_months: 6,
    short_service_rule: 'prorate',
    tracking_depth: 'month',
    uses_perspectives: true,
    uses_weights: true,
    uses_team_review: false,
    team_type: null,
    team_min_members: null,
    team_max_members: null,
    uses_stakeholder_evaluation: true,
    distribution_policy: 'none',
    distribution_scope: null,
    uses_incentive: true,
    uses_measure_dimensions: false,
    uses_measure_standards: false,
    slice_match: 'explicit_only',
    weight_mode: 'share_of_parent',
    weight_total: 100,
    default_scoring_method: 'tiered',
    bonus_cap_percent: 10,
    report_accept_note_required: false,
    max_themes: 4,
    max_objectives: 10,
    max_measures: 20,
    min_objectives: 3,
    min_measures: 3,
    is_system: true,
    status: 'ACCEPT_FOR_ALL',
    state: 'active'
  },
  {
    id: 3,
    code: 'RBM_LOGFRAME',
    name: 'RBM LogFrame Seed',
    description: 'Results-based management seed for NGO programmes and donor reporting.',
    framework_type: 'results_based',
    performance_directive_id: 3,
    entity_id: null,
    cloned_from_id: null,
    version: 1,
    effective_from: '2026-01-01',
    effective_to: null,
    locked_at: null,
    change_reason: '',
    publication_state: 'published',
    published_at: '2026-01-01',
    published_by_employee_id: 301,
    forbid_self_approval: true,
    uses_capacity_check: false,
    achievement_cap_percent: 100,
    achievement_floor_percent: 0,
    score_max: 100,
    evaluation_period_type: 'annual',
    strategic_horizon_years: 3,
    annual_result_method: 'last_period',
    agreement_due_days: 30,
    evaluation_due_days: 20,
    min_service_months: 3,
    short_service_rule: 'skip',
    tracking_depth: 'quarter',
    uses_perspectives: false,
    uses_weights: true,
    uses_team_review: false,
    team_type: null,
    team_min_members: null,
    team_max_members: null,
    uses_stakeholder_evaluation: true,
    distribution_policy: 'none',
    distribution_scope: null,
    uses_incentive: false,
    uses_measure_dimensions: true,
    uses_measure_standards: false,
    slice_match: 'first_match',
    weight_mode: 'share_of_parent',
    weight_total: 100,
    default_scoring_method: 'linear',
    bonus_cap_percent: null,
    report_accept_note_required: false,
    max_themes: 6,
    max_objectives: 15,
    max_measures: 30,
    min_objectives: 1,
    min_measures: 1,
    is_system: true,
    status: 'ACCEPT_FOR_ALL',
    state: 'active'
  },
  {
    id: 4,
    code: 'DIMENSIONAL_BSC',
    name: 'Dimensional BSC Seed',
    description: 'Balanced scorecard variant capturing quality, time, quantity, and cost dimensions on every measure.',
    framework_type: 'balanced_scorecard',
    performance_directive_id: null,
    entity_id: null,
    cloned_from_id: null,
    version: 1,
    effective_from: '2026-07-08',
    effective_to: null,
    locked_at: null,
    change_reason: '',
    publication_state: 'draft',
    published_at: null,
    published_by_employee_id: null,
    forbid_self_approval: true,
    uses_capacity_check: false,
    achievement_cap_percent: 120,
    achievement_floor_percent: 0,
    score_max: 100,
    evaluation_period_type: 'half_year',
    strategic_horizon_years: 5,
    annual_result_method: 'average_of_periods',
    agreement_due_days: 15,
    evaluation_due_days: 15,
    min_service_months: 3,
    short_service_rule: 'carry_forward_previous',
    tracking_depth: 'month',
    uses_perspectives: true,
    uses_weights: true,
    uses_team_review: false,
    team_type: null,
    team_min_members: null,
    team_max_members: null,
    uses_stakeholder_evaluation: false,
    distribution_policy: 'advisory',
    distribution_scope: 'entity',
    uses_incentive: false,
    uses_measure_dimensions: true,
    uses_measure_standards: true,
    slice_match: 'first_match',
    weight_mode: 'share_of_total',
    weight_total: 100,
    default_scoring_method: 'banded_level',
    bonus_cap_percent: null,
    report_accept_note_required: false,
    max_themes: 4,
    max_objectives: 10,
    max_measures: 20,
    min_objectives: 2,
    min_measures: 2,
    is_system: true,
    status: 'PENDING',
    state: 'active'
  },
  {
    id: 5,
    code: 'FTB_404',
    name: 'FTB Directive 404',
    description: 'Federal Trade Bureau tenant clone locked after FY2018EC planning started.',
    framework_type: 'balanced_scorecard',
    performance_directive_id: 1,
    entity_id: 20,
    cloned_from_id: 1,
    version: 1,
    effective_from: '2026-07-08',
    effective_to: null,
    locked_at: '2026-07-08',
    change_reason: 'Cloned from ET_DIRECTIVE_404 v1 for Federal Trade Bureau launch.',
    publication_state: 'published',
    published_at: '2026-07-06',
    published_by_employee_id: 201,
    forbid_self_approval: true,
    uses_capacity_check: true,
    achievement_cap_percent: 120,
    achievement_floor_percent: 0,
    score_max: 100,
    evaluation_period_type: 'half_year',
    strategic_horizon_years: 5,
    annual_result_method: 'average_of_periods',
    agreement_due_days: 14,
    evaluation_due_days: 15,
    min_service_months: 3,
    short_service_rule: 'prorate',
    tracking_depth: 'day',
    uses_perspectives: true,
    uses_weights: true,
    uses_team_review: true,
    team_type: 'change_army_1to5',
    team_min_members: 3,
    team_max_members: 5,
    uses_stakeholder_evaluation: true,
    distribution_policy: 'justify',
    distribution_scope: 'organization_unit',
    uses_incentive: false,
    uses_measure_dimensions: false,
    uses_measure_standards: true,
    slice_match: 'first_match',
    weight_mode: 'share_of_total',
    weight_total: 100,
    default_scoring_method: 'capped_linear',
    bonus_cap_percent: null,
    report_accept_note_required: true,
    max_themes: 5,
    max_objectives: 12,
    max_measures: 24,
    min_objectives: 2,
    min_measures: 2,
    is_system: false,
    status: 'ACCEPT_FOR_THIS',
    state: 'active'
  }
]);

export const perspectivesStore = ref<PerspectiveRow[]>([
  { id: 1, performance_framework_id: 1, code: 'CUSTOMER', name: 'Customer / Citizen', description: 'What outcomes do citizens and traders expect?', role: 'goal', order: 1, min_weight_percent: 20, max_weight_percent: 25, default_weight_percent: 25, colour: '#0B529C' },
  { id: 2, performance_framework_id: 1, code: 'FINANCE', name: 'Finance', description: 'How efficiently is the public budget utilized?', role: 'constraint', order: 2, min_weight_percent: 10, max_weight_percent: 15, default_weight_percent: 15, colour: '#009966' },
  { id: 3, performance_framework_id: 1, code: 'INTERNAL_PROCESS', name: 'Internal Process', description: 'Which core processes must excel?', role: 'enabler', order: 3, min_weight_percent: 30, max_weight_percent: 40, default_weight_percent: 35, colour: '#E17100' },
  { id: 4, performance_framework_id: 1, code: 'LEARNING_GROWTH', name: 'Learning & Growth', description: 'What capabilities sustain improvement?', role: 'enabler', order: 4, min_weight_percent: 20, max_weight_percent: 30, default_weight_percent: 25, colour: '#8200DB' },
  { id: 5, performance_framework_id: 5, code: 'CUSTOMER', name: 'Customer / Citizen', description: 'Citizen trust and service turnaround.', role: 'goal', order: 1, min_weight_percent: 20, max_weight_percent: 25, default_weight_percent: 25, colour: '#0B529C' },
  { id: 6, performance_framework_id: 5, code: 'FINANCE', name: 'Finance', description: 'Budget execution discipline.', role: 'constraint', order: 2, min_weight_percent: 10, max_weight_percent: 15, default_weight_percent: 15, colour: '#009966' },
  { id: 7, performance_framework_id: 5, code: 'INTERNAL_PROCESS', name: 'Internal Process', description: 'Licensing and inspection cycle efficiency.', role: 'enabler', order: 3, min_weight_percent: 30, max_weight_percent: 40, default_weight_percent: 35, colour: '#E17100' },
  { id: 8, performance_framework_id: 5, code: 'LEARNING_GROWTH', name: 'Learning & Growth', description: 'Digital workforce readiness.', role: 'enabler', order: 4, min_weight_percent: 20, max_weight_percent: 30, default_weight_percent: 25, colour: '#8200DB' },
  { id: 9, performance_framework_id: 2, code: 'FINANCE', name: 'Financial', description: 'Revenue, margin, and capital return.', role: 'goal', order: 1, min_weight_percent: 25, max_weight_percent: 45, default_weight_percent: 35, colour: '#009966' },
  { id: 10, performance_framework_id: 2, code: 'CUSTOMER', name: 'Customer', description: 'Retention, growth, and NPS.', role: 'goal', order: 2, min_weight_percent: 20, max_weight_percent: 35, default_weight_percent: 25, colour: '#0B529C' },
  { id: 11, performance_framework_id: 2, code: 'INTERNAL', name: 'Internal Operations', description: 'Process speed and quality.', role: 'enabler', order: 3, min_weight_percent: 20, max_weight_percent: 35, default_weight_percent: 25, colour: '#E17100' },
  { id: 12, performance_framework_id: 2, code: 'LEARNING', name: 'People & Tech', description: 'Talent, culture, and platform readiness.', role: 'enabler', order: 4, min_weight_percent: 10, max_weight_percent: 25, default_weight_percent: 15, colour: '#8200DB' },
  { id: 13, performance_framework_id: 3, code: 'OUTCOME', name: 'Outcomes', description: 'Expected changes among beneficiaries.', role: 'goal', order: 1, min_weight_percent: null, max_weight_percent: null, default_weight_percent: 100, colour: '#0069A8' }
]);

export const scorecardLevelsStore = ref<ScorecardLevelRow[]>([
  { id: 1, performance_framework_id: 1, code: 'ORGANISATION', name: 'Organisation', subject_type: 'entity', parent_id: null, order: 1, period_type: 'annual', requires_agreement: false, perspectives_locked: false, planning_mode: 'assigned_top_down', requires_self_assessment: false, min_objectives: 4, max_objectives: 12, min_measures: 4, max_measures: 24, min_aligned_objectives: 0 },
  { id: 2, performance_framework_id: 1, code: 'WORK_PROCESS', name: 'Work Process', subject_type: 'organization_unit', parent_id: 1, order: 2, period_type: 'annual', requires_agreement: true, perspectives_locked: true, planning_mode: 'negotiated', requires_self_assessment: false, min_objectives: 3, max_objectives: 8, min_measures: 3, max_measures: 16, min_aligned_objectives: 2 },
  { id: 3, performance_framework_id: 1, code: 'INDIVIDUAL', name: 'Individual', subject_type: 'employee', parent_id: 2, order: 3, period_type: 'half_year', requires_agreement: true, perspectives_locked: true, planning_mode: 'self_drafted', requires_self_assessment: true, min_objectives: 2, max_objectives: 6, min_measures: 2, max_measures: 10, min_aligned_objectives: 1 },
  { id: 4, performance_framework_id: 1, code: 'PEER_GROUP', name: 'Peer Group', subject_type: 'team', parent_id: 2, order: 3, period_type: 'quarter', requires_agreement: false, perspectives_locked: true, planning_mode: 'assigned_top_down', requires_self_assessment: false, min_objectives: 2, max_objectives: 5, min_measures: 2, max_measures: 8, min_aligned_objectives: 1 },
  { id: 5, performance_framework_id: 5, code: 'ORGANISATION', name: 'Bureau', subject_type: 'entity', parent_id: null, order: 1, period_type: 'annual', requires_agreement: false, perspectives_locked: false, planning_mode: 'assigned_top_down', requires_self_assessment: false, min_objectives: 4, max_objectives: 12, min_measures: 4, max_measures: 24, min_aligned_objectives: 0 },
  { id: 6, performance_framework_id: 5, code: 'WORK_PROCESS', name: 'Process Unit', subject_type: 'organization_unit', parent_id: 5, order: 2, period_type: 'annual', requires_agreement: true, perspectives_locked: true, planning_mode: 'negotiated', requires_self_assessment: false, min_objectives: 3, max_objectives: 8, min_measures: 3, max_measures: 16, min_aligned_objectives: 2 },
  { id: 7, performance_framework_id: 5, code: 'INDIVIDUAL', name: 'Expert', subject_type: 'employee', parent_id: 6, order: 3, period_type: 'half_year', requires_agreement: true, perspectives_locked: true, planning_mode: 'self_drafted', requires_self_assessment: true, min_objectives: 2, max_objectives: 6, min_measures: 2, max_measures: 10, min_aligned_objectives: 1 },
  { id: 8, performance_framework_id: 2, code: 'BOARD', name: 'Board', subject_type: 'committee', parent_id: null, order: 1, period_type: 'annual', requires_agreement: false, perspectives_locked: false, planning_mode: 'assigned_top_down', requires_self_assessment: false, min_objectives: 3, max_objectives: 8, min_measures: 3, max_measures: 12, min_aligned_objectives: 0 },
  { id: 9, performance_framework_id: 3, code: 'PROGRAMME', name: 'Programme', subject_type: 'initiative', parent_id: null, order: 1, period_type: 'annual', requires_agreement: false, perspectives_locked: false, planning_mode: 'negotiated', requires_self_assessment: false, min_objectives: 2, max_objectives: 10, min_measures: 2, max_measures: 20, min_aligned_objectives: 0 }
]);

export const objectiveLevelsStore = ref<ObjectiveLevelRow[]>([
  { id: 1, performance_framework_id: 1, code: 'GOAL', name: 'Strategic Goal', depth: 1, carries_measures: true, measures_on_parent: false, is_cascaded: true, requires_assignment: true },
  { id: 2, performance_framework_id: 1, code: 'INDIVIDUAL_GOAL', name: 'Individual Goal', depth: 2, carries_measures: true, measures_on_parent: false, is_cascaded: false, requires_assignment: false },
  { id: 3, performance_framework_id: 5, code: 'GOAL', name: 'Strategic Goal', depth: 1, carries_measures: true, measures_on_parent: false, is_cascaded: true, requires_assignment: true },
  { id: 4, performance_framework_id: 5, code: 'INDIVIDUAL_GOAL', name: 'Individual Goal', depth: 2, carries_measures: true, measures_on_parent: false, is_cascaded: false, requires_assignment: false },
  { id: 5, performance_framework_id: 2, code: 'STRATEGIC_OBJECTIVE', name: 'Strategic Objective', depth: 1, carries_measures: false, measures_on_parent: false, is_cascaded: true, requires_assignment: false },
  { id: 6, performance_framework_id: 2, code: 'SPECIFIC_OBJECTIVE', name: 'Specific Objective', depth: 2, carries_measures: true, measures_on_parent: false, is_cascaded: false, requires_assignment: false },
  { id: 7, performance_framework_id: 4, code: 'FOCUS_AREA', name: 'Focus Area', depth: 1, carries_measures: true, measures_on_parent: true, is_cascaded: true, requires_assignment: true }
]);

export const mandatesStore = ref<PerformanceMandateRecord[]>([
  { id: 1, entity_id: 20, mandate_role: 'plan_preparation', committee_id: null, organization_unit_id: 53, scope_organization_unit_id: null, subject_type: null, effective_from: '2026-07-08', effective_to: null, state: 'active' },
  { id: 2, entity_id: 20, mandate_role: 'plan_approval', committee_id: 21, organization_unit_id: null, scope_organization_unit_id: null, subject_type: null, effective_from: '2026-07-08', effective_to: null, state: 'active' },
  { id: 3, entity_id: 20, mandate_role: 'goal_cascading', committee_id: 22, organization_unit_id: null, scope_organization_unit_id: null, subject_type: null, effective_from: '2026-07-08', effective_to: null, state: 'active' },
  { id: 4, entity_id: 20, mandate_role: 'evaluation', committee_id: 24, organization_unit_id: null, scope_organization_unit_id: 51, subject_type: 'employee', effective_from: '2026-07-08', effective_to: null, state: 'active' },
  { id: 5, entity_id: 20, mandate_role: 'result_approval', committee_id: 21, organization_unit_id: null, scope_organization_unit_id: null, subject_type: 'organization_unit', effective_from: '2026-07-08', effective_to: null, state: 'active' },
  { id: 6, entity_id: 3, mandate_role: 'grievance', committee_id: 2, organization_unit_id: null, scope_organization_unit_id: null, subject_type: null, effective_from: '2022-01-10', effective_to: null, state: 'active' }
]);

export const readinessItemsStore = ref<PerformanceReadinessItemRecord[]>([
  { id: 1, entity_id: 20, performance_framework_id: 5, check_key: 'fiscal_calendar', is_blocking: true, is_satisfied: true, detail: '', last_checked_at: '2026-12-22', resolved_at: '2026-07-06', resolved_by_employee_id: 201, waived_at: null, waived_by_employee_id: null, waiver_reason: '', order: 1, state: 'active' },
  { id: 2, entity_id: 20, performance_framework_id: 5, check_key: 'perspective_weights', is_blocking: true, is_satisfied: true, detail: '', last_checked_at: '2026-12-22', resolved_at: '2026-07-07', resolved_by_employee_id: 201, waived_at: null, waived_by_employee_id: null, waiver_reason: '', order: 2, state: 'active' },
  { id: 3, entity_id: 20, performance_framework_id: 5, check_key: 'forms', is_blocking: true, is_satisfied: false, detail: 'Forms 13 and 17 not registered.', last_checked_at: '2026-12-22', resolved_at: null, resolved_by_employee_id: null, waived_at: null, waived_by_employee_id: null, waiver_reason: '', order: 3, state: 'active' },
  { id: 4, entity_id: 20, performance_framework_id: null, check_key: 'employee_master', is_blocking: true, is_satisfied: false, detail: '12 employees have no job position.', last_checked_at: '2026-12-22', resolved_at: null, resolved_by_employee_id: null, waived_at: null, waived_by_employee_id: null, waiver_reason: '', order: 4, state: 'active' },
  { id: 5, entity_id: 20, performance_framework_id: null, check_key: 'notification_gateway', is_blocking: false, is_satisfied: false, detail: 'SMS gateway untested.', last_checked_at: '2026-12-22', resolved_at: null, resolved_by_employee_id: null, waived_at: null, waived_by_employee_id: null, waiver_reason: '', order: 5, state: 'active' },
  { id: 6, entity_id: 3, performance_framework_id: 2, check_key: 'perspectives', is_blocking: true, is_satisfied: true, detail: '', last_checked_at: '2026-12-21', resolved_at: '2026-07-05', resolved_by_employee_id: 7, waived_at: null, waived_by_employee_id: null, waiver_reason: '', order: 6, state: 'active' },
  { id: 7, entity_id: 3, performance_framework_id: 2, check_key: 'rating_bands', is_blocking: false, is_satisfied: false, detail: 'Advisory distribution guide pending sign-off.', last_checked_at: '2026-12-21', resolved_at: null, resolved_by_employee_id: null, waived_at: '2026-12-20', waived_by_employee_id: 7, waiver_reason: 'Deferred until Q2 calibration cycle.', order: 7, state: 'active' }
]);

// ─── Lookup Helpers ──────────────────────────────────────────────────────────
export function getFrameworkName(id: number | null | undefined): string {
  if (!id) return '—';
  const fw = frameworksStore.value.find((f) => f.id === id);
  return fw ? `${fw.name} (v${fw.version})` : `Framework #${id}`;
}

export function getFrameworkCode(id: number | null | undefined): string {
  if (!id) return '—';
  return frameworksStore.value.find((f) => f.id === id)?.code || `FW-${id}`;
}

export function getFrameworkPubColor(state: FrameworkPubState): BadgeColor {
  if (state === 'published') return 'success';
  if (state === 'pending_approval') return 'warning';
  if (state === 'draft') return 'blue';
  return 'indigo';
}

export function getReadinessStatus(row: PerformanceReadinessItemRecord): ReadinessState {
  if (row.is_satisfied) return 'satisfied';
  if (row.waived_at) return 'waived';
  return row.is_blocking ? 'blocking' : 'warning';
}

export function getReadinessCheckLabel(checkKey: string): string {
  return readinessCheckLabels[checkKey] || checkKey.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function getReadinessColor(state: ReadinessState): BadgeColor {
  if (state === 'satisfied') return 'success';
  if (state === 'waived') return 'indigo';
  if (state === 'blocking') return 'error';
  return 'warning';
}

export function getDirectiveName(id: number | null | undefined): string {
  if (!id) return 'None';
  return directivesStore.value.find((d) => d.id === id)?.name || `Directive #${id}`;
}

export function getPerspectiveName(id: number | null | undefined): string {
  if (!id) return '—';
  return perspectivesStore.value.find((p) => p.id === id)?.name || `Perspective #${id}`;
}
