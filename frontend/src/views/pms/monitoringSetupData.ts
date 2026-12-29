import { ref } from 'vue';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import {
  pmsEntitiesCatalog,
  pmsFrameworksCatalog,
  getEntityById,
  getFrameworkById
} from './performancePeriodData';
import {
  pmsFormTemplatesCatalog,
  pmsScorecardLevelsCatalog,
  pmsOrgUnitsCatalog,
  pmsJobPositionsCatalog,
  pmsEvaluationSchemesCatalog,
  scorecardsStore,
  type ScorecardSubjectType
} from './scorecardData';
import { statusBandsCatalog } from './measureActualData';
import { progressReportsStore } from './progressReportData';
import { performanceAgreementsStore } from './performanceAgreementData';
import { scorecardEvaluationsStore } from './scorecardEvaluationData';
import { appraisalsStore } from './appraisalData';
import type { SheetColumn } from './FormSheet.vue';
import { todayIso } from '../../utils/dateFormat';
import {
  pmsReviewCadenceRulesCatalog,
  reviewLevelOptions,
  reviewCadenceOptions,
  getReviewLevelLabel,
  getReviewCadenceLabel,
  type ReviewLevelType,
  type ReviewCadenceType
} from './performanceReviewData';

// ═════════════════════════════════════════════════════════════════════════════
// HR SECTION 14.1 & 14.5 — MONITORING SETUP (5 SQL TABLES)
// Authoritative SQL: PMS/Designer 2 - hr_pms-v9.sql
//   - StatusBand [LINE] (lines 410–431)
//   - ReviewCadenceRule [LINE] (lines 377–409)
//   - PerformanceFormTemplate [REF] (lines 432–465)
//   - PerformanceFormColumn [LINE] (lines 466–495)
//   - EvaluationSchemeScope [DIST] (lines 583–609)
// ═════════════════════════════════════════════════════════════════════════════

export interface StatusBandRecord {
  id: number;
  performance_framework_id: number;
  code: string;
  name: string;
  min_achievement_percent: number;
  colour: string;
  badge_color: BadgeColor;
  triggers_alert: boolean;
  order: number;
  state: 'active' | 'inactive';
}

export interface ReviewCadenceRuleRecord {
  id: number;
  code: string;
  name: string;
  performance_framework_id: number;
  scorecard_level_id: number | null;
  review_level: ReviewLevelType;
  reports_to_scorecard_level_id: number | null;
  cadence: ReviewCadenceType;
  interval_days: number | null;
  rates_performance: boolean;
  requires_progress_report: boolean;
  due_days_after_window: number | null;
  reminder_days_before: number | null;
  is_mandatory: boolean;
  order: number;
  state: 'active' | 'inactive';
}

export type FormPurposeType =
  | 'plan'
  | 'action_plan'
  | 'report'
  | 'review'
  | 'evaluation'
  | 'behaviour'
  | 'leadership'
  | 'agreement'
  | 'development'
  | 'assessment'
  | 'summary'
  | 'letter';

export type GovernanceStatusType = 'acceptForAll' | 'acceptForThis' | 'pending' | 'reject';

export interface PerformanceFormTemplateRecord {
  id: number;
  performance_framework_id: number | null;
  code: string;
  name: string;
  directive_form_number: string | null;
  /** Null for the organisation's own form. */
  performance_directive_id: number | null;
  purpose: FormPurposeType;
  scorecard_level_id: number | null;
  subject: ScorecardSubjectType | null;
  version: number;
  effective_from: string;
  effective_to: string | null;
  orientation: 'portrait' | 'landscape' | null;
  header_note: string | null;
  footer_note: string | null;
  entity_id: number | null;
  is_system: boolean;
  governance_status: GovernanceStatusType;
  state: 'active' | 'inactive';
}

export interface PerformanceFormColumnRecord {
  id: number;
  performance_form_template_id: number;
  parent_code: string | null;
  code: string;
  label: string;
  data_element: string | null;
  value_expression: string | null;
  is_custom: boolean;
  is_required: boolean;
  is_visible: boolean;
  visible_scorecard_level_id: number | null;
  is_editable: boolean;
  width_percent: number | null;
  order: number;
  state: 'active' | 'inactive';
}

export type PositionCategoryType =
  | 'executive'
  | 'management'
  | 'non_management';

export interface EvaluationSchemeScopeRecord {
  id: number;
  entity_id: number;
  evaluation_scheme_id: number;
  organization_unit_id: number | null;
  job_position_id: number | null;
  position_category: PositionCategoryType | null;
  priority: number;
  effective_from: string;
  effective_to: string | null;
  state: 'active' | 'inactive';
}

export interface ExtendedEvaluationSchemeRef {
  id: number;
  performance_framework_id: number;
  code: string;
  name: string;
}

export const monitoringEvaluationSchemesCatalog: ExtendedEvaluationSchemeRef[] = [
  ...pmsEvaluationSchemesCatalog,
  { id: 6, performance_framework_id: 2, code: 'BSC_EXECUTIVE', name: 'Corporate Executive' },
  { id: 7, performance_framework_id: 2, code: 'RETAIL_CREW', name: 'Retail Store Crew' },
  { id: 8, performance_framework_id: 2, code: 'BSC_SUPPORT', name: 'Support Services' }
];

// ─── Option Lists & Semantic Helpers ─────────────────────────────────────────

export const bandColourOptions = [
  { value: '#009966', label: 'Green (#009966)', badge_color: 'success' as BadgeColor },
  { value: '#E17100', label: 'Amber (#E17100)', badge_color: 'warning' as BadgeColor },
  { value: '#E7000B', label: 'Red (#E7000B)', badge_color: 'error' as BadgeColor },
  { value: '#0B529C', label: 'Blue (#0B529C)', badge_color: 'primary' as BadgeColor }
];

