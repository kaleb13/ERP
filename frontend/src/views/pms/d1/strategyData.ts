import { ref } from 'vue';
import type { BadgeColor } from '../../../components/common/ui/BaseBadge.vue';

// ═════════════════════════════════════════════════════════════════════════════
// GROUP 2 — STRATEGY FOUNDATION (15 tables from 14.2)
// Source: PMS/Designer 1 - hr_pms-v9.sql (##14.0.2 & ##2.1–2.3)
// ═════════════════════════════════════════════════════════════════════════════

// ─── ##14.0.2 Lookup Enums ───────────────────────────────────────────────────
export type StrategicPlanState =
  | 'draft'
  | 'consultation'
  | 'submitted'
  | 'approved'
  | 'active'
  | 'revised'
  | 'closed';

export type ValueDiscipline =
  | 'operational_excellence'
  | 'product_leadership'
  | 'customer_intimacy';

export type ThemeCategory =
  | 'core_mandate'
  | 'service_delivery'
  | 'growth'
  | 'efficiency'
  | 'capacity_building'
  | 'governance'
  | 'partnership'
  | 'other';

export type AssessmentMethod =
  | 'swot'
  | 'pestle'
  | 'mandate_analysis'
  | 'stakeholder_analysis'
  | 'industry_analysis'
  | 'policy_review'
  | 'other';

export type AssessmentItemType =
  | 'strength'
  | 'weakness'
  | 'opportunity'
  | 'threat'
  | 'pain'
  | 'enabler'
  | 'strategic_issue'
  | 'mandate_requirement'
  | 'policy_alignment';

export type PestleFactor =
  | 'political'
  | 'economic'
  | 'social'
  | 'technological'
  | 'legal'
  | 'environmental'
  | 'demographic';

export type AssessmentCategory =
  | 'human_resource'
  | 'material_resource'
  | 'financial_resource'
  | 'internal_revenue'
  | 'information_systems'
  | 'student_service'
  | 'general_service'
  | 'physical_facilities'
  | 'policies_guidelines'
  | 'management_practice'
  | 'intangibles';

export type AssessmentImpact = 'high' | 'medium' | 'low';

export type PlanStatementType =
  | 'mission'
  | 'vision'
  | 'core_value'
  | 'strategic_result'
  | 'destination'
  | 'strategy'
  | 'monitoring_evaluation'
  | 'bhag'
  | 'tagline'
  | 'mandate'
  | 'policy_basis'
  | 'planning_assumption';

export type StakeholderSegmentType =
  | 'customer'
  | 'beneficiary'
  | 'regulator'
  | 'partner'
  | 'donor'
  | 'supplier'
  | 'employee'
  | 'community'
  | 'owner'
  | 'other';

export type ValuePropositionType =
  | 'expectation'
  | 'promise'
  | 'requirement'
  | 'dissatisfier';

export type ValueAttribute =
  | 'function'
  | 'quality'
  | 'timeliness'
  | 'price_cost'
  | 'relationship'
  | 'image'
  | 'other';

export type StakeholderAttribute =
  | 'revenue_impact'
  | 'influence'
  | 'interest'
  | 'direct_benefit'
  | 'mandate_importance'
  | 'urgency'
  | 'contact_frequency';

// ─── ##2.2 Lookup Enums (Exact ##14.0.2 values) ──────────────────────────────
export type ObjectiveScope = 'theme' | 'corporate';
export type ObjectiveKind = 'outcome' | 'activity';
export type ResultLevel = 'input' | 'impact' | 'outcome' | 'output' | 'activity';
export type ObjectiveCategory =
  | 'revenue_growth'
  | 'productivity'
  | 'operational_excellence'
  | 'product_leadership'
  | 'customer_intimacy'
  | 'operations_management'
  | 'customer_management'
  | 'innovation'
  | 'regulatory_social'
  | 'human_capital'
  | 'information_capital'
  | 'organizational_capital'
  | 'service_delivery'
  | 'good_governance'
  | 'other';
export type ObjectiveCascadeType = 'common' | 'shared' | 'hybrid';
export type RollupMethod = 'average' | 'weighted_average' | 'sum' | 'highest' | 'lowest' | 'none';
export type ObjectiveLinkStrength = 'weak' | 'moderate' | 'strong';
export type LinkValidation = 'untested' | 'supported' | 'inconclusive' | 'refuted';

// ─── ##2.3 Lookup Enums (Exact ##14.0.2 values) ──────────────────────────────
export type AssignmentRole = 'lead' | 'contributor' | 'informed';
export type CascadeSignificance = 'predominant' | 'significant' | 'minor';
export type CascadeAssignmentState = 'proposed' | 'approved' | 'rejected';
export type AssignmentTargetType = 'unit' | 'scorecard_level' | 'position' | 'staff_category';

// ─── ##2.1 Strategic Plans (9 tables) ────────────────────────────────────────
export interface StrategicPlanRecord {
  id: number;
  code: string;
  name: string;
  description: string;
  entity_id: number;
  performance_framework_id: number;
  value_discipline: ValueDiscipline | null;
  plan_state: StrategicPlanState;
  period_start: string;
  period_end: string;
  sponsor_employee_id: number | null;
  owner_employee_id: number | null;
  organization_unit_id: number | null;
  preparation_committee_id: number | null;
  committee_id: number | null;
  cascading_committee_id: number | null;
  parent_id: number | null;
  revised_from_id: number | null;
  revision_reason: string;
  revision_initiated_by_employee_id: number | null;
  revision_effective_from: string | null;
  locked_at: string | null;
  locked_by_employee_id: number | null;
  initiative_budget_ceiling: number | null;
  initiative_budget_currency: string | null;
  max_active_initiatives: number | null;
  first_results_due: string | null;
  approved_at: string | null;
  state: 'active' | 'inactive';
}

export interface StrategicPlanPerspectiveRow {
  id: number;
  strategic_plan_id: number;
  perspective_id: number;
  weight_percent: number | null;
  order: number;
  state: 'active' | 'inactive';
}

export interface StrategicThemeRow {
  id: number;
  strategic_plan_id: number;
  code: string;
  name: string;
  description: string;
  strategic_result: string;
  category: ThemeCategory | null;
  owner_employee_id: number | null;
  colour: string;
  order: number;
  state: 'active' | 'inactive';
}

export interface StrategicPlanAssessmentRow {
  id: number;
  strategic_plan_id: number;
  method: AssessmentMethod;
  item_type: AssessmentItemType;
  pestle_factor: PestleFactor | null;
  category: AssessmentCategory | null;
  sub_category: string;
  time_frame_from: string | null;
  time_frame_to: string | null;
  contingency_plan: string;
  strategic_theme_id: number | null;
  performance_directive_id: number | null;
  perspective_id: number | null;
  stakeholder_segment_id: number | null;
  organization_unit_id: number | null;
  title: string;
  body: string;
  evidence: string;
  impact: AssessmentImpact | null;
  likelihood: AssessmentImpact | null;
  priority: number | null;
  source_assessment_id: number | null;
  order: number;
  state: 'active' | 'inactive';
}

export interface StrategicPlanAssessmentItemLinkRow {
  id: number;
  strategic_plan_assessment_id: number;
  source_assessment_id: number;
  note: string;
  state: 'active' | 'inactive';
}

export interface StrategicPlanStatementRow {
  id: number;
  strategic_plan_id: number;
  statement_type: PlanStatementType;
  title: string;
  body: string;
  company_value: string;
  horizon_date: string | null;
  order: number;
  state: 'active' | 'inactive';
}

export interface StakeholderSegmentRow {
  id: number;
  strategic_plan_id: number;
  code: string;
  name: string;
  description: string;
  segment_type: StakeholderSegmentType;
  is_customer: boolean;
  size_estimate: number | null;
  influence_rank: number | null;
  owner_employee_id: number | null;
  order: number;
  state: 'active' | 'inactive';
}

export interface StakeholderValuePropositionRow {
  id: number;
  stakeholder_segment_id: number;
  proposition_type: ValuePropositionType;
  attribute: ValueAttribute | null;
  product_service: string;
  statement: string;
  perspective_id: number | null;
  priority: number | null;
  is_published: boolean;
  published_at: string | null;
  published_until: string | null;
  service_standard: string;
  order: number;
  state: 'active' | 'inactive';
}

