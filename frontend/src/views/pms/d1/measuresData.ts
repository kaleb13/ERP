import { ref } from 'vue';
import type { BadgeColor } from '../../../components/common/ui/BaseBadge.vue';
import type { MeasureScoringMethod } from './pmsFrameworkData';

// ═════════════════════════════════════════════════════════════════════════════
// GROUP 3 — MEASURES & INITIATIVES (11 tables: 14.3 [4] + 14.4 [7])
// Source: PMS/Designer 1 - hr_pms-v9.sql (##14.0.3 & ##3.1–3.3)
// ═════════════════════════════════════════════════════════════════════════════

// ─── ##14.0.3 Lookup Enums (##3.1 Measure Dictionary) ─────────────────────────
export type MeasureIndicatorType = 'lag' | 'lead';
export type MeasureFrequency = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'half_yearly' | 'yearly';
export type MeasureUnitType =
  | 'number'
  | 'percent'
  | 'currency'
  | 'days'
  | 'hours'
  | 'ratio'
  | 'index'
  | 'rating'
  | 'yes_no'
  | 'milestone'
  | 'other';
export type MeasureDimension = 'quantity' | 'quality' | 'time' | 'cost' | 'efficiency' | 'other';
export type MeasurePolarity = 'higher_is_better' | 'lower_is_better' | 'within_range';
export type MeasureAggregation = 'sum' | 'average' | 'last' | 'min' | 'max' | 'weighted_average';
export type DataCollectionMethod =
  | 'records'
  | 'system'
  | 'survey'
  | 'focus_group'
  | 'observation'
  | 'interview'
  | 'inspection'
  | 'other';
export type MeasureDataQuality = 'high' | 'medium' | 'low';
export type AccountabilityRole = 'owner' | 'collector' | 'validator' | 'verifier' | 'approver' | 'reviewer' | 'other';
export type AccountabilityHolderType = 'employee' | 'job_position' | 'organization_unit' | 'committee' | 'holder_rule';
export type AccountabilityHolderRule =
  | 'subject_unit_head'
  | 'parent_unit_head'
  | 'ancestor_level_head'
  | 'entity_head';

// ─── ##14.0.3 Lookup Enums (##3.2 Objective Measures & Targets) ───────────────
export type TargetType = 'bhag' | 'stretch' | 'horizon' | 'incremental';
export type TargetOperator = 'at_least' | 'at_most' | 'more_than' | 'less_than' | 'exactly' | 'between';
export type TargetBasis = 'absolute' | 'baseline' | 'previous_period_actual' | 'previous_period_target';
export type TargetSource =
  | 'baseline_trend'
  | 'executive_decision'
  | 'employee_input'
  | 'stakeholder_feedback'
  | 'industry_average'
  | 'benchmark'
  | 'government_mandate'
  | 'donor_agreement'
  | 'historical_trend'
  | 'expert_judgment'
  | 'research_finding'
  | 'similar_programme';

// ─── ##14.0.4 Lookup Enums (##3.3 Strategic Initiatives) ─────────────────────
export type InitiativeType = 'programme' | 'project' | 'major_activity' | 'reform';
export type InitiativeState =
  | 'proposed'
  | 'prioritised'
  | 'approved'
  | 'in_progress'
  | 'on_hold'
  | 'completed'
  | 'cancelled'
  | 'eliminated';
export type InitiativeOrigin =
  | 'existing_inventory'
  | 'workshop_parking_lot'
  | 'strategy_map'
  | 'gap_analysis'
  | 'mandated';
export type InitiativeCutImpact = 'can_eliminate' | 'can_reduce' | 'crucial';
export type BudgetNature = 'operating' | 'capital';
export type MilestoneState = 'pending' | 'in_progress' | 'done' | 'missed' | 'dropped';
export type InitiativeRequirementType =
  | 'budget'
  | 'personnel'
  | 'facility_space'
  | 'equipment'
  | 'vendor'
  | 'management_support'
  | 'legal_approval'
  | 'data'
  | 'training'
  | 'other';
export type InitiativeResponsibilityRole =
  | 'executive_owner'
  | 'leader'
  | 'implementing'
  | 'supporting'
  | 'funder'
  | 'approver'
  | 'lead'
  | 'contributor'
  | 'informed'
  | 'other';
export type ResponsibilityHolderType = 'organization_unit' | 'employee' | 'job_position' | 'committee' | 'party';

export interface MeasureAccountabilityRow {
  id: number;
  measure_id: number;
  role: AccountabilityRole;
  employee_id: number | null;
  job_position_id: number | null;
  organization_unit_id: number | null;
  committee_id: number | null;
  holder_rule: AccountabilityHolderRule | null;
  holder_scorecard_level_id: number | null;
  requires_signoff: boolean;
  order: number;
  is_required: boolean;
  effective_from: string;
  effective_to: string | null;
  state: 'active' | 'inactive';
}

export interface MeasureRecord {
  id: number;
  code: string;
  name: string;
  description: string;
  entity_id: number;
  perspective_id: number | null;
  indicator_type: MeasureIndicatorType;
  frequency: MeasureFrequency;
  unit: MeasureUnitType;
  dimension: MeasureDimension | null;
  currency: string | null;
  decimals: number;
  polarity: MeasurePolarity;
  range_min: number | null;
  range_max: number | null;
  scoring_method: MeasureScoringMethod;
  score_cap_percent: number | null;
  score_floor_percent: number | null;
  tolerance_value: number | null;
  tolerance_percent: number | null;
  rating_scale_id: number | null;
  aggregation: MeasureAggregation;
  formula: string;
  formula_text: string;
  kpi_id: string;
  data_source: string;
  means_of_verification: string;
  collection_method: DataCollectionMethod | null;
  collection_instruction: string;
  requires_evidence: boolean;
  evidence_threshold_percent: number | null;
  availability_lag_days: number | null;
  data_quality: MeasureDataQuality | null;
  yellow_below_percent: number | null;
  red_below_percent: number | null;
  is_proxy: boolean;
  proxy_for_measure_id: number | null;
  proxy_note: string;
  is_diagnostic: boolean;
  is_shared: boolean;
  effective_from: string;
  effective_to: string | null;
  superseded_by_id: number | null;
  change_reason: string;
  state: 'active' | 'inactive';
}

// ─── ##3.2 Objective Measures & Targets (2 tables) ───────────────────────────
export interface ObjectiveMeasureRecord {
  id: number;
  entity_id: number;
  strategic_objective_id: number;
  measure_id: number;
  weight_percent: number | null;
  baseline_value: number | null;
  baseline_date: string | null;
  baseline_text: string;
  baseline_note: string;
  targets_cumulative: boolean;
  order: number;
  state: 'active' | 'inactive';
}

export interface MeasureTargetRow {
  id: number;
  entity_id: number;
  strategic_objective_measure_id: number;
  target_type: TargetType;
  period_start: string;
  period_end: string;
  target_operator: TargetOperator | null;
  target_basis: TargetBasis | null;
  target_delta_percent: number | null;
  target_text: string;
  target_value: number | null;
  target_value_max: number | null;
  rationale: string;
  source: TargetSource | null;
  budget_value: number | null;
  prior_year_value: number | null;
  benchmark_value: number | null;
  benchmark_note: string;
  revised_from_id: number | null;
  superseded_at: string | null;
  change_reason: string;
  state: 'active' | 'inactive';
}