export function resolveBandBadgeColor(colour: string): BadgeColor {
  return bandColourOptions.find((c) => c.value === colour)?.badge_color ?? 'blue';
}

export function getBandColourLabel(colour: string): string {
  switch (colour) {
    case '#009966':
      return 'Green';
    case '#E17100':
      return 'Amber';
    case '#E7000B':
      return 'Red';
    case '#0B529C':
      return 'Blue';
    default:
      return colour;
  }
}

export const formPurposeOptions: Array<{ value: FormPurposeType; label: string }> = [
  { value: 'plan', label: 'Plan Sheet' },
  { value: 'action_plan', label: 'Action Plan' },
  { value: 'report', label: 'Progress Report' },
  { value: 'review', label: 'Review Sheet' },
  { value: 'evaluation', label: 'Evaluation' },
  { value: 'behaviour', label: 'Behavioural Form' },
  { value: 'leadership', label: 'Leadership Form' },
  { value: 'agreement', label: 'Agreement Form' },
  { value: 'development', label: 'Development Plan' },
  { value: 'assessment', label: 'Assessment' },
  { value: 'summary', label: 'Summary Sheet' },
  { value: 'letter', label: 'Outcome Letter' }
];

export function getFormPurposeLabel(purpose: FormPurposeType): string {
  return formPurposeOptions.find((o) => o.value === purpose)?.label ?? purpose;
}

export function getFormPurposeBadgeColor(purpose: FormPurposeType): BadgeColor {
  switch (purpose) {
    case 'plan':
    case 'agreement':
      return 'primary';
    case 'action_plan':
    case 'development':
      return 'blue';
    case 'report':
    case 'summary':
      return 'indigo';
    case 'review':
    case 'evaluation':
      return 'success';
    case 'behaviour':
    case 'leadership':
      return 'purple';
    case 'assessment':
    case 'letter':
      return 'warning';
  }
}

export const templateGovernanceOptions: Array<{ value: GovernanceStatusType; label: string }> = [
  { value: 'acceptForAll', label: 'Accept for All' },
  { value: 'acceptForThis', label: 'Accept for This' },
  { value: 'pending', label: 'Pending' },
  { value: 'reject', label: 'Reject' }
];

export function getTemplateGovernanceLabel(status: GovernanceStatusType): string {
  return templateGovernanceOptions.find((o) => o.value === status)?.label ?? status;
}

export function getTemplateGovernanceBadgeColor(status: GovernanceStatusType): BadgeColor {
  switch (status) {
    case 'acceptForAll':
      return 'success';
    case 'acceptForThis':
      return 'primary';
    case 'pending':
      return 'warning';
    case 'reject':
      return 'error';
  }
}

export const templateSubjectOptions: Array<{ value: ScorecardSubjectType; label: string }> = [
  { value: 'entity', label: 'Organisation' },
  { value: 'organization_unit', label: 'Unit' },
  { value: 'committee', label: 'Committee' },
  { value: 'team', label: 'Performance Team' },
  { value: 'initiative', label: 'Initiative' },
  { value: 'employee', label: 'Employee' },
  { value: 'strategic_theme', label: 'Strategic Theme' }
];

export const orientationOptions = [
  { value: 'portrait', label: 'Portrait' },
  { value: 'landscape', label: 'Landscape' }
];

export const positionCategoryOptions: Array<{ value: PositionCategoryType; label: string }> = [
  { value: 'executive', label: 'Executive' },
  { value: 'management', label: 'Management' },
  { value: 'non_management', label: 'Staff' }
];

export function getPositionCategoryLabel(cat: PositionCategoryType): string {
  return positionCategoryOptions.find((o) => o.value === cat)?.label ?? cat;
}

export const formDataElementOptions = [
  { value: 'ScorecardPerspective.perspective_id', label: 'Perspective Name' },
  { value: 'ScorecardPerspective.weight_percent', label: 'Perspective Weight' },
  { value: 'ScorecardObjective.name', label: 'Objective Name' },
  { value: 'ScorecardObjective.weight_percent', label: 'Objective Weight' },
  { value: 'ScorecardMeasure.name', label: 'Measure Name' },
  { value: 'ScorecardMeasure.weight_percent', label: 'Measure Weight' },
  { value: 'ScorecardMeasure.target_value', label: 'Measure Target' },
  { value: 'ScorecardMeasureActual.actual_value', label: 'Measure Result' },
  { value: 'ScorecardMeasureActual.achievement_percent', label: 'Achievement Percent' },
  { value: 'ScorecardActivity.name', label: 'Activity Name' },
  { value: 'ScorecardActivityTarget.target_value', label: 'Activity Target' },
  { value: 'ScorecardActivityTarget.actual_value', label: 'Activity Result' },
  { value: 'PerformanceReviewEmployee.period_score', label: 'Period Score' }
];

// ─── Seed Stores ─────────────────────────────────────────────────────────────