export interface StakeholderSegmentRatingRow {
  id: number;
  stakeholder_segment_id: number;
  attribute: StakeholderAttribute;
  rating_scale_point_id: number;
  note: string;
  state: 'active' | 'inactive';
}

// ─── ##2.2 Objectives & Strategy Map (5 tables) ─────────────────────────────
export interface StrategicObjectiveRecord {
  id: number;
  strategic_plan_id: number;
  strategic_plan_perspective_id: number | null;
  parent_id: number | null;
  objective_level_id: number | null;
  scope: ObjectiveScope | null;
  introduced_at_scorecard_level_id: number | null;
  code: string;
  name: string;
  statement: string;
  expected_result: string;
  objective_kind: ObjectiveKind | null;
  result_level: ResultLevel | null;
  category: ObjectiveCategory | null;
  weight_percent: number | null;
  absolute_weight_percent: number | null;
  cascade_type: ObjectiveCascadeType | null;
  rollup_method: RollupMethod | null;
  owner_employee_id: number | null;
  assumptions_risks: string;
  order: number;
  state: 'active' | 'inactive';
}

export interface StrategicObjectiveLinkRecord {
  id: number;
  strategic_plan_id: number;
  cause_objective_id: number;
  effect_objective_id: number;
  strength: ObjectiveLinkStrength | null;
  lag_months: number | null;
  hypothesis: string;
  validation: LinkValidation | null;
  validation_note: string;
  state: 'active' | 'inactive';
}

export interface StrategicObjectiveThemeRecord {
  id: number;
  strategic_objective_id: number;
  strategic_theme_id: number;
  is_primary: boolean;
  delivers_result: boolean;
  state: 'active' | 'inactive';
}

export interface StrategicObjectiveConsolidationRecord {
  id: number;
  strategic_plan_id: number;
  theme_objective_id: number;
  corporate_objective_id: number;
  note: string;
  state: 'active' | 'inactive';
}

export interface StrategicObjectiveAssessmentRecord {
  id: number;
  strategic_objective_id: number;
  strategic_plan_assessment_id: number;
  contribution: AssessmentImpact | null;
  note: string;
  state: 'active' | 'inactive';
}

// ─── ##2.3 Cascade Assignments (1 table) ─────────────────────────────────────
export interface StrategicObjectiveAssignmentRecord {
  id: number;
  entity_id: number;
  strategic_objective_id: number;
  organization_unit_id: number | null;
  scorecard_level_id: number | null;
  job_position_id: number | null;
  staff_category: string | null;
  role: AssignmentRole;
  allocation_percent: number | null;
  significance: CascadeSignificance | null;
  effective_from: string;
  effective_to: string | null;
  assignment_state: CascadeAssignmentState;
  approved_at: string | null;
  note: string;
  state: 'active' | 'inactive';
}

// ─── Option Catalogs (Exact ##14.0.2 values) ─────────────────────────────────
export const planStateOptions: Array<{ value: StrategicPlanState; label: string }> = [
  { value: 'draft', label: 'Draft' },
  { value: 'consultation', label: 'Consultation' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'approved', label: 'Approved' },
  { value: 'active', label: 'Active' },
  { value: 'revised', label: 'Revised' },
  { value: 'closed', label: 'Closed' }
];

export const valueDisciplineOptions: Array<{ value: ValueDiscipline; label: string }> = [
  { value: 'operational_excellence', label: 'Operational Excellence' },
  { value: 'product_leadership', label: 'Product Leadership' },
  { value: 'customer_intimacy', label: 'Customer Intimacy' }
];

export const themeCategoryOptions: Array<{ value: ThemeCategory; label: string }> = [
  { value: 'core_mandate', label: 'Core Mandate' },
  { value: 'service_delivery', label: 'Service Delivery' },
  { value: 'growth', label: 'Growth' },
  { value: 'efficiency', label: 'Efficiency' },
  { value: 'capacity_building', label: 'Capacity Building' },
  { value: 'governance', label: 'Governance' },
  { value: 'partnership', label: 'Partnership' },
  { value: 'other', label: 'Other' }
];

export const assessmentMethodOptions: Array<{ value: AssessmentMethod; label: string }> = [
  { value: 'swot', label: 'SWOT' },
  { value: 'pestle', label: 'PESTLE' },
  { value: 'mandate_analysis', label: 'Mandate Analysis' },
  { value: 'stakeholder_analysis', label: 'Stakeholder Analysis' },
  { value: 'industry_analysis', label: 'Industry Analysis' },
  { value: 'policy_review', label: 'Policy Review' },
  { value: 'other', label: 'Other' }
];

export const assessmentItemTypeOptions: Array<{ value: AssessmentItemType; label: string }> = [
  { value: 'strength', label: 'Strength' },
  { value: 'weakness', label: 'Weakness' },
  { value: 'opportunity', label: 'Opportunity' },
  { value: 'threat', label: 'Threat' },
  { value: 'pain', label: 'Pain' },
  { value: 'enabler', label: 'Enabler' },
  { value: 'strategic_issue', label: 'Strategic Issue' },
  { value: 'mandate_requirement', label: 'Mandate Requirement' },
  { value: 'policy_alignment', label: 'Policy Alignment' }
];

export const pestleFactorOptions: Array<{ value: PestleFactor; label: string }> = [
  { value: 'political', label: 'Political' },
  { value: 'economic', label: 'Economic' },
  { value: 'social', label: 'Social' },
  { value: 'technological', label: 'Technological' },
  { value: 'legal', label: 'Legal' },
  { value: 'environmental', label: 'Environmental' },
  { value: 'demographic', label: 'Demographic' }
];

export const assessmentCategoryOptions: Array<{ value: AssessmentCategory; label: string }> = [
  { value: 'human_resource', label: 'Human Resource' },
  { value: 'material_resource', label: 'Material Resource' },
  { value: 'financial_resource', label: 'Financial Resource' },
  { value: 'internal_revenue', label: 'Internal Revenue' },
  { value: 'information_systems', label: 'Information Systems' },
  { value: 'student_service', label: 'Student Service' },
  { value: 'general_service', label: 'General Service' },
  { value: 'physical_facilities', label: 'Physical Facilities' },
  { value: 'policies_guidelines', label: 'Policies & Guidelines' },
  { value: 'management_practice', label: 'Management Practice' },
  { value: 'intangibles', label: 'Intangibles' }
];

export const assessmentImpactOptions: Array<{ value: AssessmentImpact; label: string }> = [
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' }
];

export const planStatementTypeOptions: Array<{ value: PlanStatementType; label: string }> = [
  { value: 'mission', label: 'Mission' },
  { value: 'vision', label: 'Vision' },
  { value: 'core_value', label: 'Core Value' },
  { value: 'strategic_result', label: 'Strategic Result' },
  { value: 'destination', label: 'Destination' },
  { value: 'strategy', label: 'Strategy' },
  { value: 'monitoring_evaluation', label: 'Monitoring & Evaluation' },
  { value: 'bhag', label: 'BHAG' },
  { value: 'tagline', label: 'Tagline' },
  { value: 'mandate', label: 'Mandate' },
  { value: 'policy_basis', label: 'Policy Basis' },
  { value: 'planning_assumption', label: 'Planning Assumption' }
];

export const stakeholderSegmentTypeOptions: Array<{ value: StakeholderSegmentType; label: string }> = [
  { value: 'customer', label: 'Customer' },
  { value: 'beneficiary', label: 'Beneficiary' },
  { value: 'regulator', label: 'Regulator' },
  { value: 'partner', label: 'Partner' },
  { value: 'donor', label: 'Donor' },
  { value: 'supplier', label: 'Supplier' },
  { value: 'employee', label: 'Employee' },
  { value: 'community', label: 'Community' },
  { value: 'owner', label: 'Owner' },
  { value: 'other', label: 'Other' }
];

export const valuePropositionTypeOptions: Array<{ value: ValuePropositionType; label: string }> = [
  { value: 'expectation', label: 'Expectation' },
  { value: 'promise', label: 'Promise' },
  { value: 'requirement', label: 'Requirement' },
  { value: 'dissatisfier', label: 'Dissatisfier' }
];