// ─── ##3.3 Strategic Initiatives (7 tables) ──────────────────────────────────
export interface StrategicInitiativeRecord {
  id: number;
  code: string;
  name: string;
  scope: string;
  rationale: string;
  deliverables: string;
  origin: InitiativeOrigin | null;
  assessment_item_id: number | null;
  entity_id: number;
  strategic_plan_id: number;
  parent_id: number | null;
  initiative_type: InitiativeType;
  initiative_state: InitiativeState;
  start_date: string | null;
  end_date: string | null;
  currency: string | null;
  net_present_value: number | null;
  internal_rate_of_return: number | null;
  payback_months: number | null;
  net_fte_impact: number | null;
  dependencies: string;
  risks: string;
  internal_impact: string;
  external_impact: string;
  cut_impact: InitiativeCutImpact | null;
  priority_score: number | null;
  progress_percent: number;
  post_audit_note: string;
  decision_note: string;
  state: 'active' | 'inactive';
}

export interface InitiativeBudgetLineRow {
  id: number;
  strategic_initiative_id: number;
  fiscal_year_start: string | null;
  budget_nature: BudgetNature | null;
  requested_amount: number;
  approved_amount: number | null;
  spent_amount: number | null;
  currency: string;
  note: string;
  state: 'active' | 'inactive';
}

export interface InitiativeObjectiveLinkRow {
  id: number;
  strategic_objective_id: number;
  strategic_initiative_id: number;
  measure_id: number | null;
  impact_rating_scale_point_id: number | null;
  impact_note: string;
  budget_share_percent: number | null;
  state: 'active' | 'inactive';
}

export interface InitiativeMilestoneRow {
  id: number;
  strategic_initiative_id: number;
  name: string;
  deliverable: string;
  weight_percent: number | null;
  due_date: string | null;
  completed_at: string | null;
  milestone_state: MilestoneState;
  responsible_employee_id: number | null;
  order: number;
  state: 'active' | 'inactive';
}

export interface InitiativeRequirementRow {
  id: number;
  strategic_initiative_id: number;
  requirement_type: InitiativeRequirementType;
  name: string;
  description: string;
  quantity: number | null;
  unit: string | null;
  amount: number | null;
  currency: string | null;
  employee_id: number | null;
  role: string;
  allocation_percent: number | null;
  organization_unit_id: number | null;
  committee_id: number | null;
  needed_by: string | null;
  start_date: string | null;
  end_date: string | null;
  is_secured: boolean;
  secured_at: string | null;
  note: string;
  order: number;
  state: 'active' | 'inactive';
}

export interface InitiativeResponsibilityRow {
  id: number;
  strategic_initiative_id: number;
  role: InitiativeResponsibilityRole;
  organization_unit_id: number | null;
  employee_id: number | null;
  job_position_id: number | null;
  committee_id: number | null;
  party_name: string;
  is_primary: boolean;
  responsibility: string;
  effective_from: string;
  effective_to: string | null;
  assignment_state: 'proposed' | 'approved' | 'rejected';
  approved_at: string | null;
  decision_note: string;
  state: 'active' | 'inactive';
}

export interface InitiativeScoreRow {
  id: number;
  strategic_initiative_id: number;
  initiative_criterion_id: number;
  points: number;
  weighted_score: number;
  note: string;
  state: 'active' | 'inactive';
}

// ─── Option Catalogs (Exact ##14.0.3 values) ─────────────────────────────────
export const indicatorTypeOptions: Array<{ value: MeasureIndicatorType; label: string }> = [
  { value: 'lag', label: 'Lag' },
  { value: 'lead', label: 'Lead' }
];

export const measureFrequencyOptions: Array<{ value: MeasureFrequency; label: string }> = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'half_yearly', label: 'Half-Yearly' },
  { value: 'yearly', label: 'Yearly' }
];