export const statusBandsStore = ref<StatusBandRecord[]>([
  {
    id: 1,
    performance_framework_id: 1,
    code: 'GREEN',
    name: 'On Target',
    min_achievement_percent: 85,
    colour: '#009966',
    badge_color: 'success',
    triggers_alert: false,
    order: 1,
    state: 'active'
  },
  {
    id: 2,
    performance_framework_id: 1,
    code: 'YELLOW',
    name: 'Medium Range',
    min_achievement_percent: 65,
    colour: '#E17100',
    badge_color: 'warning',
    triggers_alert: false,
    order: 2,
    state: 'active'
  },
  {
    id: 3,
    performance_framework_id: 1,
    code: 'RED',
    name: 'Below Medium',
    min_achievement_percent: 0,
    colour: '#E7000B',
    badge_color: 'error',
    triggers_alert: true,
    order: 3,
    state: 'active'
  },
  {
    id: 4,
    performance_framework_id: 2,
    code: 'GREEN',
    name: 'On Target',
    min_achievement_percent: 100,
    colour: '#009966',
    badge_color: 'success',
    triggers_alert: false,
    order: 1,
    state: 'active'
  },
  {
    id: 5,
    performance_framework_id: 2,
    code: 'YELLOW',
    name: 'Within 10%',
    min_achievement_percent: 90,
    colour: '#E17100',
    badge_color: 'warning',
    triggers_alert: false,
    order: 2,
    state: 'active'
  },
  {
    id: 6,
    performance_framework_id: 2,
    code: 'RED',
    name: 'Off Target',
    min_achievement_percent: 0,
    colour: '#E7000B',
    badge_color: 'error',
    triggers_alert: true,
    order: 3,
    state: 'active'
  },
  {
    id: 7,
    performance_framework_id: 3,
    code: 'GREEN',
    name: 'On Target',
    min_achievement_percent: 100,
    colour: '#009966',
    badge_color: 'success',
    triggers_alert: false,
    order: 1,
    state: 'active'
  },
  {
    id: 8,
    performance_framework_id: 3,
    code: 'YELLOW',
    name: 'Within 10%',
    min_achievement_percent: 90,
    colour: '#E17100',
    badge_color: 'warning',
    triggers_alert: false,
    order: 2,
    state: 'active'
  },
  {
    id: 9,
    performance_framework_id: 3,
    code: 'RED',
    name: 'Off Target',
    min_achievement_percent: 0,
    colour: '#E7000B',
    badge_color: 'error',
    triggers_alert: true,
    order: 3,
    state: 'active'
  },
  {
    id: 10,
    performance_framework_id: 4,
    code: 'GREEN',
    name: 'Met Target',
    min_achievement_percent: 80,
    colour: '#009966',
    badge_color: 'success',
    triggers_alert: false,
    order: 1,
    state: 'active'
  },
  {
    id: 11,
    performance_framework_id: 4,
    code: 'RED',
    name: 'Needs Action',
    min_achievement_percent: 0,
    colour: '#E7000B',
    badge_color: 'error',
    triggers_alert: true,
    order: 2,
    state: 'active'
  }
]);

export const reviewCadenceRulesStore = ref<ReviewCadenceRuleRecord[]>([
  {
    id: 1,
    code: 'ET404-TEAM-DAY',
    name: 'Daily Team Standup',
    performance_framework_id: 1,
    scorecard_level_id: 4,
    review_level: 'team',
    reports_to_scorecard_level_id: 3,
    cadence: 'daily',
    interval_days: null,
    rates_performance: false,
    requires_progress_report: false,
    due_days_after_window: null,
    reminder_days_before: null,
    is_mandatory: true,
    order: 1,
    state: 'active'
  },
  {
    id: 2,
    code: 'ET404-TEAM-WK',
    name: 'Weekly Team Rating',
    performance_framework_id: 1,
    scorecard_level_id: 4,
    review_level: 'team',
    reports_to_scorecard_level_id: 2,
    cadence: 'weekly',
    interval_days: null,
    rates_performance: true,
    requires_progress_report: true,
    due_days_after_window: 1,
    reminder_days_before: null,
    is_mandatory: true,
    order: 2,
    state: 'active'
  },
  {
    id: 3,
    code: 'ET404-UNIT-WK',
    name: 'Weekly Unit Review',
    performance_framework_id: 1,
    scorecard_level_id: 2,
    review_level: 'organization_unit',
    reports_to_scorecard_level_id: 1,
    cadence: 'weekly',
    interval_days: null,
    rates_performance: false,
    requires_progress_report: true,
    due_days_after_window: 1,
    reminder_days_before: 1,
    is_mandatory: true,
    order: 3,
    state: 'active'
  },
  {
    id: 4,
    code: 'ET404-UNIT-MO',
    name: 'Monthly Unit Sitting',
    performance_framework_id: 1,
    scorecard_level_id: 2,
    review_level: 'organization_unit',
    reports_to_scorecard_level_id: 1,
    cadence: 'monthly',
    interval_days: null,
    rates_performance: false,
    requires_progress_report: true,
    due_days_after_window: 3,
    reminder_days_before: 2,
    is_mandatory: true,
    order: 4,
    state: 'active'
  },
  {
    id: 5,
    code: 'ET404-MGT-QTR',
    name: 'Quarterly Management Committee',
    performance_framework_id: 1,
    scorecard_level_id: null,
    review_level: 'management_committee',
    reports_to_scorecard_level_id: null,
    cadence: 'quarterly',
    interval_days: null,
    rates_performance: false,
    requires_progress_report: true,
    due_days_after_window: 5,
    reminder_days_before: 3,
    is_mandatory: true,
    order: 5,
    state: 'active'
  },
  {
    id: 6,
    code: 'BSC-MGT-MO',
    name: 'Monthly Executive Review',
    performance_framework_id: 2,
    scorecard_level_id: 8,
    review_level: 'management_committee',
    reports_to_scorecard_level_id: 5,
    cadence: 'monthly',
    interval_days: null,
    rates_performance: true,
    requires_progress_report: true,
    due_days_after_window: 5,
    reminder_days_before: 2,
    is_mandatory: true,
    order: 1,
    state: 'active'
  },
  {
    id: 7,
    code: 'ET404-SHG-QTR',
    name: 'Quarterly Stakeholder Forum',
    performance_framework_id: 1,
    scorecard_level_id: 1,
    review_level: 'stakeholder',
    reports_to_scorecard_level_id: null,
    cadence: 'quarterly',
    interval_days: null,
    rates_performance: false,
    requires_progress_report: false,
    due_days_after_window: 7,
    reminder_days_before: 5,
    is_mandatory: false,
    order: 6,
    state: 'active'
  },
  {
    id: 8,
    code: 'SIMPLE-UNIT-MO',
    name: 'Monthly KPI Check-In',
    performance_framework_id: 4,
    scorecard_level_id: null,
    review_level: 'organization_unit',
    reports_to_scorecard_level_id: null,
    cadence: 'monthly',
    interval_days: null,
    rates_performance: false,
    requires_progress_report: true,
    due_days_after_window: 5,
    reminder_days_before: 2,
    is_mandatory: false,
    order: 1,
    state: 'active'
  }
]);