export const valueAttributeOptions: Array<{ value: ValueAttribute; label: string }> = [
  { value: 'function', label: 'Function' },
  { value: 'quality', label: 'Quality' },
  { value: 'timeliness', label: 'Timeliness' },
  { value: 'price_cost', label: 'Price / Cost' },
  { value: 'relationship', label: 'Relationship' },
  { value: 'image', label: 'Image' },
  { value: 'other', label: 'Other' }
];

export const stakeholderAttributeOptions: Array<{ value: StakeholderAttribute; label: string }> = [
  { value: 'revenue_impact', label: 'Revenue Impact' },
  { value: 'influence', label: 'Influence' },
  { value: 'interest', label: 'Interest' },
  { value: 'direct_benefit', label: 'Direct Benefit' },
  { value: 'mandate_importance', label: 'Mandate Importance' },
  { value: 'urgency', label: 'Urgency' },
  { value: 'contact_frequency', label: 'Contact Frequency' }
];

export const currencyOptions = [
  { value: 'ETB', label: 'ETB' },
  { value: 'USD', label: 'USD' },
  { value: 'EUR', label: 'EUR' }
];

export const objectiveScopeOptions: Array<{ value: ObjectiveScope; label: string }> = [
  { value: 'corporate', label: 'Corporate' },
  { value: 'theme', label: 'Theme Map' }
];

export const objectiveKindOptions: Array<{ value: ObjectiveKind; label: string }> = [
  { value: 'outcome', label: 'Outcome' },
  { value: 'activity', label: 'Activity' }
];

export const resultLevelOptions: Array<{ value: ResultLevel; label: string }> = [
  { value: 'impact', label: 'Impact' },
  { value: 'outcome', label: 'Outcome' },
  { value: 'output', label: 'Output' },
  { value: 'activity', label: 'Activity' },
  { value: 'input', label: 'Input' }
];

export const objectiveCategoryOptions: Array<{ value: ObjectiveCategory; label: string }> = [
  { value: 'revenue_growth', label: 'Revenue Growth' },
  { value: 'productivity', label: 'Productivity' },
  { value: 'operational_excellence', label: 'Operational Excellence' },
  { value: 'product_leadership', label: 'Product Leadership' },
  { value: 'customer_intimacy', label: 'Customer Intimacy' },
  { value: 'operations_management', label: 'Operations Management' },
  { value: 'customer_management', label: 'Customer Management' },
  { value: 'innovation', label: 'Innovation' },
  { value: 'regulatory_social', label: 'Regulatory & Social' },
  { value: 'human_capital', label: 'Human Capital' },
  { value: 'information_capital', label: 'Information Capital' },
  { value: 'organizational_capital', label: 'Organizational Capital' },
  { value: 'service_delivery', label: 'Service Delivery' },
  { value: 'good_governance', label: 'Good Governance' },
  { value: 'other', label: 'Other' }
];

export const objectiveCascadeTypeOptions: Array<{ value: ObjectiveCascadeType; label: string }> = [
  { value: 'common', label: 'Common' },
  { value: 'shared', label: 'Shared' },
  { value: 'hybrid', label: 'Hybrid' }
];

export const rollupMethodOptions: Array<{ value: RollupMethod; label: string }> = [
  { value: 'average', label: 'Average' },
  { value: 'weighted_average', label: 'Weighted Average' },
  { value: 'sum', label: 'Sum' },
  { value: 'highest', label: 'Highest' },
  { value: 'lowest', label: 'Lowest' },
  { value: 'none', label: 'None' }
];

export const objectiveLinkStrengthOptions: Array<{ value: ObjectiveLinkStrength; label: string }> = [
  { value: 'strong', label: 'Strong' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'weak', label: 'Weak' }
];

export const linkValidationOptions: Array<{ value: LinkValidation; label: string }> = [
  { value: 'untested', label: 'Untested' },
  { value: 'supported', label: 'Supported' },
  { value: 'inconclusive', label: 'Inconclusive' },
  { value: 'refuted', label: 'Refuted' }
];

export const assignmentRoleOptions: Array<{ value: AssignmentRole; label: string }> = [
  { value: 'lead', label: 'Lead' },
  { value: 'contributor', label: 'Contributor' },
  { value: 'informed', label: 'Informed' }
];

export const cascadeSignificanceOptions: Array<{ value: CascadeSignificance; label: string }> = [
  { value: 'predominant', label: 'Predominant' },
  { value: 'significant', label: 'Significant' },
  { value: 'minor', label: 'Minor' }
];