export const measureUnitOptions: Array<{ value: MeasureUnitType; label: string }> = [
  { value: 'number', label: 'Number' },
  { value: 'percent', label: 'Percent (%)' },
  { value: 'currency', label: 'Currency' },
  { value: 'days', label: 'Days' },
  { value: 'hours', label: 'Hours' },
  { value: 'ratio', label: 'Ratio' },
  { value: 'index', label: 'Index' },
  { value: 'rating', label: 'Rating' },
  { value: 'yes_no', label: 'Yes / No' },
  { value: 'milestone', label: 'Milestone' },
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

export const polarityOptions: Array<{ value: MeasurePolarity; label: string }> = [
  { value: 'higher_is_better', label: 'Higher Is Better' },
  { value: 'lower_is_better', label: 'Lower Is Better' },
  { value: 'within_range', label: 'Within Range' }
];

export const aggregationOptions: Array<{ value: MeasureAggregation; label: string }> = [
  { value: 'sum', label: 'Sum' },
  { value: 'average', label: 'Average' },
  { value: 'last', label: 'Last Value' },
  { value: 'min', label: 'Minimum' },
  { value: 'max', label: 'Maximum' },
  { value: 'weighted_average', label: 'Weighted Average' }
];

export const collectionMethodOptions: Array<{ value: DataCollectionMethod; label: string }> = [
  { value: 'records', label: 'Records' },
  { value: 'system', label: 'System' },
  { value: 'survey', label: 'Survey' },
  { value: 'focus_group', label: 'Focus Group' },
  { value: 'observation', label: 'Observation' },
  { value: 'interview', label: 'Interview' },
  { value: 'inspection', label: 'Inspection' },
  { value: 'other', label: 'Other' }
];

export const dataQualityOptions: Array<{ value: MeasureDataQuality; label: string }> = [
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' }
];

export const accountabilityRoleOptions: Array<{ value: AccountabilityRole; label: string }> = [
  { value: 'owner', label: 'Owner' },
  { value: 'collector', label: 'Collector' },
  { value: 'validator', label: 'Validator' },
  { value: 'verifier', label: 'Verifier' },
  { value: 'approver', label: 'Approver' },
  { value: 'reviewer', label: 'Reviewer' },
  { value: 'other', label: 'Other' }
];

export const holderTypeOptions: Array<{ value: AccountabilityHolderType; label: string }> = [
  { value: 'employee', label: 'Employee' },
  { value: 'job_position', label: 'Job Position' },
  { value: 'organization_unit', label: 'Organization Unit' },
  { value: 'committee', label: 'Committee' },
  { value: 'holder_rule', label: 'Holder Rule' }
];

export const holderRuleOptions: Array<{ value: AccountabilityHolderRule; label: string }> = [
  { value: 'subject_unit_head', label: 'Subject Unit Head' },
  { value: 'parent_unit_head', label: 'Parent Unit Head' },
  { value: 'ancestor_level_head', label: 'Ancestor Level Head' },
  { value: 'entity_head', label: 'Entity Head' }
];

export const initiativeStateOptions: Array<{ value: InitiativeState; label: string }> = [
  { value: 'proposed', label: 'Proposed' },
  { value: 'prioritised', label: 'Prioritised' },
  { value: 'approved', label: 'Approved' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'on_hold', label: 'On Hold' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'eliminated', label: 'Eliminated' }
];

export const initiativeTypeOptions: Array<{ value: InitiativeType; label: string }> = [
  { value: 'programme', label: 'Programme' },
  { value: 'project', label: 'Project' },
  { value: 'major_activity', label: 'Major Activity' },
  { value: 'reform', label: 'Reform' }
];

export const initiativeOriginOptions: Array<{ value: InitiativeOrigin; label: string }> = [
  { value: 'existing_inventory', label: 'Existing Inventory' },
  { value: 'workshop_parking_lot', label: 'Workshop Parking Lot' },
  { value: 'strategy_map', label: 'Strategy Map' },
  { value: 'gap_analysis', label: 'Gap Analysis' },
  { value: 'mandated', label: 'Mandated' }
];

export const initiativeCutImpactOptions: Array<{ value: InitiativeCutImpact; label: string }> = [
  { value: 'crucial', label: 'Crucial' },
  { value: 'can_reduce', label: 'Can Reduce' },
  { value: 'can_eliminate', label: 'Can Eliminate' }
];

export const milestoneStateOptions: Array<{ value: MilestoneState; label: string }> = [
  { value: 'pending', label: 'Pending' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'done', label: 'Done' },
  { value: 'missed', label: 'Missed' },
  { value: 'dropped', label: 'Dropped' }
];

export const requirementTypeOptions: Array<{ value: InitiativeRequirementType; label: string }> = [
  { value: 'budget', label: 'Budget' },
  { value: 'personnel', label: 'Personnel' },
  { value: 'facility_space', label: 'Facility Space' },
  { value: 'equipment', label: 'Equipment' },
  { value: 'vendor', label: 'Vendor' },
  { value: 'management_support', label: 'Management Support' },
  { value: 'legal_approval', label: 'Legal Approval' },
  { value: 'data', label: 'Data' },
  { value: 'training', label: 'Training' },
  { value: 'other', label: 'Other' }
];

export const responsibilityRoleOptions: Array<{ value: InitiativeResponsibilityRole; label: string }> = [
  { value: 'executive_owner', label: 'Executive Owner' },
  { value: 'leader', label: 'Leader' },
  { value: 'implementing', label: 'Implementing Unit' },
  { value: 'supporting', label: 'Supporting' },
  { value: 'funder', label: 'Funder' },
  { value: 'approver', label: 'Approver' },
  { value: 'lead', label: 'Lead' },
  { value: 'contributor', label: 'Contributor' },
  { value: 'informed', label: 'Informed' },
  { value: 'other', label: 'Other' }
];

export const responsibilityHolderTypeOptions: Array<{ value: ResponsibilityHolderType; label: string }> = [
  { value: 'organization_unit', label: 'Organization Unit' },
  { value: 'employee', label: 'Employee' },
  { value: 'job_position', label: 'Job Position' },
  { value: 'committee', label: 'Committee' },
  { value: 'party', label: 'External Party' }
];

export const INITIATIVE_STATE_TRANSITIONS: Record<InitiativeState, InitiativeState[]> = {
  proposed: ['prioritised', 'eliminated', 'cancelled'],
  prioritised: ['approved', 'eliminated', 'cancelled'],
  approved: ['in_progress', 'on_hold', 'cancelled'],
  in_progress: ['completed', 'on_hold', 'cancelled'],
  on_hold: ['in_progress', 'cancelled'],
  completed: [],
  cancelled: [],
  eliminated: []
};

export const targetTypeOptions: Array<{ value: TargetType; label: string }> = [
  { value: 'incremental', label: 'Incremental' },
  { value: 'horizon', label: 'Horizon' },
  { value: 'stretch', label: 'Stretch' },
  { value: 'bhag', label: 'BHAG' }
];

export const targetOperatorOptions: Array<{ value: TargetOperator; label: string }> = [
  { value: 'at_least', label: 'At Least' },
  { value: 'at_most', label: 'At Most' },
  { value: 'more_than', label: 'More Than' },
  { value: 'less_than', label: 'Less Than' },
  { value: 'exactly', label: 'Exactly' },
  { value: 'between', label: 'Between' }
];

export const targetBasisOptions: Array<{ value: TargetBasis; label: string }> = [
  { value: 'absolute', label: 'Absolute' },
  { value: 'baseline', label: 'Baseline' },
  { value: 'previous_period_actual', label: 'Previous Actual' },
  { value: 'previous_period_target', label: 'Previous Target' }
];

export const targetSourceOptions: Array<{ value: TargetSource; label: string }> = [
  { value: 'baseline_trend', label: 'Baseline Trend' },
  { value: 'executive_decision', label: 'Executive Decision' },
  { value: 'employee_input', label: 'Employee Input' },
  { value: 'stakeholder_feedback', label: 'Stakeholder Feedback' },
  { value: 'industry_average', label: 'Industry Average' },
  { value: 'benchmark', label: 'Benchmark' },
  { value: 'government_mandate', label: 'Government Mandate' },
  { value: 'donor_agreement', label: 'Donor Agreement' },
  { value: 'historical_trend', label: 'Historical Trend' },
  { value: 'expert_judgment', label: 'Expert Judgment' },
  { value: 'research_finding', label: 'Research Finding' },
  { value: 'similar_programme', label: 'Similar Programme' }
];

export const budgetNatureOptions: Array<{ value: BudgetNature; label: string }> = [
  { value: 'operating', label: 'Operating' },
  { value: 'capital', label: 'Capital' }
];

// ─── Seeded Stores (Exact ##3.1 SQL examples) ───────────────────────────────
export const measuresStore = ref<MeasureRecord[]>([
  {
    id: 1,
    code: 'C01',
    name: 'Customer satisfaction index',
    description: 'Percentage of surveyed citizens rating Federal Trade Bureau licensing services satisfactory or higher.',
    entity_id: 20,
    perspective_id: 11,
    indicator_type: 'lag',
    frequency: 'half_yearly',
    unit: 'percent',
    dimension: 'quality',
    currency: null,
    decimals: 1,
    polarity: 'higher_is_better',
    range_min: null,
    range_max: null,
    scoring_method: 'capped_linear',
    score_cap_percent: 100,
    score_floor_percent: 0,
    tolerance_value: null,
    tolerance_percent: null,
    rating_scale_id: 4,
    aggregation: 'average',
    formula: '(satisfied_count / total_responses) * 100',
    formula_text: 'Satisfied respondents divided by total completed citizen surveys multiplied by 100.',
    kpi_id: 'KPI-CTZ-SAT',
    data_source: 'Citizen Wing Survey',
    means_of_verification: 'Signed semi-annual survey tabulation report and sample questionnaires.',
    collection_method: 'survey',
    collection_instruction: 'Administer five-point agreement survey at outlet exit kiosks each half-year.',
    requires_evidence: true,
    evidence_threshold_percent: 90,
    availability_lag_days: 15,
    data_quality: 'high',
    yellow_below_percent: 80,
    red_below_percent: 65,
    is_proxy: false,
    proxy_for_measure_id: null,
    proxy_note: '',
    is_diagnostic: false,
    is_shared: true,
    effective_from: '2026-07-08',
    effective_to: null,
    superseded_by_id: null,
    change_reason: '',
    state: 'active'
  },
  {
    id: 2,
    code: 'IP01',
    name: 'Avg licence processing days',
    description: 'Mean elapsed working days from complete trade licence application intake to final certificate issuance.',
    entity_id: 20,
    perspective_id: 13,
    indicator_type: 'lead',
    frequency: 'monthly',
    unit: 'days',
    dimension: 'time',
    currency: null,
    decimals: 2,
    polarity: 'lower_is_better',
    range_min: null,
    range_max: null,
    scoring_method: 'capped_linear',
    score_cap_percent: 100,
    score_floor_percent: 0,
    tolerance_value: 0.5,
    tolerance_percent: null,
    rating_scale_id: null,
    aggregation: 'average',
    formula: 'AVG(issued_at - submitted_at)',
    formula_text: 'Average working days elapsed across all issued applications in the reporting month.',
    kpi_id: 'KPI-LIC-SLA',
    data_source: 'E-Licensing Portal',
    means_of_verification: 'Timestamped workflow log exported from e-licensing database.',
    collection_method: 'system',
    collection_instruction: 'Auto-extracted on the 3rd working day of each month.',
    requires_evidence: true,
    evidence_threshold_percent: null,
    availability_lag_days: 3,
    data_quality: 'high',
    yellow_below_percent: 85,
    red_below_percent: 70,
    is_proxy: false,
    proxy_for_measure_id: null,
    proxy_note: '',
    is_diagnostic: false,
    is_shared: true,
    effective_from: '2026-07-08',
    effective_to: null,
    superseded_by_id: null,
    change_reason: '',
    state: 'active'
  },
  {
    id: 3,
    code: 'F01',
    name: 'Total Revenue',
    description: 'Consolidated operating revenue recognized across Haleta Group retail and commercial subsidiaries.',
    entity_id: 3,
    perspective_id: 5,
    indicator_type: 'lag',
    frequency: 'monthly',
    unit: 'currency',
    dimension: 'cost',
    currency: 'ETB',
    decimals: 2,
    polarity: 'higher_is_better',
    range_min: null,
    range_max: null,
    scoring_method: 'tiered',
    score_cap_percent: 120,
    score_floor_percent: 0,
    tolerance_value: null,
    tolerance_percent: 2,
    rating_scale_id: null,
    aggregation: 'sum',
    formula: 'SUM(gl_revenue_credit - gl_revenue_debit)',
    formula_text: 'Net posted sales revenue across all operating revenue ledger accounts.',
    kpi_id: 'KPI-REV-TOT',
    data_source: 'General Ledger',
    means_of_verification: 'Reconciled trial balance signed by Finance Division.',
    collection_method: 'system',
    collection_instruction: 'Read automatically after monthly financial close.',
    requires_evidence: true,
    evidence_threshold_percent: null,
    availability_lag_days: 5,
    data_quality: 'high',
    yellow_below_percent: 95,
    red_below_percent: 85,
    is_proxy: false,
    proxy_for_measure_id: null,
    proxy_note: '',
    is_diagnostic: false,
    is_shared: true,
    effective_from: '2026-07-08',
    effective_to: null,
    superseded_by_id: null,
    change_reason: '',
    state: 'active'
  },
  {
    id: 4,
    code: 'IP07',
    name: 'Stock cover days',
    description: 'Days of inventory on hand across retail outlets kept inside the target operating band.',
    entity_id: 7,
    perspective_id: 7,
    indicator_type: 'lead',
    frequency: 'weekly',
    unit: 'days',
    dimension: 'efficiency',
    currency: null,
    decimals: 1,
    polarity: 'within_range',
    range_min: 14,
    range_max: 28,
    scoring_method: 'binary',
    score_cap_percent: 100,
    score_floor_percent: 0,
    tolerance_value: null,
    tolerance_percent: null,
    rating_scale_id: null,
    aggregation: 'last',
    formula: 'on_hand_stock / avg_daily_sales',
    formula_text: 'Closing inventory quantity divided by trailing 30-day average daily unit sales.',
    kpi_id: '',
    data_source: 'Inventory Valuation Ledger',
    means_of_verification: 'Outlet stock snapshot matched against ERP ledger.',
    collection_method: 'system',
    collection_instruction: 'Captured every Monday morning at opening balance.',
    requires_evidence: false,
    evidence_threshold_percent: null,
    availability_lag_days: 1,
    data_quality: 'medium',
    yellow_below_percent: 80,
    red_below_percent: 60,
    is_proxy: false,
    proxy_for_measure_id: null,
    proxy_note: '',
    is_diagnostic: true,
    is_shared: false,
    effective_from: '2026-07-08',
    effective_to: null,
    superseded_by_id: null,
    change_reason: '',
    state: 'active'
  },
  {
    id: 5,
    code: 'OC1a',
    name: '% households, safe water',
    description: 'Share of target rural households in Afar accessing a safely-managed water point within 30 minutes.',
    entity_id: 30,
    perspective_id: 9,
    indicator_type: 'lag',
    frequency: 'half_yearly',
    unit: 'percent',
    dimension: 'quantity',
    currency: null,
    decimals: 1,
    polarity: 'higher_is_better',
    range_min: null,
    range_max: null,
    scoring_method: 'linear',
    score_cap_percent: null,
    score_floor_percent: 0,
    tolerance_value: null,
    tolerance_percent: null,
    rating_scale_id: null,
    aggregation: 'last',
    formula: '(safe_water_hh / total_target_hh) * 100',
    formula_text: 'Verified beneficiary households with safe water divided by total target households.',
    kpi_id: '',
    data_source: 'M&E Household Survey',
    means_of_verification: 'Community water committee verification sheet and GPS inspection log.',
    collection_method: 'inspection',
    collection_instruction: 'Conduct sampled household inspection across Afar kebeles twice yearly.',
    requires_evidence: true,
    evidence_threshold_percent: 80,
    availability_lag_days: 20,
    data_quality: 'medium',
    yellow_below_percent: 75,
    red_below_percent: 55,
    is_proxy: false,
    proxy_for_measure_id: null,
    proxy_note: '',
    is_diagnostic: false,
    is_shared: false,
    effective_from: '2026-01-01',
    effective_to: null,
    superseded_by_id: null,
    change_reason: '',
    state: 'active'
  },
  {
    id: 6,
    code: 'IP08',
    name: 'Verified Licence Files',
    description: 'Licence files checked and confirmed complete.',
    entity_id: 20,
    perspective_id: null,
    indicator_type: 'lag',
    frequency: 'monthly',
    unit: 'number',
    dimension: 'quantity',
    currency: null,
    decimals: 0,
    polarity: 'higher_is_better',
    range_min: null,
    range_max: null,
    scoring_method: 'linear',
    score_cap_percent: null,
    score_floor_percent: null,
    tolerance_value: null,
    tolerance_percent: null,
    rating_scale_id: null,
    aggregation: 'sum',
    formula: '',
    formula_text: '',
    kpi_id: '',
    data_source: 'Licensing system',
    means_of_verification: '',
    collection_method: null,
    collection_instruction: '',
    requires_evidence: false,
    evidence_threshold_percent: null,
    availability_lag_days: null,
    data_quality: 'medium',
    yellow_below_percent: 75,
    red_below_percent: 55,
    is_proxy: false,
    proxy_for_measure_id: null,
    proxy_note: '',
    is_diagnostic: false,
    is_shared: true,
    effective_from: '2026-01-01',
    effective_to: null,
    superseded_by_id: null,
    change_reason: '',
    state: 'active'
  },
  {
    id: 7,
    code: 'F02',
    name: 'Monthly Close Days',
    description: 'Working days taken to close the monthly books.',
    entity_id: 3,
    perspective_id: null,
    indicator_type: 'lag',
    frequency: 'monthly',
    unit: 'days',
    dimension: 'time',
    currency: null,
    decimals: 0,
    polarity: 'lower_is_better',
    range_min: null,
    range_max: null,
    scoring_method: 'linear',
    score_cap_percent: null,
    score_floor_percent: null,
    tolerance_value: null,
    tolerance_percent: null,
    rating_scale_id: null,
    aggregation: 'average',
    formula: '',
    formula_text: '',
    kpi_id: '',
    data_source: 'Finance system',
    means_of_verification: '',
    collection_method: null,
    collection_instruction: '',
    requires_evidence: false,
    evidence_threshold_percent: null,
    availability_lag_days: null,
    data_quality: 'medium',
    yellow_below_percent: 75,
    red_below_percent: 55,
    is_proxy: false,
    proxy_for_measure_id: null,
    proxy_note: '',
    is_diagnostic: false,
    is_shared: true,
    effective_from: '2026-01-01',
    effective_to: null,
    superseded_by_id: null,
    change_reason: '',
    state: 'active'
  },
  {
    id: 8,
    code: 'C02',
    name: 'Portal Adoption Rate',
    description: 'Share of applications filed through the online portal.',
    entity_id: 20,
    perspective_id: null,
    indicator_type: 'lag',
    frequency: 'monthly',
    unit: 'percent',
    dimension: 'quantity',
    currency: null,
    decimals: 0,
    polarity: 'higher_is_better',
    range_min: null,
    range_max: null,
    scoring_method: 'linear',
    score_cap_percent: null,
    score_floor_percent: null,
    tolerance_value: null,
    tolerance_percent: null,
    rating_scale_id: null,
    aggregation: 'average',
    formula: '',
    formula_text: '',
    kpi_id: '',
    data_source: 'Online portal',
    means_of_verification: '',
    collection_method: null,
    collection_instruction: '',
    requires_evidence: false,
    evidence_threshold_percent: null,
    availability_lag_days: null,
    data_quality: 'medium',
    yellow_below_percent: 75,
    red_below_percent: 55,
    is_proxy: false,
    proxy_for_measure_id: null,
    proxy_note: '',
    is_diagnostic: false,
    is_shared: true,
    effective_from: '2026-01-01',
    effective_to: null,
    superseded_by_id: null,
    change_reason: '',
    state: 'active'
  },
  {
    id: 9,
    code: 'OP01',
    name: 'Water Points Built',
    description: 'Water points completed and handed over.',
    entity_id: 30,
    perspective_id: null,
    indicator_type: 'lag',
    frequency: 'quarterly',
    unit: 'number',
    dimension: 'quantity',
    currency: null,
    decimals: 0,
    polarity: 'higher_is_better',
    range_min: null,
    range_max: null,
    scoring_method: 'linear',
    score_cap_percent: null,
    score_floor_percent: null,
    tolerance_value: null,
    tolerance_percent: null,
    rating_scale_id: null,
    aggregation: 'sum',
    formula: '',
    formula_text: '',
    kpi_id: '',
    data_source: 'Project records',
    means_of_verification: '',
    collection_method: null,
    collection_instruction: '',
    requires_evidence: false,
    evidence_threshold_percent: null,
    availability_lag_days: null,
    data_quality: 'medium',
    yellow_below_percent: 75,
    red_below_percent: 55,
    is_proxy: false,
    proxy_for_measure_id: null,
    proxy_note: '',
    is_diagnostic: false,
    is_shared: true,
    effective_from: '2026-01-01',
    effective_to: null,
    superseded_by_id: null,
    change_reason: '',
    state: 'active'
  }
]);

export const measureAccountabilitiesStore = ref<MeasureAccountabilityRow[]>([
  { id: 1, measure_id: 1, role: 'owner', employee_id: 202, job_position_id: null, organization_unit_id: null, committee_id: null, holder_rule: null, holder_scorecard_level_id: null, requires_signoff: false, order: 1, is_required: true, effective_from: '2026-07-08', effective_to: null, state: 'active' },
  { id: 2, measure_id: 1, role: 'collector', employee_id: 203, job_position_id: null, organization_unit_id: null, committee_id: null, holder_rule: null, holder_scorecard_level_id: null, requires_signoff: false, order: 2, is_required: true, effective_from: '2026-07-08', effective_to: null, state: 'active' },
  { id: 3, measure_id: 1, role: 'validator', employee_id: null, job_position_id: null, organization_unit_id: 53, committee_id: null, holder_rule: null, holder_scorecard_level_id: null, requires_signoff: true, order: 3, is_required: true, effective_from: '2026-07-08', effective_to: null, state: 'active' },
  { id: 4, measure_id: 1, role: 'verifier', employee_id: 201, job_position_id: null, organization_unit_id: null, committee_id: null, holder_rule: null, holder_scorecard_level_id: null, requires_signoff: true, order: 4, is_required: true, effective_from: '2026-07-08', effective_to: null, state: 'active' },
  { id: 5, measure_id: 2, role: 'owner', employee_id: 202, job_position_id: null, organization_unit_id: null, committee_id: null, holder_rule: null, holder_scorecard_level_id: null, requires_signoff: false, order: 1, is_required: true, effective_from: '2026-07-08', effective_to: null, state: 'active' },
  { id: 6, measure_id: 3, role: 'owner', employee_id: 31, job_position_id: null, organization_unit_id: null, committee_id: null, holder_rule: null, holder_scorecard_level_id: null, requires_signoff: true, order: 1, is_required: true, effective_from: '2026-07-08', effective_to: null, state: 'active' }
]);

export const objectiveMeasuresStore = ref<ObjectiveMeasureRecord[]>([
  { id: 1, entity_id: 20, strategic_objective_id: 1, measure_id: 1, weight_percent: 15, baseline_value: 62, baseline_date: '2026-06-30', baseline_text: '', baseline_note: 'FY2017EC exit survey baseline.', targets_cumulative: false, order: 1, state: 'active' },
  { id: 2, entity_id: 20, strategic_objective_id: 2, measure_id: 2, weight_percent: 9.8, baseline_value: 9, baseline_date: '2026-06-30', baseline_text: '', baseline_note: 'Pre-digitization manual turnaround.', targets_cumulative: false, order: 2, state: 'active' },
  { id: 3, entity_id: 3, strategic_objective_id: 4, measure_id: 3, weight_percent: 20, baseline_value: 74338920, baseline_date: '2026-07-07', baseline_text: '', baseline_note: 'Audited prior-year revenue close.', targets_cumulative: true, order: 1, state: 'active' },
  { id: 4, entity_id: 30, strategic_objective_id: 5, measure_id: 5, weight_percent: null, baseline_value: 31, baseline_date: '2025-12-31', baseline_text: '', baseline_note: 'Baseline household survey across Afar.', targets_cumulative: false, order: 1, state: 'active' }
]);

export const measureTargetsStore = ref<MeasureTargetRow[]>([
  { id: 1, entity_id: 20, strategic_objective_measure_id: 1, target_type: 'incremental', period_start: '2026-07-08', period_end: '2027-07-07', target_operator: 'at_least', target_basis: 'absolute', target_delta_percent: null, target_text: '', target_value: 70, target_value_max: null, rationale: 'Pilot one-stop counter launch lift.', source: 'baseline_trend', budget_value: null, prior_year_value: 62, benchmark_value: null, benchmark_note: '', revised_from_id: null, superseded_at: null, change_reason: '', state: 'active' },
  { id: 2, entity_id: 20, strategic_objective_measure_id: 1, target_type: 'incremental', period_start: '2027-07-08', period_end: '2028-07-07', target_operator: 'at_least', target_basis: 'previous_period_target', target_delta_percent: 8.5, target_text: '', target_value: 76, target_value_max: null, rationale: 'E-licensing expansion to all districts.', source: 'baseline_trend', budget_value: null, prior_year_value: 70, benchmark_value: null, benchmark_note: '', revised_from_id: null, superseded_at: null, change_reason: '', state: 'active' },
  { id: 3, entity_id: 20, strategic_objective_measure_id: 1, target_type: 'horizon', period_start: '2026-07-08', period_end: '2031-07-07', target_operator: 'at_least', target_basis: 'absolute', target_delta_percent: null, target_text: '', target_value: 90, target_value_max: null, rationale: 'Five-year federal service charter target.', source: 'government_mandate', budget_value: null, prior_year_value: 62, benchmark_value: 92, benchmark_note: 'Regional peer civil-service index.', revised_from_id: null, superseded_at: null, change_reason: '', state: 'active' },
  { id: 4, entity_id: 3, strategic_objective_measure_id: 3, target_type: 'incremental', period_start: '2026-07-08', period_end: '2027-07-07', target_operator: 'at_least', target_basis: 'absolute', target_delta_percent: null, target_text: '', target_value: 299501000, target_value_max: null, rationale: 'Board-approved commercial expansion plan.', source: 'executive_decision', budget_value: 295000000, prior_year_value: 74338920, benchmark_value: null, benchmark_note: '', revised_from_id: null, superseded_at: null, change_reason: '', state: 'active' },
  { id: 5, entity_id: 30, strategic_objective_measure_id: 4, target_type: 'horizon', period_start: '2026-01-01', period_end: '2029-12-31', target_operator: 'at_least', target_basis: 'absolute', target_delta_percent: null, target_text: '', target_value: 75, target_value_max: null, rationale: 'Donor-committed four-year outcome target.', source: 'donor_agreement', budget_value: null, prior_year_value: 31, benchmark_value: null, benchmark_note: '', revised_from_id: null, superseded_at: null, change_reason: '', state: 'active' }
]);

export const initiativesStore = ref<StrategicInitiativeRecord[]>([
  { id: 1, code: 'INI-2026-0001', name: 'One-window licensing', scope: 'Consolidate intake, verification, payment, and QR certificate issuance at one desk.', rationale: 'Eliminates duplicate trader queues identified in the SWOT assessment.', deliverables: 'Unified workflow software, refurbished hall, published SLA.', origin: 'strategy_map', assessment_item_id: 4, entity_id: 20, strategic_plan_id: 1, parent_id: null, initiative_type: 'reform', initiative_state: 'in_progress', start_date: '2026-07-08', end_date: '2027-07-07', currency: 'ETB', net_present_value: 14500000, internal_rate_of_return: 24.5, payback_months: 18, net_fte_impact: 2, dependencies: 'Council approval of single-window service charter.', risks: 'Legacy paper backlog during cut-over.', internal_impact: 'Single digital queue for Licensing desk officers.', external_impact: 'Licence turnaround reduced from 9 days to 1 day.', cut_impact: 'crucial', priority_score: 8.1, progress_percent: 35, post_audit_note: '', decision_note: '', state: 'active' },
  { id: 2, code: 'INI-2026-0002', name: 'Customer charter', scope: 'Draft, publish, and enforce citizen service standards across all regional counters.', rationale: 'Meets Directive 404 transparency requirement.', deliverables: 'Printed charter boards, named officer directory, complaints log.', origin: 'mandated', assessment_item_id: 6, entity_id: 20, strategic_plan_id: 1, parent_id: null, initiative_type: 'major_activity', initiative_state: 'approved', start_date: '2026-08-01', end_date: '2027-01-31', currency: 'ETB', net_present_value: null, internal_rate_of_return: null, payback_months: null, net_fte_impact: 0, dependencies: 'One-window process timing baseline.', risks: 'Inconsistent posting across district offices.', internal_impact: 'Clear daily counter accountability.', external_impact: 'Transparent citizen rights and escalation path.', cut_impact: 'can_reduce', priority_score: 6.9, progress_percent: 0, post_audit_note: '', decision_note: '', state: 'active' },
  { id: 3, code: 'INI-2026-0007', name: 'Demand forecasting', scope: 'Deploy automated SKU replenishment forecasting across regional retail outlets.', rationale: 'Addresses stock-outs depressing same-store revenue.', deliverables: 'Forecasting engine, ERP inventory connector, planner playbooks.', origin: 'gap_analysis', assessment_item_id: null, entity_id: 7, strategic_plan_id: 3, parent_id: null, initiative_type: 'project', initiative_state: 'in_progress', start_date: '2026-07-08', end_date: '2027-06-30', currency: 'ETB', net_present_value: 9800000, internal_rate_of_return: 31.0, payback_months: 14, net_fte_impact: -1, dependencies: 'Clean historical POS sales extracts.', risks: 'Supplier delivery lead-time volatility.', internal_impact: 'Automated weekly purchase drafts.', external_impact: 'Higher shelf availability for retail shoppers.', cut_impact: 'crucial', priority_score: 6.35, progress_percent: 20, post_audit_note: '', decision_note: '', state: 'active' },
  { id: 4, code: 'INI-2026-0008', name: 'Store manager academy', scope: 'Cohort-based training programme in forecasting, shrinkage control, and coaching.', rationale: 'Builds capability driving outlet operational excellence.', deliverables: 'Curriculum, 3 cohorts certified, exam scorecard.', origin: 'workshop_parking_lot', assessment_item_id: null, entity_id: 7, strategic_plan_id: 3, parent_id: null, initiative_type: 'programme', initiative_state: 'prioritised', start_date: '2026-10-01', end_date: '2027-09-30', currency: 'ETB', net_present_value: null, internal_rate_of_return: null, payback_months: null, net_fte_impact: 0, dependencies: 'Approved FY2018EC operating budget.', risks: 'Store scheduling conflicts during peak season.', internal_impact: 'Standardized store execution practices.', external_impact: 'More consistent customer experience.', cut_impact: 'can_reduce', priority_score: 5.95, progress_percent: 0, post_audit_note: '', decision_note: '', state: 'active' },
  { id: 5, code: 'INI-2026-0011', name: 'Borehole rehab, Afar', scope: 'Rehabilitate 20 rural boreholes and train community water upkeep committees.', rationale: 'Restores safely-managed drinking water access across priority kebeles.', deliverables: '20 commissioned water points, spare-parts kits, committee charters.', origin: 'existing_inventory', assessment_item_id: null, entity_id: 30, strategic_plan_id: 4, parent_id: null, initiative_type: 'project', initiative_state: 'in_progress', start_date: '2026-01-01', end_date: '2027-12-31', currency: 'USD', net_present_value: null, internal_rate_of_return: null, payback_months: null, net_fte_impact: 1, dependencies: 'Hydrogeological verification completed.', risks: 'Seasonal road access delays.', internal_impact: 'Dedicated M&E inspection schedule.', external_impact: 'Safe water within 30-min round trip for Afar households.', cut_impact: 'crucial', priority_score: null, progress_percent: 55, post_audit_note: '', decision_note: '', state: 'active' }
]);

export const initiativeBudgetLinesStore = ref<InitiativeBudgetLineRow[]>([
  { id: 1, strategic_initiative_id: 1, fiscal_year_start: '2026-07-08', budget_nature: 'operating', requested_amount: 850000, approved_amount: 800000, spent_amount: 240000, currency: 'ETB', note: 'Training, signage, and cut-over support.', state: 'active' },
  { id: 2, strategic_initiative_id: 1, fiscal_year_start: '2026-07-08', budget_nature: 'capital', requested_amount: 2400000, approved_amount: 2000000, spent_amount: 650000, currency: 'ETB', note: 'Hall refurbishment and counter hardware.', state: 'active' },
  { id: 3, strategic_initiative_id: 3, fiscal_year_start: '2026-07-08', budget_nature: 'capital', requested_amount: 3750000, approved_amount: 3750000, spent_amount: 900000, currency: 'ETB', note: 'Forecasting licence and server setup.', state: 'active' },
  { id: 4, strategic_initiative_id: 4, fiscal_year_start: '2026-07-08', budget_nature: 'operating', requested_amount: 1250000, approved_amount: null, spent_amount: null, currency: 'ETB', note: 'Awaiting budget committee sign-off.', state: 'active' },
  { id: 5, strategic_initiative_id: 5, fiscal_year_start: '2026-01-01', budget_nature: 'operating', requested_amount: 185000, approved_amount: 185000, spent_amount: 101000, currency: 'USD', note: 'Pump rehab and committee training.', state: 'active' }
]);

export const initiativeObjectiveLinksStore = ref<InitiativeObjectiveLinkRow[]>([
  { id: 1, strategic_objective_id: 2, strategic_initiative_id: 1, measure_id: 2, impact_rating_scale_point_id: 6, impact_note: 'Directly cuts licence cycle time.', budget_share_percent: 70, state: 'active' },
  { id: 2, strategic_objective_id: 1, strategic_initiative_id: 1, measure_id: 1, impact_rating_scale_point_id: 7, impact_note: 'Removes repeat counter visits.', budget_share_percent: 30, state: 'active' },
  { id: 3, strategic_objective_id: 1, strategic_initiative_id: 2, measure_id: 1, impact_rating_scale_point_id: 6, impact_note: 'Sets transparent citizen SLA expectations.', budget_share_percent: null, state: 'active' },
  { id: 4, strategic_objective_id: 9, strategic_initiative_id: 3, measure_id: 4, impact_rating_scale_point_id: 6, impact_note: 'Balances outlet stock cover days.', budget_share_percent: null, state: 'active' },
  { id: 5, strategic_objective_id: 14, strategic_initiative_id: 5, measure_id: null, impact_rating_scale_point_id: 6, impact_note: 'Delivers working water points.', budget_share_percent: null, state: 'active' }
]);

export const initiativeMilestonesStore = ref<InitiativeMilestoneRow[]>([
  { id: 1, strategic_initiative_id: 1, name: 'Process redesign approved', deliverable: 'Signed single-window SOP.', weight_percent: 20, due_date: '2026-09-30', completed_at: '2026-09-24', milestone_state: 'done', responsible_employee_id: 202, order: 1, state: 'active' },
  { id: 2, strategic_initiative_id: 1, name: 'Front desk refurbished', deliverable: 'Service hall counters handed over.', weight_percent: 30, due_date: '2026-12-31', completed_at: null, milestone_state: 'in_progress', responsible_employee_id: 204, order: 2, state: 'active' },
  { id: 3, strategic_initiative_id: 1, name: 'One-window service live', deliverable: 'Public launch across pilot branch.', weight_percent: 50, due_date: '2027-03-31', completed_at: null, milestone_state: 'pending', responsible_employee_id: 202, order: 3, state: 'active' },
  { id: 4, strategic_initiative_id: 3, name: 'Vendor selected', deliverable: 'Awarded forecasting software contract.', weight_percent: 20, due_date: '2026-09-15', completed_at: '2026-09-12', milestone_state: 'done', responsible_employee_id: 14, order: 1, state: 'active' },
  { id: 5, strategic_initiative_id: 5, name: '12 boreholes fixed', deliverable: 'Commissioning certificates signed.', weight_percent: 60, due_date: '2026-11-30', completed_at: null, milestone_state: 'in_progress', responsible_employee_id: 302, order: 1, state: 'active' }
]);

export const initiativeRequirementsStore = ref<InitiativeRequirementRow[]>([
  { id: 1, strategic_initiative_id: 1, requirement_type: 'personnel', name: 'Initiative lead', description: 'Coordinates reform workstreams.', quantity: 1, unit: 'number', amount: null, currency: null, employee_id: 202, role: 'Project Lead', allocation_percent: 40, organization_unit_id: 51, committee_id: null, needed_by: '2026-07-08', start_date: '2026-07-08', end_date: '2027-07-07', is_secured: true, secured_at: '2026-07-08', note: '', order: 1, state: 'active' },
  { id: 2, strategic_initiative_id: 1, requirement_type: 'personnel', name: 'Process analyst', description: 'Documents unified workflow rules.', quantity: 1, unit: 'number', amount: null, currency: null, employee_id: 204, role: 'Analyst', allocation_percent: 60, organization_unit_id: 51, committee_id: null, needed_by: '2026-07-08', start_date: '2026-07-08', end_date: '2027-03-31', is_secured: true, secured_at: '2026-07-08', note: '', order: 2, state: 'active' },
  { id: 3, strategic_initiative_id: 1, requirement_type: 'facility_space', name: 'Land, one-window hall', description: 'Dedicated ground-floor service hall.', quantity: 1, unit: 'other', amount: null, currency: null, employee_id: null, role: '', allocation_percent: null, organization_unit_id: 53, committee_id: null, needed_by: '2026-10-01', start_date: null, end_date: null, is_secured: false, secured_at: null, note: 'Renovation tender queued.', order: 3, state: 'active' },
  { id: 4, strategic_initiative_id: 1, requirement_type: 'management_support', name: 'Council charter decision', description: 'Mandate endorsement for unified counter.', quantity: null, unit: null, amount: null, currency: null, employee_id: null, role: '', allocation_percent: null, organization_unit_id: null, committee_id: 21, needed_by: '2026-09-01', start_date: null, end_date: null, is_secured: false, secured_at: null, note: 'Scheduled for next sitting.', order: 4, state: 'active' },
  { id: 5, strategic_initiative_id: 3, requirement_type: 'equipment', name: 'Forecasting servers', description: 'Dedicated compute nodes.', quantity: 2, unit: 'number', amount: 1450000, currency: 'ETB', employee_id: null, role: '', allocation_percent: null, organization_unit_id: 8, committee_id: null, needed_by: '2026-09-15', start_date: null, end_date: null, is_secured: false, secured_at: null, note: 'Procurement PO pending.', order: 1, state: 'active' }
]);

export const initiativeResponsibilitiesStore = ref<InitiativeResponsibilityRow[]>([
  { id: 1, strategic_initiative_id: 1, role: 'executive_owner', organization_unit_id: null, employee_id: 201, job_position_id: null, committee_id: null, party_name: '', is_primary: true, responsibility: 'Executive sponsor and blocker escalation.', effective_from: '2026-07-08', effective_to: null, assignment_state: 'approved', approved_at: '2026-07-07', decision_note: '', state: 'active' },
  { id: 2, strategic_initiative_id: 1, role: 'leader', organization_unit_id: null, employee_id: 202, job_position_id: null, committee_id: null, party_name: '', is_primary: true, responsibility: 'Day-to-day reform delivery.', effective_from: '2026-07-08', effective_to: null, assignment_state: 'approved', approved_at: '2026-07-07', decision_note: '', state: 'active' },
  { id: 3, strategic_initiative_id: 1, role: 'implementing', organization_unit_id: 51, employee_id: null, job_position_id: null, committee_id: null, party_name: '', is_primary: true, responsibility: 'Core counter operations rollout.', effective_from: '2026-07-08', effective_to: null, assignment_state: 'approved', approved_at: '2026-07-07', decision_note: '', state: 'active' },
  { id: 4, strategic_initiative_id: 1, role: 'supporting', organization_unit_id: 53, employee_id: null, job_position_id: null, committee_id: null, party_name: '', is_primary: false, responsibility: 'Change management and monitoring.', effective_from: '2026-07-08', effective_to: null, assignment_state: 'approved', approved_at: '2026-07-07', decision_note: '', state: 'active' },
  { id: 5, strategic_initiative_id: 5, role: 'funder', organization_unit_id: null, employee_id: null, job_position_id: null, committee_id: null, party_name: 'WASH Donor Consortium', is_primary: true, responsibility: 'Grant financing and semi-annual audit.', effective_from: '2026-02-01', effective_to: null, assignment_state: 'approved', approved_at: '2026-01-25', decision_note: '', state: 'active' }
]);

export const initiativeScoresStore = ref<InitiativeScoreRow[]>([
  { id: 1, strategic_initiative_id: 3, initiative_criterion_id: 1, points: 7, weighted_score: 3.15, note: 'Directly supports retail inventory goal.', state: 'active' },
  { id: 2, strategic_initiative_id: 3, initiative_criterion_id: 2, points: 5, weighted_score: 0.75, note: 'Healthy positive NPV.', state: 'active' },
  { id: 3, strategic_initiative_id: 3, initiative_criterion_id: 3, points: 5, weighted_score: 0.5, note: 'Moderate capital outlay.', state: 'active' },
  { id: 4, strategic_initiative_id: 3, initiative_criterion_id: 4, points: 8, weighted_score: 0.8, note: 'Core team available internally.', state: 'active' },
  { id: 5, strategic_initiative_id: 3, initiative_criterion_id: 6, points: 3, weighted_score: 0.3, note: 'Depends on clean POS history.', state: 'active' },
  { id: 6, strategic_initiative_id: 3, initiative_criterion_id: 5, points: 8.5, weighted_score: 0.85, note: 'Within single fiscal year.', state: 'active' }
]);

// ─── Helpers ─────────────────────────────────────────────────────────────────
/** Codes are generated: the name's first letters and the record number. */
export function buildMeasureCode(name: string, id: number): string {
  const letters = name.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '').slice(0, 3) || 'KPI';
  return `${letters}${String(id).padStart(2, '0')}`;
}