export const performanceFormTemplatesStore = ref<PerformanceFormTemplateRecord[]>([
  {
    id: 1,
    performance_framework_id: 1,
    code: 'ET404_FORM_01',
    name: 'Form 1 Plan',
    directive_form_number: 'Form 1',
    performance_directive_id: 1,
    purpose: 'plan',
    scorecard_level_id: 1,
    subject: 'entity',
    version: 1,
    effective_from: '2026-07-08',
    effective_to: null,
    orientation: 'landscape',
    header_note: '<p>Institutional Balanced Scorecard plan formatted under Ethiopian Directive 404.</p>',
    footer_note: '<p>Prepared by Planning Directorate and signed by Bureau Head.</p>',
    entity_id: null,
    is_system: true,
    governance_status: 'acceptForAll',
    state: 'active'
  },
  {
    id: 2,
    performance_framework_id: 1,
    code: 'ET404_FORM_03',
    name: 'Form 3 Plan',
    directive_form_number: 'Form 3',
    performance_directive_id: 1,
    purpose: 'plan',
    scorecard_level_id: 2,
    subject: 'organization_unit',
    version: 1,
    effective_from: '2026-07-08',
    effective_to: null,
    orientation: 'landscape',
    header_note: '<p>Directorate cascaded operational plan aligned to Bureau strategic goals.</p>',
    footer_note: '<p>Reviewed by Cascading Committee and endorsed by Bureau Head.</p>',
    entity_id: null,
    is_system: true,
    governance_status: 'acceptForAll',
    state: 'active'
  },
  {
    id: 3,
    performance_framework_id: 1,
    code: 'ET404_FORM_10',
    name: 'Form 10 Plan',
    directive_form_number: 'Form 10',
    performance_directive_id: 1,
    purpose: 'plan',
    scorecard_level_id: 4,
    subject: 'employee',
    version: 1,
    effective_from: '2026-07-08',
    effective_to: null,
    orientation: 'landscape',
    header_note: '<p>Individual half-year performance plan and agreement sheet.</p>',
    footer_note: '<p>Signed by employee and immediate process supervisor.</p>',
    entity_id: null,
    is_system: true,
    governance_status: 'acceptForAll',
    state: 'active'
  },
  {
    id: 4,
    performance_framework_id: 2,
    code: 'BSC_STD_PLAN',
    name: 'BSC Plan Sheet',
    directive_form_number: null,
    performance_directive_id: null,
    purpose: 'plan',
    scorecard_level_id: 8,
    subject: 'employee',
    version: 1,
    effective_from: '2026-07-08',
    effective_to: null,
    orientation: 'portrait',
    header_note: '<p>Corporate balanced scorecard goal and KPI commitment sheet.</p>',
    footer_note: null,
    entity_id: 3,
    is_system: false,
    governance_status: 'acceptForThis',
    state: 'active'
  },
  {
    id: 5,
    performance_framework_id: 1,
    code: 'ET404_FORM_04',
    name: 'Form 4 Action Plan',
    directive_form_number: 'Form 4',
    performance_directive_id: 1,
    purpose: 'action_plan',
    scorecard_level_id: 2,
    subject: 'organization_unit',
    version: 1,
    effective_from: '2026-07-08',
    effective_to: null,
    orientation: 'landscape',
    header_note: '<p>Quarterly and monthly breakdown of directorate activities and verification means.</p>',
    footer_note: null,
    entity_id: null,
    is_system: true,
    governance_status: 'acceptForAll',
    state: 'active'
  },
  {
    id: 6,
    performance_framework_id: 1,
    code: 'ET404_FORM_14',
    name: 'Form 14 Behaviour',
    directive_form_number: 'Form 14',
    performance_directive_id: 1,
    purpose: 'behaviour',
    scorecard_level_id: 4,
    subject: 'employee',
    version: 1,
    effective_from: '2026-07-08',
    effective_to: '2027-07-07',
    orientation: 'portrait',
    header_note: '<p>Competency and behavioural evaluation rubric across self, peer, and supervisor raters.</p>',
    footer_note: null,
    entity_id: null,
    is_system: true,
    governance_status: 'acceptForAll',
    state: 'active'
  },
  {
    id: 7,
    performance_framework_id: 1,
    code: 'ET404_FORM_14',
    name: 'Form 14 Behaviour',
    directive_form_number: 'Form 14',
    performance_directive_id: 1,
    purpose: 'behaviour',
    scorecard_level_id: 4,
    subject: 'employee',
    version: 2,
    effective_from: '2027-07-08',
    effective_to: null,
    orientation: 'portrait',
    header_note: '<p>Updated FY2019EC competency rubric adding citizen-first digital service criterion.</p>',
    footer_note: null,
    entity_id: 20,
    is_system: false,
    governance_status: 'acceptForThis',
    state: 'active'
  },
  {
    id: 8,
    performance_framework_id: 1,
    code: 'WEEKLY_REPORT',
    name: 'Weekly Report',
    directive_form_number: null,
    performance_directive_id: null,
    purpose: 'report',
    scorecard_level_id: null,
    subject: null,
    version: 1,
    effective_from: '2026-07-08',
    effective_to: null,
    orientation: 'portrait',
    header_note: null,
    footer_note: null,
    entity_id: 20,
    is_system: false,
    governance_status: 'acceptForThis',
    state: 'active'
  },
  {
    id: 9,
    performance_framework_id: 1,
    code: 'MONTHLY_REPORT',
    name: 'Monthly Report',
    directive_form_number: null,
    performance_directive_id: null,
    purpose: 'report',
    scorecard_level_id: null,
    subject: null,
    version: 1,
    effective_from: '2026-07-08',
    effective_to: null,
    orientation: 'portrait',
    header_note: null,
    footer_note: null,
    entity_id: 20,
    is_system: false,
    governance_status: 'acceptForThis',
    state: 'active'
  },
  {
    id: 10,
    performance_framework_id: 2,
    code: 'BSC_MONTHLY_RPT',
    name: 'BSC Monthly Sheet',
    directive_form_number: null,
    performance_directive_id: null,
    purpose: 'report',
    scorecard_level_id: null,
    subject: null,
    version: 1,
    effective_from: '2026-07-08',
    effective_to: null,
    orientation: 'portrait',
    header_note: null,
    footer_note: null,
    entity_id: 3,
    is_system: false,
    governance_status: 'acceptForThis',
    state: 'active'
  }
]);