export const cascadeAssignmentStateOptions: Array<{ value: CascadeAssignmentState; label: string }> = [
  { value: 'proposed', label: 'Proposed' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' }
];

export const assignmentTargetTypeOptions: Array<{ value: AssignmentTargetType; label: string }> = [
  { value: 'unit', label: 'Organization Unit' },
  { value: 'scorecard_level', label: 'Scorecard Level' },
  { value: 'position', label: 'Job Position' },
  { value: 'staff_category', label: 'Staff Category' }
];

export const staffCategoryOptions = [
  { value: 'executive', label: 'Executive' },
  { value: 'professional', label: 'Professional' },
  { value: 'technical', label: 'Technical' },
  { value: 'administrative', label: 'Administrative' },
  { value: 'support', label: 'Support' }
];

export const ASSIGNMENT_STATE_TRANSITIONS: Record<CascadeAssignmentState, CascadeAssignmentState[]> = {
  proposed: ['approved', 'rejected'],
  approved: ['rejected'],
  rejected: ['proposed']
};

export const PLAN_STATE_TRANSITIONS: Record<StrategicPlanState, StrategicPlanState[]> = {
  draft: ['consultation'],
  consultation: ['submitted', 'draft'],
  submitted: ['approved', 'draft'],
  approved: ['active', 'revised'],
  active: ['revised', 'closed'],
  revised: ['closed'],
  closed: []
};

// ─── Seeded Stores (Exact SQL examples from ##2.1) ───────────────────────────
export const strategicPlansStore = ref<StrategicPlanRecord[]>([
  {
    id: 1,
    code: 'SP-2018EC-2022EC',
    name: 'Trade Bureau plan',
    description: 'Five-year federal trade licensing modernization, compliance enforcement, and citizen-service strategy.',
    entity_id: 20,
    performance_framework_id: 6,
    value_discipline: 'operational_excellence',
    plan_state: 'active',
    period_start: '2026-07-08',
    period_end: '2031-07-07',
    sponsor_employee_id: 201,
    owner_employee_id: 202,
    organization_unit_id: 53,
    preparation_committee_id: 23,
    committee_id: 21,
    cascading_committee_id: 22,
    parent_id: null,
    revised_from_id: null,
    revision_reason: '',
    revision_initiated_by_employee_id: null,
    revision_effective_from: null,
    locked_at: '2026-07-08',
    locked_by_employee_id: 201,
    initiative_budget_ceiling: 45000000,
    initiative_budget_currency: 'ETB',
    max_active_initiatives: 12,
    first_results_due: '2027-01-07',
    approved_at: '2026-07-06',
    state: 'active'
  },
  {
    id: 2,
    code: 'SP-2026-2028',
    name: 'Haleta Group plan',
    description: 'Group-wide profitability, omnichannel retail expansion, sustainability, and global reach roadmap.',
    entity_id: 3,
    performance_framework_id: 2,
    value_discipline: 'customer_intimacy',
    plan_state: 'active',
    period_start: '2026-07-08',
    period_end: '2029-07-07',
    sponsor_employee_id: 7,
    owner_employee_id: 22,
    organization_unit_id: 2,
    preparation_committee_id: 6,
    committee_id: 6,
    cascading_committee_id: 6,
    parent_id: null,
    revised_from_id: null,
    revision_reason: '',
    revision_initiated_by_employee_id: null,
    revision_effective_from: null,
    locked_at: '2026-07-08',
    locked_by_employee_id: 7,
    initiative_budget_ceiling: 120000000,
    initiative_budget_currency: 'ETB',
    max_active_initiatives: 20,
    first_results_due: '2027-03-31',
    approved_at: '2026-07-05',
    state: 'active'
  },
  {
    id: 3,
    code: 'SP-RETAIL-2026',
    name: 'Retail growth plan',
    description: 'Regional retail division growth plan aligned under Haleta Group plan.',
    entity_id: 7,
    performance_framework_id: 2,
    value_discipline: 'customer_intimacy',
    plan_state: 'approved',
    period_start: '2026-07-08',
    period_end: '2029-07-07',
    sponsor_employee_id: 44,
    owner_employee_id: 44,
    organization_unit_id: 8,
    preparation_committee_id: null,
    committee_id: 6,
    cascading_committee_id: 6,
    parent_id: 2,
    revised_from_id: null,
    revision_reason: '',
    revision_initiated_by_employee_id: null,
    revision_effective_from: null,
    locked_at: null,
    locked_by_employee_id: null,
    initiative_budget_ceiling: 28000000,
    initiative_budget_currency: 'ETB',
    max_active_initiatives: 8,
    first_results_due: '2027-01-15',
    approved_at: '2026-07-07',
    state: 'active'
  },
  {
    id: 4,
    code: 'SP-WASH-2026',
    name: 'WASH programme',
    description: 'Four-year safely-managed water, sanitation, and hygiene programme under RBM LogFrame.',
    entity_id: 30,
    performance_framework_id: 3,
    value_discipline: 'product_leadership',
    plan_state: 'active',
    period_start: '2026-01-01',
    period_end: '2029-12-31',
    sponsor_employee_id: 301,
    owner_employee_id: 302,
    organization_unit_id: 61,
    preparation_committee_id: 31,
    committee_id: 31,
    cascading_committee_id: 31,
    parent_id: null,
    revised_from_id: null,
    revision_reason: '',
    revision_initiated_by_employee_id: null,
    revision_effective_from: null,
    locked_at: '2026-01-10',
    locked_by_employee_id: 301,
    initiative_budget_ceiling: 3400000,
    initiative_budget_currency: 'USD',
    max_active_initiatives: 10,
    first_results_due: '2026-06-30',
    approved_at: '2025-12-20',
    state: 'active'
  },
  {
    id: 5,
    code: 'SP-2013EC-2017EC',
    name: 'Previous plan',
    description: 'Completed prior five-year Federal Trade Bureau strategic cycle archived for baseline comparison.',
    entity_id: 20,
    performance_framework_id: 6,
    value_discipline: 'operational_excellence',
    plan_state: 'closed',
    period_start: '2021-07-08',
    period_end: '2026-07-07',
    sponsor_employee_id: 201,
    owner_employee_id: 202,
    organization_unit_id: 53,
    preparation_committee_id: 23,
    committee_id: 21,
    cascading_committee_id: 22,
    parent_id: null,
    revised_from_id: null,
    revision_reason: '',
    revision_initiated_by_employee_id: null,
    revision_effective_from: null,
    locked_at: '2021-07-08',
    locked_by_employee_id: 201,
    initiative_budget_ceiling: 30000000,
    initiative_budget_currency: 'ETB',
    max_active_initiatives: 10,
    first_results_due: '2022-01-07',
    approved_at: '2021-07-05',
    state: 'inactive'
  }
]);

export const planPerspectivesStore = ref<StrategicPlanPerspectiveRow[]>([
  { id: 1, strategic_plan_id: 1, perspective_id: 11, weight_percent: 25, order: 1, state: 'active' },
  { id: 2, strategic_plan_id: 1, perspective_id: 12, weight_percent: 10, order: 2, state: 'active' },
  { id: 3, strategic_plan_id: 1, perspective_id: 13, weight_percent: 40, order: 3, state: 'active' },
  { id: 4, strategic_plan_id: 1, perspective_id: 14, weight_percent: 25, order: 4, state: 'active' },
  { id: 5, strategic_plan_id: 2, perspective_id: 5, weight_percent: 20, order: 1, state: 'active' },
  { id: 6, strategic_plan_id: 2, perspective_id: 6, weight_percent: 30, order: 2, state: 'active' },
  { id: 7, strategic_plan_id: 2, perspective_id: 7, weight_percent: 30, order: 3, state: 'active' },
  { id: 8, strategic_plan_id: 2, perspective_id: 8, weight_percent: 20, order: 4, state: 'active' },
  { id: 9, strategic_plan_id: 4, perspective_id: 9, weight_percent: 100, order: 1, state: 'active' }
]);

export const strategicThemesStore = ref<StrategicThemeRow[]>([
  { id: 1, strategic_plan_id: 1, code: 'T1', name: 'Service excellence', description: 'Modern one-stop trade licensing and responsive desk support.', strategic_result: '95% of trade licences completed in one visit.', category: 'service_delivery', owner_employee_id: 202, colour: '#0B529C', order: 1, state: 'active' },
  { id: 2, strategic_plan_id: 1, code: 'T2', name: 'Good governance', description: 'Fair, transparent market regulation and rent-seeking prevention.', strategic_result: 'Zero unresolved integrity breaches across districts.', category: 'governance', owner_employee_id: 201, colour: '#009966', order: 2, state: 'active' },
  { id: 3, strategic_plan_id: 2, code: 'T1', name: 'Profitable growth', description: 'Disciplined revenue expansion and margin protection.', strategic_result: 'Sustained double-digit EBITDA growth.', category: 'growth', owner_employee_id: 44, colour: '#009966', order: 1, state: 'active' },
  { id: 4, strategic_plan_id: 2, code: 'T2', name: 'Operational productivity', description: 'Lean fulfillment, inventory turns, and process automation.', strategic_result: '20% reduction in operating unit cost.', category: 'efficiency', owner_employee_id: 22, colour: '#E17100', order: 2, state: 'active' },
  { id: 5, strategic_plan_id: 4, code: 'RA1', name: 'Result area 1: Water', description: 'Community-managed water supply schemes across Afar kebeles.', strategic_result: '180 kebeles with safely-managed water.', category: 'core_mandate', owner_employee_id: 302, colour: '#0069A8', order: 1, state: 'active' },
  { id: 6, strategic_plan_id: 2, code: 'T3', name: 'Sustainability', description: 'Long-term resource stewardship and waste reduction.', strategic_result: 'Net-positive environmental footprint across hubs.', category: 'core_mandate', owner_employee_id: null, colour: '#009966', order: 3, state: 'active' },
  { id: 7, strategic_plan_id: 2, code: 'T4', name: 'Organizational Development', description: 'Talent readiness, digital systems, and culture.', strategic_result: 'Top-quartile employee engagement score.', category: 'capacity_building', owner_employee_id: null, colour: '#8200DB', order: 4, state: 'active' },
  { id: 8, strategic_plan_id: 2, code: 'T5', name: 'Global Reach', description: 'Cross-border partnerships and export channels.', strategic_result: 'Established regional distribution presence.', category: 'partnership', owner_employee_id: null, colour: '#0B529C', order: 5, state: 'active' }
]);

export const stakeholderSegmentsStore = ref<StakeholderSegmentRow[]>([
  { id: 1, strategic_plan_id: 1, code: 'SEG-TRADER', name: 'Licensed traders', description: 'Registered merchants and service businesses applying for or renewing trade licences.', segment_type: 'customer', is_customer: true, size_estimate: 42000, influence_rank: 1, owner_employee_id: 202, order: 1, state: 'active' },
  { id: 2, strategic_plan_id: 1, code: 'SEG-MOTRADE', name: 'Ministry of Trade', description: 'Federal regulatory ministry delegating licensing mandates and auditing quarterly compliance.', segment_type: 'regulator', is_customer: false, size_estimate: 1, influence_rank: 1, owner_employee_id: 201, order: 2, state: 'active' },
  { id: 3, strategic_plan_id: 2, code: 'SEG-SHOPPER', name: 'Retail shoppers', description: 'Walk-in and digital customers buying across regional retail outlets.', segment_type: 'customer', is_customer: true, size_estimate: 1200000, influence_rank: 1, owner_employee_id: 44, order: 1, state: 'active' },
  { id: 4, strategic_plan_id: 4, code: 'SEG-HH', name: 'Rural households, Afar', description: 'Target beneficiary households served by community water schemes.', segment_type: 'beneficiary', is_customer: true, size_estimate: 48000, influence_rank: 2, owner_employee_id: 302, order: 1, state: 'active' },
  { id: 5, strategic_plan_id: 4, code: 'SEG-DONOR', name: 'WASH donor consortium', description: 'Co-funding institutional donors reviewing semi-annual LogFrame outcomes.', segment_type: 'donor', is_customer: false, size_estimate: 6, influence_rank: 1, owner_employee_id: 301, order: 2, state: 'active' }
]);

export const stakeholderValuePropositionsStore = ref<StakeholderValuePropositionRow[]>([
  { id: 1, stakeholder_segment_id: 1, proposition_type: 'expectation', attribute: 'timeliness', product_service: 'Licence issuance', statement: 'A licence in one visit, with no broker', perspective_id: 11, priority: 1, is_published: true, published_at: '2026-07-08', published_until: null, service_standard: 'One working day', order: 1, state: 'active' },
  { id: 2, stakeholder_segment_id: 1, proposition_type: 'dissatisfier', attribute: 'quality', product_service: 'Licence renewal', statement: 'Being asked for the same document twice', perspective_id: 11, priority: 2, is_published: false, published_at: null, published_until: null, service_standard: '', order: 2, state: 'active' },
  { id: 3, stakeholder_segment_id: 1, proposition_type: 'promise', attribute: 'relationship', product_service: 'Service charter', statement: 'Published standard, named case officer', perspective_id: 11, priority: 3, is_published: true, published_at: '2026-07-08', published_until: '2031-07-07', service_standard: 'Case officer assigned on intake', order: 3, state: 'active' },
  { id: 4, stakeholder_segment_id: 2, proposition_type: 'requirement', attribute: 'timeliness', product_service: 'Regulatory reporting', statement: 'Quarterly compliance report in 15 days', perspective_id: 13, priority: 1, is_published: false, published_at: null, published_until: null, service_standard: 'Within 15 days of quarter close', order: 1, state: 'active' },
  { id: 5, stakeholder_segment_id: 4, proposition_type: 'expectation', attribute: 'function', product_service: 'Water access', statement: 'A working water point within 30 minutes', perspective_id: 9, priority: 1, is_published: true, published_at: '2026-01-15', published_until: null, service_standard: '30-minute round trip', order: 1, state: 'active' }
]);

// Rating scale point IDs come from `ratingScalePointsStore` (HML scale: 6 = High, 7 = Medium, 8 = Low)
export const stakeholderSegmentRatingsStore = ref<StakeholderSegmentRatingRow[]>([
  { id: 1, stakeholder_segment_id: 1, attribute: 'revenue_impact', rating_scale_point_id: 6, note: "Licence fees are the bureau's own revenue", state: 'active' },
  { id: 2, stakeholder_segment_id: 1, attribute: 'influence', rating_scale_point_id: 7, note: 'Organised, but no power over us by law', state: 'active' },
  { id: 3, stakeholder_segment_id: 1, attribute: 'urgency', rating_scale_point_id: 6, note: 'A late licence stops a business trading', state: 'active' },
  { id: 4, stakeholder_segment_id: 2, attribute: 'mandate_importance', rating_scale_point_id: 6, note: 'Our mandate is delegated from it', state: 'active' },
  { id: 5, stakeholder_segment_id: 2, attribute: 'contact_frequency', rating_scale_point_id: 7, note: 'Quarterly reporting cycle', state: 'active' }
]);

export const planAssessmentsStore = ref<StrategicPlanAssessmentRow[]>([
  { id: 1, strategic_plan_id: 1, method: 'swot', item_type: 'weakness', pestle_factor: null, category: 'management_practice', sub_category: 'Paper hand-offs', time_frame_from: null, time_frame_to: null, contingency_plan: '', strategic_theme_id: 1, performance_directive_id: null, perspective_id: 13, stakeholder_segment_id: null, organization_unit_id: 51, title: 'File passes four desks by hand', body: 'Manual routing adds queue delays and document loss risk.', evidence: 'Service turnaround audit Q2', impact: 'high', likelihood: null, priority: 1, source_assessment_id: null, order: 1, state: 'active' },
  { id: 2, strategic_plan_id: 1, method: 'swot', item_type: 'strength', pestle_factor: null, category: 'human_resource', sub_category: 'Field certification', time_frame_from: null, time_frame_to: null, contingency_plan: '', strategic_theme_id: 2, performance_directive_id: null, perspective_id: 14, stakeholder_segment_id: null, organization_unit_id: 52, title: 'Inspectors trained, certified', body: 'Core field team holds valid compliance inspection credentials.', evidence: 'HR training ledger', impact: 'medium', likelihood: null, priority: 1, source_assessment_id: null, order: 2, state: 'active' },
  { id: 3, strategic_plan_id: 1, method: 'pestle', item_type: 'threat', pestle_factor: 'legal', category: null, sub_category: '', time_frame_from: null, time_frame_to: null, contingency_plan: 'Prepare shared data APIs and transition protocol ahead of statutory handover.', strategic_theme_id: 2, performance_directive_id: null, perspective_id: null, stakeholder_segment_id: 2, organization_unit_id: null, title: 'Licensing may move to regions', body: 'Draft proclamation considers decentralizing trade licensing authority.', evidence: 'Parliamentary draft brief', impact: 'high', likelihood: 'medium', priority: 1, source_assessment_id: null, order: 3, state: 'active' },
  { id: 4, strategic_plan_id: 1, method: 'swot', item_type: 'pain', pestle_factor: null, category: null, sub_category: '', time_frame_from: null, time_frame_to: null, contingency_plan: '', strategic_theme_id: 1, performance_directive_id: null, perspective_id: 11, stakeholder_segment_id: 1, organization_unit_id: null, title: 'Traders queue twice per licence', body: 'Applicants visit separate counters for verification and payment.', evidence: 'Citizen feedback survey', impact: 'high', likelihood: null, priority: 1, source_assessment_id: null, order: 4, state: 'active' },
  { id: 5, strategic_plan_id: 1, method: 'swot', item_type: 'enabler', pestle_factor: null, category: null, sub_category: '', time_frame_from: null, time_frame_to: null, contingency_plan: '', strategic_theme_id: 1, performance_directive_id: null, perspective_id: 14, stakeholder_segment_id: null, organization_unit_id: null, title: 'Fibre reaches every branch', body: 'Existing broadband connectivity supports centralized e-licensing rollout.', evidence: 'IT infrastructure inventory', impact: 'medium', likelihood: null, priority: 1, source_assessment_id: null, order: 5, state: 'active' },
  { id: 6, strategic_plan_id: 1, method: 'policy_review', item_type: 'policy_alignment', pestle_factor: null, category: null, sub_category: '', time_frame_from: null, time_frame_to: null, contingency_plan: '', strategic_theme_id: 1, performance_directive_id: 1, perspective_id: 11, stakeholder_segment_id: null, organization_unit_id: null, title: 'GTP II obliges one-stop service', body: 'National service-delivery reform requires integrated front-desk processing.', evidence: 'Directive 404 circular', impact: null, likelihood: null, priority: 1, source_assessment_id: null, order: 6, state: 'active' },
  { id: 8, strategic_plan_id: 1, method: 'swot', item_type: 'strategic_issue', pestle_factor: null, category: null, sub_category: '', time_frame_from: null, time_frame_to: null, contingency_plan: '', strategic_theme_id: 1, performance_directive_id: null, perspective_id: 13, stakeholder_segment_id: null, organization_unit_id: null, title: 'Licence online before regions?', body: 'Should the bureau launch online licensing ahead of regional decentralization?', evidence: 'Strategy workshop synthesis', impact: null, likelihood: null, priority: 1, source_assessment_id: null, order: 7, state: 'active' }
]);

export const assessmentItemLinksStore = ref<StrategicPlanAssessmentItemLinkRow[]>([
  { id: 1, strategic_plan_assessment_id: 4, source_assessment_id: 1, note: 'Paper hand-offs directly drive duplicate queues.', state: 'active' },
  { id: 2, strategic_plan_assessment_id: 4, source_assessment_id: 3, note: 'Legal shift amplifies risk of fragmented manual counters.', state: 'active' },
  { id: 3, strategic_plan_assessment_id: 5, source_assessment_id: 2, note: 'Certified inspectors adopt digital tools faster.', state: 'active' },
  { id: 4, strategic_plan_assessment_id: 8, source_assessment_id: 3, note: 'Proclamation timeline frames urgency of online rollout.', state: 'active' },
  { id: 5, strategic_plan_assessment_id: 8, source_assessment_id: 1, note: 'Manual bottlenecks motivate immediate digitization.', state: 'active' }
]);

export const planStatementsStore = ref<StrategicPlanStatementRow[]>([
  { id: 1, strategic_plan_id: 1, statement_type: 'mission', title: '', body: 'Fair, modern and transparent trade services', company_value: '', horizon_date: null, order: 1, state: 'active' },
  { id: 2, strategic_plan_id: 1, statement_type: 'vision', title: '', body: 'A licence completed in one visit by 2022 EC', company_value: '', horizon_date: '2030-07-07', order: 2, state: 'active' },
  { id: 3, strategic_plan_id: 1, statement_type: 'core_value', title: 'Accountability', body: 'We answer for every decision we take', company_value: 'ACCOUNTABILITY', horizon_date: null, order: 3, state: 'active' },
  { id: 4, strategic_plan_id: 2, statement_type: 'destination', title: 'Customers in 2029', body: '1.2 m customers; 60 % of sales digital', company_value: '', horizon_date: '2029-07-07', order: 1, state: 'active' },
  { id: 5, strategic_plan_id: 4, statement_type: 'destination', title: 'Communities', body: '180 kebeles with safely-managed water', company_value: '', horizon_date: '2029-12-31', order: 1, state: 'active' }
]);

// ─── ##2.2 Seeded Stores (Exact SQL examples + connected demo rows) ──────────
export const strategicObjectivesStore = ref<StrategicObjectiveRecord[]>([
  { id: 1, strategic_plan_id: 1, strategic_plan_perspective_id: 1, parent_id: null, objective_level_id: 7, scope: 'corporate', introduced_at_scorecard_level_id: 14, code: 'C1', name: 'Increase customer satisfaction', statement: 'Improve turnaround, clarity, and fairness across all licensing counters.', expected_result: 'Higher citizen satisfaction score across district outlets.', objective_kind: 'outcome', result_level: 'outcome', category: 'service_delivery', weight_percent: 25, absolute_weight_percent: 25, cascade_type: 'shared', rollup_method: 'weighted_average', owner_employee_id: 202, assumptions_risks: 'District network uptime stays above 98%.', order: 1, state: 'active' },
  { id: 2, strategic_plan_id: 1, strategic_plan_perspective_id: 3, parent_id: null, objective_level_id: 7, scope: 'corporate', introduced_at_scorecard_level_id: 14, code: 'IP1', name: 'Shorten licence processing time', statement: 'Eliminate duplicate paper hand-offs and digitize end-to-end renewals.', expected_result: 'Single-visit licence issuance within one working day.', objective_kind: 'activity', result_level: 'output', category: 'operations_management', weight_percent: 40, absolute_weight_percent: 40, cascade_type: 'shared', rollup_method: 'weighted_average', owner_employee_id: 202, assumptions_risks: 'Regional proclamation timing remains coordinated.', order: 2, state: 'active' },
  { id: 3, strategic_plan_id: 1, strategic_plan_perspective_id: 4, parent_id: null, objective_level_id: 7, scope: 'corporate', introduced_at_scorecard_level_id: 14, code: 'LG1', name: 'Build a rent-seeking-free workforce', statement: 'Strengthen ethics, accountability, and digital competence across experts.', expected_result: 'Certified, accountable front-desk and field teams.', objective_kind: 'activity', result_level: 'input', category: 'human_capital', weight_percent: 25, absolute_weight_percent: 25, cascade_type: 'common', rollup_method: 'average', owner_employee_id: 201, assumptions_risks: 'Annual training budget disbursed on schedule.', order: 3, state: 'active' },
  { id: 6, strategic_plan_id: 1, strategic_plan_perspective_id: 2, parent_id: null, objective_level_id: 7, scope: 'corporate', introduced_at_scorecard_level_id: 14, code: 'F1', name: 'Improve budget execution discipline', statement: 'Align discretionary spending tightly with service-delivery milestones.', expected_result: 'Balanced, audit-clean fiscal execution.', objective_kind: 'outcome', result_level: 'outcome', category: 'good_governance', weight_percent: 10, absolute_weight_percent: 10, cascade_type: 'common', rollup_method: 'average', owner_employee_id: 201, assumptions_risks: 'Treasury releases follow quarterly schedule.', order: 4, state: 'active' },
  { id: 7, strategic_plan_id: 1, strategic_plan_perspective_id: 3, parent_id: null, objective_level_id: 7, scope: 'theme', introduced_at_scorecard_level_id: 15, code: 'T1-IP2', name: 'Digitize document intake queue', statement: 'Theme-level objective streamlining verification documents ahead of consolidation.', expected_result: 'Zero repeat document requests at counters.', objective_kind: 'activity', result_level: 'output', category: 'innovation', weight_percent: 15, absolute_weight_percent: 15, cascade_type: 'hybrid', rollup_method: 'average', owner_employee_id: 202, assumptions_risks: 'National ID API remains reachable.', order: 5, state: 'active' },
  { id: 4, strategic_plan_id: 2, strategic_plan_perspective_id: 5, parent_id: null, objective_level_id: 2, scope: 'corporate', introduced_at_scorecard_level_id: 6, code: 'F1', name: 'Increase Revenue', statement: 'Expand core retail and commercial revenue across priority regions.', expected_result: 'Double-digit annual revenue growth.', objective_kind: 'outcome', result_level: 'outcome', category: 'revenue_growth', weight_percent: 20, absolute_weight_percent: 20, cascade_type: 'shared', rollup_method: 'sum', owner_employee_id: 44, assumptions_risks: 'Consumer demand stays resilient.', order: 1, state: 'active' },
  { id: 9, strategic_plan_id: 2, strategic_plan_perspective_id: 7, parent_id: null, objective_level_id: 2, scope: 'corporate', introduced_at_scorecard_level_id: 6, code: 'IP2', name: 'Reduce stock-outs across outlets', statement: 'Improve demand forecasting and replenishment cycle discipline.', expected_result: 'Higher shelf availability across core SKUs.', objective_kind: 'activity', result_level: 'output', category: 'operations_management', weight_percent: 30, absolute_weight_percent: 30, cascade_type: 'shared', rollup_method: 'average', owner_employee_id: 22, assumptions_risks: 'Supplier lead times stay predictable.', order: 2, state: 'active' },
  { id: 11, strategic_plan_id: 2, strategic_plan_perspective_id: 8, parent_id: null, objective_level_id: 2, scope: 'corporate', introduced_at_scorecard_level_id: 6, code: 'LG1', name: 'Upskill store demand planners', statement: 'Equip outlet managers with modern inventory forecasting habits.', expected_result: 'Certified store managers across all branches.', objective_kind: 'activity', result_level: 'input', category: 'human_capital', weight_percent: 20, absolute_weight_percent: 20, cascade_type: 'common', rollup_method: 'average', owner_employee_id: 22, assumptions_risks: 'Retention remains above 90%.', order: 3, state: 'active' },
  { id: 5, strategic_plan_id: 4, strategic_plan_perspective_id: 9, parent_id: null, objective_level_id: null, scope: 'corporate', introduced_at_scorecard_level_id: 11, code: 'OC1', name: 'Households use safely-managed water', statement: 'Ensure rural households reliably access clean water points.', expected_result: '180 kebeles using safely-managed water.', objective_kind: 'outcome', result_level: 'outcome', category: 'service_delivery', weight_percent: null, absolute_weight_percent: null, cascade_type: 'shared', rollup_method: 'average', owner_employee_id: 302, assumptions_risks: 'Community committees collect upkeep fees.', order: 1, state: 'active' },
  { id: 14, strategic_plan_id: 4, strategic_plan_perspective_id: 9, parent_id: 5, objective_level_id: null, scope: 'corporate', introduced_at_scorecard_level_id: 11, code: 'OP1', name: 'Construct functional water points', statement: 'Rehabilitate and commission boreholes and piped taps.', expected_result: 'Target water points operational within 30-min walk.', objective_kind: 'activity', result_level: 'output', category: 'service_delivery', weight_percent: null, absolute_weight_percent: null, cascade_type: 'shared', rollup_method: 'sum', owner_employee_id: 302, assumptions_risks: 'Hydrogeological surveys confirm yield.', order: 2, state: 'active' }
]);

export const objectiveLinksStore = ref<StrategicObjectiveLinkRecord[]>([
  { id: 1, strategic_plan_id: 1, cause_objective_id: 3, effect_objective_id: 2, strength: 'strong', lag_months: 6, hypothesis: 'Staff free of rent-seeking process files without delay', validation: 'supported', validation_note: 'Pilot desks cut rework by 32% after ethics coaching.', state: 'active' },
  { id: 2, strategic_plan_id: 1, cause_objective_id: 2, effect_objective_id: 1, strength: 'strong', lag_months: 3, hypothesis: 'Faster licences raise customer satisfaction', validation: 'untested', validation_note: '', state: 'active' },
  { id: 3, strategic_plan_id: 2, cause_objective_id: 9, effect_objective_id: 4, strength: 'moderate', lag_months: 6, hypothesis: 'Fewer stock-outs lift same-store sales', validation: 'untested', validation_note: '', state: 'active' },
  { id: 4, strategic_plan_id: 2, cause_objective_id: 11, effect_objective_id: 9, strength: 'moderate', lag_months: 9, hypothesis: 'Trained store managers forecast demand better', validation: 'untested', validation_note: '', state: 'active' },
  { id: 5, strategic_plan_id: 4, cause_objective_id: 14, effect_objective_id: 5, strength: 'strong', lag_months: 12, hypothesis: 'Working water points lead to household use', validation: 'supported', validation_note: 'Baseline cohort shows 74% sustained household usage.', state: 'active' }
]);

export const objectiveThemesStore = ref<StrategicObjectiveThemeRecord[]>([
  { id: 1, strategic_objective_id: 1, strategic_theme_id: 1, is_primary: true, delivers_result: true, state: 'active' },
  { id: 2, strategic_objective_id: 2, strategic_theme_id: 1, is_primary: true, delivers_result: false, state: 'active' },
  { id: 3, strategic_objective_id: 2, strategic_theme_id: 2, is_primary: false, delivers_result: false, state: 'active' },
  { id: 4, strategic_objective_id: 3, strategic_theme_id: 2, is_primary: true, delivers_result: false, state: 'active' },
  { id: 5, strategic_objective_id: 6, strategic_theme_id: 2, is_primary: true, delivers_result: true, state: 'active' },
  { id: 6, strategic_objective_id: 7, strategic_theme_id: 1, is_primary: true, delivers_result: false, state: 'active' },
  { id: 7, strategic_objective_id: 4, strategic_theme_id: 3, is_primary: true, delivers_result: true, state: 'active' },
  { id: 8, strategic_objective_id: 9, strategic_theme_id: 4, is_primary: true, delivers_result: false, state: 'active' },
  { id: 9, strategic_objective_id: 11, strategic_theme_id: 7, is_primary: true, delivers_result: false, state: 'active' },
  { id: 10, strategic_objective_id: 5, strategic_theme_id: 5, is_primary: true, delivers_result: true, state: 'active' },
  { id: 11, strategic_objective_id: 14, strategic_theme_id: 5, is_primary: true, delivers_result: false, state: 'active' }
]);

export const objectiveConsolidationsStore = ref<StrategicObjectiveConsolidationRecord[]>([
  { id: 1, strategic_plan_id: 1, theme_objective_id: 7, corporate_objective_id: 2, note: 'Intake digitization merged into corporate licence turnaround objective.', state: 'active' }
]);

export const objectiveAssessmentsStore = ref<StrategicObjectiveAssessmentRecord[]>([
  { id: 1, strategic_objective_id: 2, strategic_plan_assessment_id: 1, contribution: 'high', note: 'Direct response to manual multi-desk routing.', state: 'active' },
  { id: 2, strategic_objective_id: 2, strategic_plan_assessment_id: 4, contribution: 'high', note: 'Removes duplicate trader queue.', state: 'active' },
  { id: 3, strategic_objective_id: 1, strategic_plan_assessment_id: 4, contribution: 'medium', note: 'Improves perceived fairness and waiting experience.', state: 'active' },
  { id: 4, strategic_objective_id: 3, strategic_plan_assessment_id: 8, contribution: 'medium', note: 'Builds change readiness ahead of online launch.', state: 'active' },
  { id: 5, strategic_objective_id: 2, strategic_plan_assessment_id: 6, contribution: 'high', note: 'Answers GTP II one-stop service obligation.', state: 'active' }
]);

export const objectiveAssignmentsStore = ref<StrategicObjectiveAssignmentRecord[]>([
  { id: 1, entity_id: 20, strategic_objective_id: 1, organization_unit_id: 51, scorecard_level_id: null, job_position_id: null, staff_category: null, role: 'lead', allocation_percent: 60, significance: 'predominant', effective_from: '2026-07-08', effective_to: null, assignment_state: 'approved', approved_at: '2026-07-07', note: 'Primary citizen-facing service process.', state: 'active' },
  { id: 2, entity_id: 20, strategic_objective_id: 1, organization_unit_id: 52, scorecard_level_id: null, job_position_id: null, staff_category: null, role: 'contributor', allocation_percent: 40, significance: 'significant', effective_from: '2026-07-08', effective_to: null, assignment_state: 'approved', approved_at: '2026-07-07', note: 'Field inspection responsiveness affects perception.', state: 'active' },
  { id: 3, entity_id: 20, strategic_objective_id: 2, organization_unit_id: 51, scorecard_level_id: null, job_position_id: null, staff_category: null, role: 'lead', allocation_percent: 70, significance: 'predominant', effective_from: '2026-07-08', effective_to: null, assignment_state: 'approved', approved_at: '2026-07-07', note: 'Owns licence issuance and renewals.', state: 'active' },
  { id: 4, entity_id: 20, strategic_objective_id: 2, organization_unit_id: 53, scorecard_level_id: null, job_position_id: null, staff_category: null, role: 'contributor', allocation_percent: 20, significance: 'minor', effective_from: '2026-07-08', effective_to: null, assignment_state: 'proposed', approved_at: null, note: 'Coordinates digital workflow automation.', state: 'active' },
  { id: 5, entity_id: 20, strategic_objective_id: 3, organization_unit_id: 52, scorecard_level_id: null, job_position_id: null, staff_category: null, role: 'contributor', allocation_percent: null, significance: 'significant', effective_from: '2026-07-08', effective_to: null, assignment_state: 'proposed', approved_at: null, note: 'Common ethics objective shared across units.', state: 'active' },
  { id: 6, entity_id: 20, strategic_objective_id: 6, organization_unit_id: 53, scorecard_level_id: null, job_position_id: null, staff_category: null, role: 'lead', allocation_percent: null, significance: 'predominant', effective_from: '2026-07-08', effective_to: null, assignment_state: 'approved', approved_at: '2026-07-07', note: 'Common budget discipline standard.', state: 'active' },
  { id: 7, entity_id: 3, strategic_objective_id: 4, organization_unit_id: null, scorecard_level_id: null, job_position_id: 72, staff_category: null, role: 'lead', allocation_percent: 100, significance: 'predominant', effective_from: '2026-07-08', effective_to: null, assignment_state: 'approved', approved_at: '2026-07-06', note: 'COO accountable for group revenue delivery.', state: 'active' },
  { id: 8, entity_id: 3, strategic_objective_id: 9, organization_unit_id: null, scorecard_level_id: null, job_position_id: 71, staff_category: null, role: 'contributor', allocation_percent: 40, significance: 'significant', effective_from: '2026-07-08', effective_to: '2027-07-07', assignment_state: 'approved', approved_at: '2026-07-06', note: 'CTO delivers replenishment forecasting system.', state: 'active' },
  { id: 9, entity_id: 3, strategic_objective_id: 11, organization_unit_id: null, scorecard_level_id: 6, job_position_id: null, staff_category: null, role: 'lead', allocation_percent: null, significance: 'significant', effective_from: '2026-07-08', effective_to: null, assignment_state: 'proposed', approved_at: null, note: 'Applies to every board-tier scorecard.', state: 'active' }
]);

// ─── Helpers ─────────────────────────────────────────────────────────────────
export function getPlanStateColor(state: StrategicPlanState): BadgeColor {
  if (state === 'active') return 'success';
  if (state === 'approved') return 'indigo';
  if (state === 'submitted') return 'purple';
  if (state === 'consultation') return 'warning';
  if (state === 'revised') return 'primary';
  if (state === 'closed') return 'gray';
  return 'blue';
}

export function getAssessmentTypeColor(itemType: AssessmentItemType): BadgeColor {
  if (itemType === 'strength' || itemType === 'enabler') return 'success';
  if (itemType === 'weakness' || itemType === 'pain') return 'error';
  if (itemType === 'opportunity') return 'blue';
  if (itemType === 'threat') return 'warning';
  if (itemType === 'strategic_issue') return 'purple';
  return 'indigo';
}

export function getStatementTypeColor(type: PlanStatementType): BadgeColor {
  if (type === 'mission' || type === 'vision') return 'primary';
  if (type === 'core_value') return 'indigo';
  if (type === 'destination' || type === 'bhag') return 'success';
  if (type === 'strategic_result' || type === 'strategy') return 'blue';
  return 'warning';
}

export function getStrategicPlanName(id: number | null | undefined): string {
  if (!id) return '—';
  return strategicPlansStore.value.find((p) => p.id === id)?.name || `Plan #${id}`;
}

export function getStrategicThemeName(id: number | null | undefined): string {
  if (!id) return '—';
  return strategicThemesStore.value.find((t) => t.id === id)?.name || `Theme #${id}`;
}

export function getStakeholderSegmentName(id: number | null | undefined): string {
  if (!id) return '—';
  return stakeholderSegmentsStore.value.find((s) => s.id === id)?.name || `Segment #${id}`;
}

export function getAssessmentTitle(id: number | null | undefined): string {
  if (!id) return '—';
  return planAssessmentsStore.value.find((a) => a.id === id)?.title || `Finding #${id}`;
}

export function getLinkValidationColor(val: LinkValidation | null): BadgeColor {
  if (val === 'supported') return 'success';
  if (val === 'inconclusive') return 'warning';
  if (val === 'refuted') return 'error';
  return 'blue';
}

export function getLinkStrengthColor(strength: ObjectiveLinkStrength | null): BadgeColor {
  if (strength === 'strong') return 'primary';
  if (strength === 'moderate') return 'indigo';
  return 'blue';
}

export function getObjectiveById(id: number | null | undefined): StrategicObjectiveRecord | undefined {
  if (!id) return undefined;
  return strategicObjectivesStore.value.find((o) => o.id === id);
}

export function getObjectiveLabel(id: number | null | undefined): string {
  const obj = getObjectiveById(id);
  return obj ? obj.name : id ? `Objective #${id}` : '—';
}

export function getAssignmentStateColor(state: CascadeAssignmentState): BadgeColor {
  if (state === 'approved') return 'success';
  if (state === 'rejected') return 'error';
  return 'warning';
}

export function getAssignmentTargetType(row: StrategicObjectiveAssignmentRecord): AssignmentTargetType {
  if (row.organization_unit_id !== null) return 'unit';
  if (row.scorecard_level_id !== null) return 'scorecard_level';
  if (row.job_position_id !== null) return 'position';
  return 'staff_category';
}

export function getObjectiveShareTotal(objectiveId: number): number {
  return objectiveAssignmentsStore.value
    .filter((a) => a.strategic_objective_id === objectiveId && a.state === 'active' && a.assignment_state !== 'rejected')
    .reduce((sum, a) => sum + Number(a.allocation_percent || 0), 0);
}

export function cloneStrategicPlanRevision(source: StrategicPlanRecord): number {
  const nextId = (list: Array<{ id: number }>) =>
    list.length ? Math.max(...list.map((item) => item.id)) + 1 : 1;

  const newId = nextId(strategicPlansStore.value);
  const today = new Date().toISOString().slice(0, 10);
  const yearTag = source.period_start.slice(0, 4);

  strategicPlansStore.value.unshift({
    ...source,
    id: newId,
    code: `SP-REV-${yearTag}-${newId}`,
    name: `${source.name} (Rev)`,
    plan_state: 'draft',
    revised_from_id: source.id,
    revision_reason: `Revision drafted from ${source.code}.`,
    revision_initiated_by_employee_id: 201,
    revision_effective_from: today,
    locked_at: null,
    locked_by_employee_id: null,
    approved_at: null,
    state: 'active'
  });

  const pBase = nextId(planPerspectivesStore.value);
  planPerspectivesStore.value
    .filter((p) => p.strategic_plan_id === source.id)
    .forEach((p, idx) => {
      planPerspectivesStore.value.push({ ...p, id: pBase + idx, strategic_plan_id: newId });
    });

  const tBase = nextId(strategicThemesStore.value);
  const themeMap = new Map<number, number>();
  strategicThemesStore.value
    .filter((t) => t.strategic_plan_id === source.id)
    .forEach((t, idx) => {
      const nextT = tBase + idx;
      themeMap.set(t.id, nextT);
      strategicThemesStore.value.push({ ...t, id: nextT, strategic_plan_id: newId });
    });

  const segBase = nextId(stakeholderSegmentsStore.value);
  const segMap = new Map<number, number>();
  stakeholderSegmentsStore.value
    .filter((s) => s.strategic_plan_id === source.id)
    .forEach((s, idx) => {
      const nextS = segBase + idx;
      segMap.set(s.id, nextS);
      stakeholderSegmentsStore.value.push({ ...s, id: nextS, strategic_plan_id: newId });
    });

  const vpBase = nextId(stakeholderValuePropositionsStore.value);
  stakeholderValuePropositionsStore.value
    .filter((vp) => segMap.has(vp.stakeholder_segment_id))
    .forEach((vp, idx) => {
      stakeholderValuePropositionsStore.value.push({
        ...vp,
        id: vpBase + idx,
        stakeholder_segment_id: segMap.get(vp.stakeholder_segment_id)!
      });
    });

  const rBase = nextId(stakeholderSegmentRatingsStore.value);
  stakeholderSegmentRatingsStore.value
    .filter((rt) => segMap.has(rt.stakeholder_segment_id))
    .forEach((rt, idx) => {
      stakeholderSegmentRatingsStore.value.push({
        ...rt,
        id: rBase + idx,
        stakeholder_segment_id: segMap.get(rt.stakeholder_segment_id)!
      });
    });

  const aBase = nextId(planAssessmentsStore.value);
  const assessMap = new Map<number, number>();
  planAssessmentsStore.value
    .filter((a) => a.strategic_plan_id === source.id)
    .forEach((a, idx) => {
      const nextA = aBase + idx;
      assessMap.set(a.id, nextA);
      planAssessmentsStore.value.push({
        ...a,
        id: nextA,
        strategic_plan_id: newId,
        strategic_theme_id: a.strategic_theme_id ? themeMap.get(a.strategic_theme_id) ?? null : null,
        stakeholder_segment_id: a.stakeholder_segment_id ? segMap.get(a.stakeholder_segment_id) ?? null : null,
        source_assessment_id: a.id
      });
    });

  const lBase = nextId(assessmentItemLinksStore.value);
  assessmentItemLinksStore.value
    .filter((l) => assessMap.has(l.strategic_plan_assessment_id) && assessMap.has(l.source_assessment_id))
    .forEach((l, idx) => {
      assessmentItemLinksStore.value.push({
        ...l,
        id: lBase + idx,
        strategic_plan_assessment_id: assessMap.get(l.strategic_plan_assessment_id)!,
        source_assessment_id: assessMap.get(l.source_assessment_id)!
      });
    });

  const stBase = nextId(planStatementsStore.value);
  planStatementsStore.value
    .filter((s) => s.strategic_plan_id === source.id)
    .forEach((s, idx) => {
      planStatementsStore.value.push({ ...s, id: stBase + idx, strategic_plan_id: newId });
    });

  return newId;
}