type NewMeasureFields = Pick<
  MeasureRecord,
  | 'name' | 'description' | 'entity_id' | 'indicator_type' | 'frequency' | 'unit' | 'dimension' | 'currency'
  | 'polarity' | 'range_min' | 'range_max' | 'scoring_method' | 'score_cap_percent' | 'score_floor_percent'
  | 'tolerance_value' | 'tolerance_percent' | 'rating_scale_id' | 'aggregation' | 'data_source' | 'requires_evidence'
>;

/** Adds a measure defined on another form as a shared, active one, and returns its id. */
export function addSharedMeasure(fields: NewMeasureFields): number {
  const id = Math.max(0, ...measuresStore.value.map((m) => m.id)) + 1;
  measuresStore.value.unshift({
    ...fields,
    id,
    code: buildMeasureCode(fields.name, id),
    perspective_id: null,
    decimals: 2,
    formula: '',
    formula_text: '',
    kpi_id: '',
    means_of_verification: '',
    collection_method: null,
    collection_instruction: '',
    evidence_threshold_percent: null,
    availability_lag_days: null,
    data_quality: null,
    yellow_below_percent: null,
    red_below_percent: null,
    is_proxy: false,
    proxy_for_measure_id: null,
    proxy_note: '',
    is_diagnostic: false,
    is_shared: true,
    effective_from: new Date().toISOString().slice(0, 10),
    effective_to: null,
    superseded_by_id: null,
    change_reason: '',
    state: 'active'
  });
  return id;
}