export const performanceFormColumnsStore = ref<PerformanceFormColumnRecord[]>([
  {
    id: 1,
    performance_form_template_id: 1,
    parent_code: null,
    code: 'PERSPECTIVE',
    label: 'Perspectives',
    data_element: 'ScorecardPerspective.perspective_id',
    value_expression: null,
    is_custom: false,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: null,
    is_editable: true,
    width_percent: 18,
    order: 1,
    state: 'active'
  },
  {
    id: 2,
    performance_form_template_id: 1,
    parent_code: null,
    code: 'PERSP_WEIGHT',
    label: 'Perspective Weight',
    data_element: 'ScorecardPerspective.weight_percent',
    value_expression: null,
    is_custom: false,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: null,
    is_editable: true,
    width_percent: 12,
    order: 2,
    state: 'active'
  },
  {
    id: 3,
    performance_form_template_id: 1,
    parent_code: null,
    code: 'ACHIEVEMENT',
    label: 'Achievement',
    data_element: 'ScorecardMeasureActual.actual_value',
    value_expression: null,
    is_custom: false,
    is_required: false,
    is_visible: true,
    visible_scorecard_level_id: null,
    is_editable: true,
    width_percent: 16,
    order: 3,
    state: 'active'
  },
  {
    id: 4,
    performance_form_template_id: 1,
    parent_code: null,
    code: 'COMPARISON',
    label: 'Variance',
    data_element: null,
    value_expression: 'actual - target',
    is_custom: false,
    is_required: false,
    is_visible: true,
    visible_scorecard_level_id: null,
    is_editable: false,
    width_percent: 14,
    order: 4,
    state: 'active'
  },
  {
    id: 5,
    performance_form_template_id: 5,
    parent_code: null,
    code: 'ACTIVITY',
    label: 'Activity Name',
    data_element: 'ScorecardActivity.name',
    value_expression: null,
    is_custom: false,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: 2,
    is_editable: true,
    width_percent: 30,
    order: 1,
    state: 'active'
  },
  {
    id: 6,
    performance_form_template_id: 5,
    parent_code: null,
    code: 'QUARTER_GROUP',
    label: 'Quarterly Targets',
    data_element: null,
    value_expression: null,
    is_custom: false,
    is_required: false,
    is_visible: true,
    visible_scorecard_level_id: 2,
    is_editable: false,
    width_percent: 40,
    order: 2,
    state: 'active'
  },
  {
    id: 7,
    performance_form_template_id: 5,
    parent_code: 'QUARTER_GROUP',
    code: 'Q1_TARGET',
    label: 'Q1 Target',
    data_element: 'ScorecardActivityTarget.target_value',
    value_expression: null,
    is_custom: false,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: 2,
    is_editable: true,
    width_percent: 10,
    order: 3,
    state: 'active'
  },
  {
    id: 8,
    performance_form_template_id: 3,
    parent_code: null,
    code: 'MEASURE_NAME',
    label: 'Performance Measure',
    data_element: 'ScorecardMeasure.name',
    value_expression: null,
    is_custom: false,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: 4,
    is_editable: true,
    width_percent: 32,
    order: 1,
    state: 'active'
  },
  {
    id: 9,
    performance_form_template_id: 3,
    parent_code: null,
    code: 'MEASURE_TARGET',
    label: 'Target',
    data_element: 'ScorecardMeasure.target_value',
    value_expression: null,
    is_custom: false,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: 4,
    is_editable: true,
    width_percent: 14,
    order: 2,
    state: 'active'
  },
  {
    id: 10,
    performance_form_template_id: 7,
    parent_code: null,
    code: 'COMPETENCY',
    label: 'Competency Criterion',
    data_element: 'PerformanceReviewEmployee.period_score',
    value_expression: null,
    is_custom: true,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: 4,
    is_editable: true,
    width_percent: 45,
    order: 1,
    state: 'active'
  },
  {
    id: 11,
    performance_form_template_id: 1,
    parent_code: null,
    code: 'OBJECTIVE',
    label: 'Objective',
    data_element: 'ScorecardObjective.name',
    value_expression: null,
    is_custom: false,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: null,
    is_editable: true,
    width_percent: 20,
    order: 2.1,
    state: 'active'
  },
  {
    id: 12,
    performance_form_template_id: 1,
    parent_code: null,
    code: 'TARGET',
    label: 'Target',
    data_element: 'ScorecardMeasure.target_value',
    value_expression: null,
    is_custom: false,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: null,
    is_editable: true,
    width_percent: 12,
    order: 2.2,
    state: 'active'
  },
  {
    id: 13,
    performance_form_template_id: 2,
    parent_code: null,
    code: 'OBJECTIVE',
    label: 'Objective',
    data_element: 'ScorecardObjective.name',
    value_expression: null,
    is_custom: false,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: null,
    is_editable: true,
    width_percent: 28,
    order: 1,
    state: 'active'
  },
  {
    id: 14,
    performance_form_template_id: 2,
    parent_code: null,
    code: 'MEASURE',
    label: 'Measure',
    data_element: 'ScorecardMeasure.name',
    value_expression: null,
    is_custom: false,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: null,
    is_editable: true,
    width_percent: 32,
    order: 2,
    state: 'active'
  },
  {
    id: 15,
    performance_form_template_id: 2,
    parent_code: null,
    code: 'WEIGHT',
    label: 'Weight',
    data_element: 'ScorecardMeasure.weight_percent',
    value_expression: null,
    is_custom: false,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: null,
    is_editable: true,
    width_percent: 12,
    order: 3,
    state: 'active'
  },
  {
    id: 16,
    performance_form_template_id: 2,
    parent_code: null,
    code: 'TARGET',
    label: 'Target',
    data_element: 'ScorecardMeasure.target_value',
    value_expression: null,
    is_custom: false,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: null,
    is_editable: true,
    width_percent: 14,
    order: 4,
    state: 'active'
  },
  {
    id: 17,
    performance_form_template_id: 4,
    parent_code: null,
    code: 'MEASURE',
    label: 'KPI',
    data_element: 'ScorecardMeasure.name',
    value_expression: null,
    is_custom: false,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: null,
    is_editable: true,
    width_percent: 50,
    order: 1,
    state: 'active'
  },
  {
    id: 18,
    performance_form_template_id: 4,
    parent_code: null,
    code: 'WEIGHT',
    label: 'Weight',
    data_element: 'ScorecardMeasure.weight_percent',
    value_expression: null,
    is_custom: false,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: null,
    is_editable: true,
    width_percent: 20,
    order: 2,
    state: 'active'
  },
  {
    id: 19,
    performance_form_template_id: 4,
    parent_code: null,
    code: 'TARGET',
    label: 'Target',
    data_element: 'ScorecardMeasure.target_value',
    value_expression: null,
    is_custom: false,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: null,
    is_editable: true,
    width_percent: 30,
    order: 3,
    state: 'active'
  },
  {
    id: 20,
    performance_form_template_id: 5,
    parent_code: 'QUARTER_GROUP',
    code: 'Q1_RESULT',
    label: 'Q1 Result',
    data_element: 'ScorecardActivityTarget.actual_value',
    value_expression: null,
    is_custom: false,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: null,
    is_editable: true,
    width_percent: 10,
    order: 4,
    state: 'active'
  },
  {
    id: 21,
    performance_form_template_id: 6,
    parent_code: null,
    code: 'SCORE',
    label: 'Score',
    data_element: 'PerformanceReviewEmployee.period_score',
    value_expression: null,
    is_custom: false,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: null,
    is_editable: true,
    width_percent: 40,
    order: 1,
    state: 'active'
  },
  {
    id: 22,
    performance_form_template_id: 8,
    parent_code: null,
    code: 'ACTIVITY',
    label: 'Activity',
    data_element: 'ScorecardActivity.name',
    value_expression: null,
    is_custom: true,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: null,
    is_editable: false,
    width_percent: 50,
    order: 1,
    state: 'active'
  },
  {
    id: 23,
    performance_form_template_id: 8,
    parent_code: null,
    code: 'TARGET',
    label: 'Target',
    data_element: 'ScorecardActivityTarget.target_value',
    value_expression: null,
    is_custom: true,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: null,
    is_editable: false,
    width_percent: 25,
    order: 2,
    state: 'active'
  },
  {
    id: 24,
    performance_form_template_id: 8,
    parent_code: null,
    code: 'RESULT',
    label: 'Result',
    data_element: 'ScorecardActivityTarget.actual_value',
    value_expression: null,
    is_custom: true,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: null,
    is_editable: false,
    width_percent: 25,
    order: 3,
    state: 'active'
  },
  {
    id: 25,
    performance_form_template_id: 9,
    parent_code: null,
    code: 'MEASURE',
    label: 'Measure',
    data_element: 'ScorecardMeasure.name',
    value_expression: null,
    is_custom: true,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: null,
    is_editable: false,
    width_percent: 40,
    order: 1,
    state: 'active'
  },
  {
    id: 26,
    performance_form_template_id: 9,
    parent_code: null,
    code: 'TARGET',
    label: 'Target',
    data_element: 'ScorecardMeasure.target_value',
    value_expression: null,
    is_custom: true,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: null,
    is_editable: false,
    width_percent: 20,
    order: 2,
    state: 'active'
  },
  {
    id: 27,
    performance_form_template_id: 9,
    parent_code: null,
    code: 'RESULT',
    label: 'Result',
    data_element: 'ScorecardMeasureActual.actual_value',
    value_expression: null,
    is_custom: true,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: null,
    is_editable: false,
    width_percent: 20,
    order: 3,
    state: 'active'
  },
  {
    id: 28,
    performance_form_template_id: 9,
    parent_code: null,
    code: 'ACHIEVED',
    label: 'Achieved',
    data_element: 'ScorecardMeasureActual.achievement_percent',
    value_expression: null,
    is_custom: true,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: null,
    is_editable: false,
    width_percent: 20,
    order: 4,
    state: 'active'
  },
  {
    id: 29,
    performance_form_template_id: 10,
    parent_code: null,
    code: 'MEASURE',
    label: 'Measure',
    data_element: 'ScorecardMeasure.name',
    value_expression: null,
    is_custom: true,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: null,
    is_editable: false,
    width_percent: 40,
    order: 1,
    state: 'active'
  },
  {
    id: 30,
    performance_form_template_id: 10,
    parent_code: null,
    code: 'TARGET',
    label: 'Target',
    data_element: 'ScorecardMeasure.target_value',
    value_expression: null,
    is_custom: true,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: null,
    is_editable: false,
    width_percent: 20,
    order: 2,
    state: 'active'
  },
  {
    id: 31,
    performance_form_template_id: 10,
    parent_code: null,
    code: 'RESULT',
    label: 'Result',
    data_element: 'ScorecardMeasureActual.actual_value',
    value_expression: null,
    is_custom: true,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: null,
    is_editable: false,
    width_percent: 20,
    order: 3,
    state: 'active'
  },
  {
    id: 32,
    performance_form_template_id: 10,
    parent_code: null,
    code: 'ACHIEVED',
    label: 'Achieved',
    data_element: 'ScorecardMeasureActual.achievement_percent',
    value_expression: null,
    is_custom: true,
    is_required: true,
    is_visible: true,
    visible_scorecard_level_id: null,
    is_editable: false,
    width_percent: 20,
    order: 4,
    state: 'active'
  }
]);

export const evaluationSchemeScopesStore = ref<EvaluationSchemeScopeRecord[]>([
  {
    id: 1,
    entity_id: 3,
    evaluation_scheme_id: 4,
    organization_unit_id: null,
    job_position_id: null,
    position_category: 'management',
    priority: 10,
    effective_from: '2026-07-08',
    effective_to: null,
    state: 'active'
  },
  {
    id: 2,
    entity_id: 3,
    evaluation_scheme_id: 6,
    organization_unit_id: null,
    job_position_id: null,
    position_category: 'executive',
    priority: 10,
    effective_from: '2026-07-08',
    effective_to: null,
    state: 'active'
  },
  {
    id: 3,
    entity_id: 7,
    evaluation_scheme_id: 7,
    organization_unit_id: 8,
    job_position_id: null,
    position_category: 'non_management',
    priority: 20,
    effective_from: '2026-07-08',
    effective_to: null,
    state: 'active'
  },
  {
    id: 4,
    entity_id: 3,
    evaluation_scheme_id: 8,
    organization_unit_id: null,
    job_position_id: 84,
    position_category: null,
    priority: 30,
    effective_from: '2026-07-08',
    effective_to: null,
    state: 'active'
  },
  {
    id: 5,
    entity_id: 20,
    evaluation_scheme_id: 2,
    organization_unit_id: 52,
    job_position_id: null,
    position_category: null,
    priority: 40,
    effective_from: '2026-07-08',
    effective_to: null,
    state: 'active'
  }
]);