export function getMeasureName(id: number | null | undefined): string {
  if (!id) return '—';
  return measuresStore.value.find((m) => m.id === id)?.name || `Measure #${id}`;
}

export function getMeasureCode(id: number | null | undefined): string {
  if (!id) return '—';
  return measuresStore.value.find((m) => m.id === id)?.code || `M-${id}`;
}

export function getAccountabilityHolderType(row: MeasureAccountabilityRow): AccountabilityHolderType {
  if (row.employee_id !== null) return 'employee';
  if (row.job_position_id !== null) return 'job_position';
  if (row.organization_unit_id !== null) return 'organization_unit';
  if (row.committee_id !== null) return 'committee';
  return 'holder_rule';
}

export function getTargetTypeColor(type: TargetType): BadgeColor {
  if (type === 'horizon') return 'primary';
  if (type === 'stretch') return 'indigo';
  if (type === 'bhag') return 'purple';
  return 'blue';
}

export function getPolarityColor(polarity: MeasurePolarity): BadgeColor {
  if (polarity === 'higher_is_better') return 'success';
  if (polarity === 'lower_is_better') return 'indigo';
  return 'blue';
}

export function supersedeMeasureVersion(source: MeasureRecord): number {
  const nextId = (list: Array<{ id: number }>) =>
    list.length ? Math.max(...list.map((item) => item.id)) + 1 : 1;
  const newId = nextId(measuresStore.value);
  const today = new Date().toISOString().slice(0, 10);

  measuresStore.value.unshift({
    ...source,
    id: newId,
    effective_from: today,
    effective_to: null,
    superseded_by_id: null,
    change_reason: `Superseded ${source.code} effective ${source.effective_from}.`,
    state: 'active'
  });

  source.effective_to = today;
  source.superseded_by_id = newId;

  const base = nextId(measureAccountabilitiesStore.value);
  measureAccountabilitiesStore.value
    .filter((a) => a.measure_id === source.id)
    .forEach((a, idx) => {
      measureAccountabilitiesStore.value.push({
        ...a,
        id: base + idx,
        measure_id: newId,
        effective_from: today,
        effective_to: null
      });
    });

  return newId;
}