// ─── Live Catalog Sync ───────────────────────────────────────────────────────

export function syncMonitoringCatalogs() {
  const activeBands = statusBandsStore.value
    .filter((b) => b.state === 'active')
    .map((b) => ({
      id: b.id,
      performance_framework_id: b.performance_framework_id,
      code: b.code,
      name: b.name,
      min_achievement_percent: b.min_achievement_percent,
      badge_color: b.badge_color,
      triggers_alert: b.triggers_alert,
      order: b.order
    }));
  statusBandsCatalog.splice(0, statusBandsCatalog.length, ...activeBands);

  const activeRules = reviewCadenceRulesStore.value
    .filter((r) => r.state === 'active')
    .map((r) => ({
      id: r.id,
      performance_framework_id: r.performance_framework_id,
      code: r.code,
      name: r.name,
      review_level: r.review_level,
      cadence: r.cadence,
      interval_days: r.interval_days,
      rates_performance: r.rates_performance,
      requires_progress_report: r.requires_progress_report,
      due_days_after_window: r.due_days_after_window,
      reminder_days_before: r.reminder_days_before,
      is_mandatory: r.is_mandatory
    }));
  pmsReviewCadenceRulesCatalog.splice(0, pmsReviewCadenceRulesCatalog.length, ...activeRules);

  const today = todayIso();
  const activeTemplates = performanceFormTemplatesStore.value
    .filter((t) => t.state === 'active')
    .map((t) => ({
      id: t.id,
      performance_framework_id: t.performance_framework_id,
      code: t.code,
      name: t.name,
      purpose: t.purpose,
      scorecard_level_id: t.scorecard_level_id,
      subject: t.subject,
      usable:
        (t.governance_status === 'acceptForAll' || t.governance_status === 'acceptForThis') &&
        t.effective_from <= today &&
        (!t.effective_to || t.effective_to >= today)
    }));
  pmsFormTemplatesCatalog.splice(0, pmsFormTemplatesCatalog.length, ...activeTemplates);
}

syncMonitoringCatalogs();

// ─── Validation & Query Helpers ──────────────────────────────────────────────

export function isFrameworkLocked(frameworkId: number | null | undefined): boolean {
  if (!frameworkId) return false;
  const fw = getFrameworkById(frameworkId);
  return Boolean(fw && fw.locked_at);
}

export function getFrameworkBandCoverageHealth(frameworkId: number) {
  const rows = statusBandsStore.value
    .filter((b) => b.performance_framework_id === frameworkId && b.state === 'active')
    .sort((a, b) => a.min_achievement_percent - b.min_achievement_percent);
  if (rows.length === 0) {
    return { valid: false, reason: 'No active bands' };
  }
  if (Math.abs(rows[0].min_achievement_percent - 0) > 0.001) {
    return { valid: false, reason: 'Lowest band must start at 0%' };
  }
  for (let i = 1; i < rows.length; i += 1) {
    if (rows[i].min_achievement_percent === rows[i - 1].min_achievement_percent) {
      return { valid: false, reason: 'Duplicate threshold %' };
    }
  }
  return { valid: true, reason: 'Covers 0%+' };
}

export function canCadenceRequireProgressReport(
  cadence: ReviewCadenceType | '',
  intervalDays: number | string | null
): boolean {
  const hasInterval =
    intervalDays !== null && intervalDays !== '' && Number.isFinite(Number(intervalDays));
  if (hasInterval) return false;
  if (cadence === 'biweekly' || cadence === 'ad_hoc') return false;
  return true;
}

export function findDuplicateRatingCadenceRule(
  frameworkId: number,
  scorecardLevelId: number | null,
  excludeRuleId?: number
): ReviewCadenceRuleRecord | null {
  return (
    reviewCadenceRulesStore.value.find(
      (r) =>
        r.id !== excludeRuleId &&
        r.state === 'active' &&
        r.rates_performance &&
        r.performance_framework_id === frameworkId &&
        r.scorecard_level_id === scorecardLevelId
    ) ?? null
  );
}

export function getTemplateColumns(templateId: number): PerformanceFormColumnRecord[] {
  return performanceFormColumnsStore.value
    .filter((c) => c.performance_form_template_id === templateId)
    .sort((a, b) => a.order - b.order);
}

export function isFormTemplateUsed(templateId: number): boolean {
  return [
    scorecardsStore.value,
    progressReportsStore.value,
    performanceAgreementsStore.value,
    scorecardEvaluationsStore.value,
    appraisalsStore.value
  ].some((records) => records.some((r) => r.performance_form_template_id === templateId));
}

/** A prescribed form, or one already used by a record, only changes through a new version. */
export function isFormTemplateLocked(template: PerformanceFormTemplateRecord): boolean {
  return template.is_system || isFormTemplateUsed(template.id);
}

/** What a column shows, in the words of the form; a column over other columns shows nothing itself. */
export function getColumnSource(column: PerformanceFormColumnRecord): string {
  if (column.value_expression) return `Calculated: ${column.value_expression}`;
  if (!column.data_element) return 'Heading Only';
  return formDataElementOptions.find((o) => o.value === column.data_element)?.label ?? column.data_element;
}

/** A stable key made from a name, so nobody has to type one: `Q1 Target` gives `Q1_TARGET`. */
export function makeFormCode(name: string, taken: Iterable<string>, fallback: string): string {
  const used = new Set(taken);
  const base = name.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') || fallback;
  let code = base;
  for (let n = 2; used.has(code); n += 1) code = `${base}_${n}`;
  return code;
}

/** What `FormSheet` needs to draw a saved template. */
export const getFormSheetProps = (t: PerformanceFormTemplateRecord) => ({
  name: t.name,
  entity: t.entity_id ? getEntityById(t.entity_id)?.name : '',
  formNumber: t.directive_form_number,
  orientation: t.orientation,
  headerNote: t.header_note,
  footerNote: t.footer_note,
  columns: getTemplateColumns(t.id).map(
    (col): SheetColumn => ({
      key: col.code,
      parent: col.parent_code,
      label: col.label,
      dataElement: col.data_element,
      formula: col.value_expression,
      width: col.width_percent,
      visible: col.is_visible
    })
  )
});

export function getScorecardLevelLabel(levelId: number | null): string {
  if (!levelId) return 'All Levels';
  return pmsScorecardLevelsCatalog.find((l) => l.id === levelId)?.name ?? `Level #${levelId}`;
}

export function getEvaluationSchemeById(schemeId: number) {
  return monitoringEvaluationSchemesCatalog.find((s) => s.id === schemeId);
}

export function getJobPositionById(positionId: number | null) {
  if (!positionId) return undefined;
  return pmsJobPositionsCatalog.find((p) => p.id === positionId);
}

export function generateCadenceRuleCode(
  frameworkId: number,
  reviewLevel: ReviewLevelType,
  cadence: ReviewCadenceType
): string {
  const fw = getFrameworkById(frameworkId);
  const fwPrefix = fw ? fw.code.replace(/_/g, '-') : 'PMS';
  const lvl =
    reviewLevel === 'organization_unit'
      ? 'UNIT'
      : reviewLevel === 'management_committee'
        ? 'MGT'
        : reviewLevel === 'stakeholder'
          ? 'SHG'
          : reviewLevel.toUpperCase();
  const cad = cadence.slice(0, 3).toUpperCase();
  const base = `${fwPrefix}-${lvl}-${cad}`;
  const existing = reviewCadenceRulesStore.value.filter((r) => r.code.startsWith(base)).length;
  return existing === 0 ? base : `${base}-${existing + 1}`;
}

export function nextStatusBandId(): number {
  return statusBandsStore.value.reduce((m, r) => Math.max(m, r.id), 0) + 1;
}

export function nextCadenceRuleId(): number {
  return reviewCadenceRulesStore.value.reduce((m, r) => Math.max(m, r.id), 0) + 1;
}

export function nextFormTemplateId(): number {
  return performanceFormTemplatesStore.value.reduce((m, r) => Math.max(m, r.id), 0) + 1;
}

export function nextFormColumnId(): number {
  return performanceFormColumnsStore.value.reduce((m, r) => Math.max(m, r.id), 0) + 1;
}

export function nextSchemeScopeId(): number {
  return evaluationSchemeScopesStore.value.reduce((m, r) => Math.max(m, r.id), 0) + 1;
}

export {
  pmsEntitiesCatalog,
  pmsFrameworksCatalog,
  pmsScorecardLevelsCatalog,
  pmsOrgUnitsCatalog,
  pmsJobPositionsCatalog,
  reviewLevelOptions,
  reviewCadenceOptions,
  getEntityById,
  getFrameworkById,
  getReviewLevelLabel,
  getReviewCadenceLabel
};