export function getInitiativeStateColor(state: InitiativeState): BadgeColor {
  if (state === 'completed') return 'success';
  if (state === 'approved') return 'primary';
  if (state === 'in_progress') return 'indigo';
  if (state === 'prioritised') return 'purple';
  if (state === 'proposed') return 'blue';
  if (state === 'on_hold') return 'warning';
  if (state === 'cancelled' || state === 'eliminated') return 'error';
  return 'gray';
}

export function getMilestoneStateColor(state: MilestoneState): BadgeColor {
  if (state === 'done') return 'success';
  if (state === 'in_progress') return 'indigo';
  if (state === 'missed') return 'error';
  if (state === 'dropped') return 'gray';
  return 'warning';
}

export function getResponsibilityHolderType(row: InitiativeResponsibilityRow): ResponsibilityHolderType {
  if (row.organization_unit_id !== null) return 'organization_unit';
  if (row.employee_id !== null) return 'employee';
  if (row.job_position_id !== null) return 'job_position';
  if (row.committee_id !== null) return 'committee';
  return 'party';
}

export function getInitiativeBudgetTotal(initiativeId: number): number {
  return initiativeBudgetLinesStore.value
    .filter((b) => b.strategic_initiative_id === initiativeId && b.state === 'active')
    .reduce((sum, b) => sum + Number(b.requested_amount || 0), 0);
}

export function getInitiativeApprovedTotal(initiativeId: number): number {
  return initiativeBudgetLinesStore.value
    .filter((b) => b.strategic_initiative_id === initiativeId && b.state === 'active')
    .reduce((sum, b) => sum + Number(b.approved_amount || 0), 0);
}

export function getInitiativeWeightedScore(initiativeId: number): number {
  const rows = initiativeScoresStore.value.filter((s) => s.strategic_initiative_id === initiativeId && s.state === 'active');
  if (!rows.length) return 0;
  return Math.round(rows.reduce((sum, r) => sum + Number(r.weighted_score || 0), 0) * 1000) / 1000;
}
