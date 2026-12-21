import { ref } from 'vue';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import {
  scorecardsStore,
  pmsOrgUnitsCatalog,
  pmsTeamsCatalog,
  pmsCommitteesCatalog,
  getEmployeeRefById,
  getOrgUnitRefById,
  getPeriodRefById
} from './scorecardData';

// ═════════════════════════════════════════════════════════════════════════════
// HR SECTION 14.7 — PERFORMANCE REVIEWS & FOLLOW-UP ACTIONS (4 SQL TABLES)
// Authoritative SQL: PMS/Designer 2 - hr_pms-v9.sql (lines 377–409, 1275–1447)
// Tables: PerformanceReview [DIST], PerformanceReviewParticipant [LINE],
//   PerformanceReviewEmployee [LINE], PerformanceReviewAction [LINE]
// ═════════════════════════════════════════════════════════════════════════════

export type ReviewLevelType =
  | 'team'
  | 'organization_unit'
  | 'sector'
  | 'senior_head'
  | 'management_committee'
  | 'all_staff'
  | 'stakeholder'
  | 'board';

export type ReviewCadenceType =
  | 'daily'
  | 'weekly'
  | 'biweekly'
  | 'monthly'
  | 'quarterly'
  | 'half_yearly'
  | 'yearly'
  | 'ad_hoc';

export type ReviewStyleType = 'by_perspective' | 'by_cause_effect_chain' | 'by_exception';

export type ReviewStateType = 'scheduled' | 'held' | 'cancelled';

export type ReviewAttendanceType = 'present' | 'absent' | 'excused';

export type GapDomainType =
  | 'attitude'
  | 'skill'
  | 'knowledge'
  | 'process'
  | 'organization'
  | 'resource';

export type ReviewActionStateType = 'open' | 'in_progress' | 'done' | 'overdue' | 'dropped';

export interface PmsReviewCadenceRuleRef {
  id: number;
  performance_framework_id: number;
  code: string;
  name: string;
  review_level: ReviewLevelType;
  cadence: ReviewCadenceType;
  interval_days: number | null;
  rates_performance: boolean;
  requires_progress_report: boolean;
  due_days_after_window: number | null;
  reminder_days_before: number | null;
  is_mandatory: boolean;
}

export interface PmsStakeholderGroupRef {
  id: number;
  entity_id: number;
  code: string;
  name: string;
  group_type: string;
}

export interface PmsExternalPartyRef {
  id: number;
  name: string;
  represents: string;
}

export interface PerformanceReviewLogEntry {
  id: number;
  actor: string;
  action: string;
  changed_at: string;
}

export interface PerformanceReviewRecord {
  id: number;
  code: string;
  entity_id: number;
  performance_period_id: number;
  review_cadence_rule_id: number | null;
  review_level: ReviewLevelType;
  cadence: ReviewCadenceType;
  style: ReviewStyleType | null;
  review_state: ReviewStateType;
  scorecard_id: number | null;
  organization_unit_id: number | null;
  performance_team_id: number | null;
  committee_id: number | null;
  stakeholder_group_id: number | null;
  covers_from: string;
  covers_to: string;
  scheduled_at: string;
  held_at: string | null;
  chair_employee_id: number | null;
  previous_review_id: number | null;
  summary: string | null;
  strengths: string | null;
  gaps: string | null;
  directions: string | null;
  approved_by_employee_id: number | null;
  approved_at: string | null;
  state: 'active' | 'inactive';
  logs: PerformanceReviewLogEntry[];
}

export interface PerformanceReviewParticipantRecord {
  id: number;
  entity_id: number;
  performance_review_id: number;
  employee_id: number | null;
  party_id: number | null;
  attendance: ReviewAttendanceType;
  signed_at: string | null;
  state: 'active' | 'inactive';
}

export interface PerformanceReviewEmployeeRecord {
  id: number;
  entity_id: number;
  performance_review_id: number;
  employee_id: number;
  scorecard_id: number | null;
  progress_report_id: number | null;
  planned_task_count: number | null;
  completed_task_count: number | null;
  planned_summary: string | null;
  accomplished_summary: string | null;
  strengths: string | null;
  gaps: string | null;
  team_comment: string | null;
  supervisor_comment: string | null;
  period_score: number | null;
  state: 'active' | 'inactive';
}

export interface PerformanceReviewActionRecord {
  id: number;
  entity_id: number;
  performance_review_id: number;
  scorecard_measure_id: number | null;
  employee_id: number | null;
  gap_domain: GapDomainType | null;
  description: string;
  responsible_employee_id: number;
  resources_needed: string | null;
  due_date: string;
  action_state: ReviewActionStateType;
  follow_up_review_id: number | null;
  closed_in_review_id: number | null;
  outcome: string | null;
  state: 'active' | 'inactive';
}

// ─── Lightweight Reference Catalogs (14.1 & 14.7) ────────────────────────────

export const pmsReviewCadenceRulesCatalog: PmsReviewCadenceRuleRef[] = [
  {
    id: 1,
    performance_framework_id: 1,
    code: 'ET404-TEAM-DAY',
    name: 'Daily Team Standup',
    review_level: 'team',
    cadence: 'daily',
    interval_days: null,
    rates_performance: false,
    requires_progress_report: false,
    due_days_after_window: null,
    reminder_days_before: null,
    is_mandatory: true
  },
  {
    id: 2,
    performance_framework_id: 1,
    code: 'ET404-TEAM-WK',
    name: 'Weekly Team Rating',
    review_level: 'team',
    cadence: 'weekly',
    interval_days: null,
    rates_performance: true,
    requires_progress_report: true,
    due_days_after_window: 1,
    reminder_days_before: null,
    is_mandatory: true
  },
  {
    id: 3,
    performance_framework_id: 1,
    code: 'ET404-UNIT-WK',
    name: 'Weekly Unit Review',
    review_level: 'organization_unit',
    cadence: 'weekly',
    interval_days: null,
    rates_performance: false,
    requires_progress_report: true,
    due_days_after_window: 1,
    reminder_days_before: 1,
    is_mandatory: true
  },
  {
    id: 4,
    performance_framework_id: 1,
    code: 'ET404-UNIT-MO',
    name: 'Monthly Unit Sitting',
    review_level: 'organization_unit',
    cadence: 'monthly',
    interval_days: null,
    rates_performance: false,
    requires_progress_report: true,
    due_days_after_window: 3,
    reminder_days_before: 2,
    is_mandatory: true
  },
  {
    id: 5,
    performance_framework_id: 1,
    code: 'ET404-MGT-QTR',
    name: 'Quarterly Management Committee',
    review_level: 'management_committee',
    cadence: 'quarterly',
    interval_days: null,
    rates_performance: false,
    requires_progress_report: true,
    due_days_after_window: 5,
    reminder_days_before: 3,
    is_mandatory: true
  },
  {
    id: 6,
    performance_framework_id: 2,
    code: 'BSC-MGT-MO',
    name: 'Monthly Executive Review',
    review_level: 'management_committee',
    cadence: 'monthly',
    interval_days: null,
    rates_performance: true,
    requires_progress_report: true,
    due_days_after_window: 5,
    reminder_days_before: 2,
    is_mandatory: true
  },
  {
    id: 7,
    performance_framework_id: 1,
    code: 'ET404-SHG-QTR',
    name: 'Quarterly Stakeholder Forum',
    review_level: 'stakeholder',
    cadence: 'quarterly',
    interval_days: null,
    rates_performance: false,
    requires_progress_report: false,
    due_days_after_window: 7,
    reminder_days_before: 5,
    is_mandatory: false
  }
];

export const pmsStakeholderGroupsCatalog: PmsStakeholderGroupRef[] = [
  { id: 1, entity_id: 20, code: 'SHG-CW-TRADE', name: 'Trade Citizen Wing', group_type: 'citizen_wing' },
  { id: 2, entity_id: 20, code: 'SHG-CHAMBER', name: 'Chamber Forum', group_type: 'customer_forum' },
  { id: 4, entity_id: 30, code: 'SHG-DONORS', name: 'WASH Donor Group', group_type: 'donor_group' }
];

export const pmsExternalPartiesCatalog: PmsExternalPartyRef[] = [
  { id: 9101, name: 'Abebe Tulu', represents: 'Merkato Traders Association' },
  { id: 9102, name: 'Hanna Girma', represents: 'Women Entrepreneurs League' },
  { id: 9300, name: 'Marta Bekele', represents: 'Lead Donor Representative' }
];

// ─── Options & Semantic Badge Helpers ────────────────────────────────────────

export const reviewLevelOptions: Array<{ value: ReviewLevelType; label: string }> = [
  { value: 'team', label: 'Team' },
  { value: 'organization_unit', label: 'Unit' },
  { value: 'sector', label: 'Sector' },
  { value: 'senior_head', label: 'Senior Head' },
  { value: 'management_committee', label: 'Committee' },
  { value: 'all_staff', label: 'All Staff' },
  { value: 'stakeholder', label: 'Stakeholder' },
  { value: 'board', label: 'Board' }
];

export const reviewCadenceOptions: Array<{ value: ReviewCadenceType; label: string }> = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'biweekly', label: 'Biweekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'half_yearly', label: 'Half-Yearly' },
  { value: 'yearly', label: 'Yearly' },
  { value: 'ad_hoc', label: 'Ad-Hoc' }
];

export const reviewStyleOptions: Array<{ value: ReviewStyleType; label: string }> = [
  { value: 'by_perspective', label: 'By Perspective' },
  { value: 'by_cause_effect_chain', label: 'Cause Chain' },
  { value: 'by_exception', label: 'By Exception' }
];

export const reviewStateOptions: Array<{ value: ReviewStateType; label: string }> = [
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'held', label: 'Held' },
  { value: 'cancelled', label: 'Cancelled' }
];

export const reviewAttendanceOptions: Array<{ value: ReviewAttendanceType; label: string }> = [
  { value: 'present', label: 'Present' },
  { value: 'excused', label: 'Excused' },
  { value: 'absent', label: 'Absent' }
];

export const gapDomainOptions: Array<{ value: GapDomainType; label: string }> = [
  { value: 'attitude', label: 'Attitude' },
  { value: 'skill', label: 'Skill' },
  { value: 'knowledge', label: 'Knowledge' },
  { value: 'process', label: 'Process' },
  { value: 'organization', label: 'Organization' },
  { value: 'resource', label: 'Resource' }
];

export const reviewActionStateOptions: Array<{ value: ReviewActionStateType; label: string }> = [
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'done', label: 'Done' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'dropped', label: 'Dropped' }
];

export function getReviewLevelLabel(v: ReviewLevelType): string {
  return reviewLevelOptions.find((o) => o.value === v)?.label || v;
}

export function getReviewLevelColor(v: ReviewLevelType): BadgeColor {
  switch (v) {
    case 'team':
      return 'blue';
    case 'organization_unit':
      return 'indigo';
    case 'sector':
    case 'stakeholder':
      return 'purple';
    case 'senior_head':
      return 'primary';
    case 'management_committee':
      return 'warning';
    case 'all_staff':
      return 'success';
    case 'board':
      return 'indigo';
  }
}

export function getReviewCadenceLabel(v: ReviewCadenceType): string {
  return reviewCadenceOptions.find((o) => o.value === v)?.label || v;
}

export function getReviewStyleLabel(v: ReviewStyleType | null): string {
  if (!v) return '—';
  return reviewStyleOptions.find((o) => o.value === v)?.label || v;
}

export function getReviewStateLabel(v: ReviewStateType): string {
  return reviewStateOptions.find((o) => o.value === v)?.label || v;
}

export function getReviewStateColor(v: ReviewStateType): BadgeColor {
  if (v === 'held') return 'success';
  if (v === 'scheduled') return 'blue';
  return 'error';
}

export function getAttendanceLabel(v: ReviewAttendanceType): string {
  return reviewAttendanceOptions.find((o) => o.value === v)?.label || v;
}

export function getAttendanceColor(v: ReviewAttendanceType): BadgeColor {
  if (v === 'present') return 'success';
  if (v === 'excused') return 'warning';
  return 'error';
}

export function getGapDomainLabel(v: GapDomainType | null): string {
  if (!v) return '—';
  return gapDomainOptions.find((o) => o.value === v)?.label || v;
}

export function getGapDomainColor(v: GapDomainType): BadgeColor {
  switch (v) {
    case 'attitude':
      return 'warning';
    case 'skill':
      return 'blue';
    case 'knowledge':
      return 'indigo';
    case 'process':
      return 'purple';
    case 'organization':
      return 'primary';
    case 'resource':
      return 'error';
  }
}

export function getReviewActionStateLabel(v: ReviewActionStateType): string {
  return reviewActionStateOptions.find((o) => o.value === v)?.label || v;
}

export function getReviewActionStateColor(v: ReviewActionStateType): BadgeColor {
  switch (v) {
    case 'open':
      return 'blue';
    case 'in_progress':
      return 'indigo';
    case 'done':
      return 'success';
    case 'overdue':
      return 'error';
    case 'dropped':
      return 'warning';
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

export function getCadenceRuleById(id: number | null): PmsReviewCadenceRuleRef | null {
  if (!id) return null;
  return pmsReviewCadenceRulesCatalog.find((r) => r.id === id) || null;
}

export function doesReviewRatePerformance(review: Pick<PerformanceReviewRecord, 'review_cadence_rule_id'>): boolean {
  const rule = getCadenceRuleById(review.review_cadence_rule_id);
  return Boolean(rule && rule.rates_performance);
}

export function getStakeholderGroupById(id: number | null): PmsStakeholderGroupRef | null {
  if (!id) return null;
  return pmsStakeholderGroupsCatalog.find((g) => g.id === id) || null;
}

export function getExternalPartyById(id: number | null): PmsExternalPartyRef | null {
  if (!id) return null;
  return pmsExternalPartiesCatalog.find((p) => p.id === id) || null;
}

export function resolveReviewScopeLabel(review: PerformanceReviewRecord): string {
  if (review.performance_team_id) {
    const team = pmsTeamsCatalog.find((t) => t.id === review.performance_team_id);
    if (team) return team.name;
  }
  if (review.stakeholder_group_id) {
    const sg = getStakeholderGroupById(review.stakeholder_group_id);
    if (sg) return sg.name;
  }
  if (review.organization_unit_id) {
    const ou = getOrgUnitRefById(review.organization_unit_id);
    if (ou) return ou.name;
  }
  if (review.committee_id) {
    const com = pmsCommitteesCatalog.find((c) => c.id === review.committee_id);
    if (com) return com.name;
  }
  if (review.scorecard_id) {
    const sc = scorecardsStore.value.find((s) => s.id === review.scorecard_id);
    if (sc) return sc.name;
  }
  const ouFallback = pmsOrgUnitsCatalog.find((o) => o.entity_id === review.entity_id);
  return ouFallback?.name || 'Entity Review';
}

export function getReviewParticipants(reviewId: number): PerformanceReviewParticipantRecord[] {
  return performanceReviewParticipantsStore.value.filter(
    (p) => p.performance_review_id === reviewId && p.state === 'active'
  );
}

export function getReviewEmployees(reviewId: number): PerformanceReviewEmployeeRecord[] {
  return performanceReviewEmployeesStore.value.filter(
    (e) => e.performance_review_id === reviewId && e.state === 'active'
  );
}

export function getReviewActions(reviewId: number): PerformanceReviewActionRecord[] {
  return performanceReviewActionsStore.value.filter(
    (a) => a.performance_review_id === reviewId && a.state === 'active'
  );
}

export function getCarriedOverActions(previousReviewId: number | null): PerformanceReviewActionRecord[] {
  if (!previousReviewId) return [];
  return performanceReviewActionsStore.value.filter(
    (a) =>
      a.performance_review_id === previousReviewId &&
      a.state === 'active' &&
      a.action_state !== 'done' &&
      a.action_state !== 'dropped'
  );
}

export function generatePerformanceReviewCode(periodId: number): string {
  const period = getPeriodRefById(periodId);
  const yearTag = period?.code.includes('FY27') ? 'FY27' : '2018EC';
  const maxNum = performanceReviewsStore.value.reduce((max, r) => {
    const match = r.code.match(/(\d+)$/);
    const n = match ? Number(match[1]) : 0;
    return n > max ? n : max;
  }, 341);
  return `PRV-${yearTag}-${String(maxNum + 1).padStart(4, '0')}`;
}

// ─── Seeded Stores (Designer 2 - hr_pms-v9.sql Lines 1356–1446) ──────────────

export const performanceReviewsStore = ref<PerformanceReviewRecord[]>([
  {
    id: 310,
    code: 'PRV-2018EC-0310',
    entity_id: 20,
    performance_period_id: 2,
    review_cadence_rule_id: 2,
    review_level: 'team',
    cadence: 'weekly',
    style: 'by_exception',
    review_state: 'held',
    scorecard_id: 3,
    organization_unit_id: 51,
    performance_team_id: 1,
    committee_id: null,
    stakeholder_group_id: null,
    covers_from: '2026-08-10',
    covers_to: '2026-08-14',
    scheduled_at: '2026-08-14',
    held_at: '2026-08-14',
    chair_employee_id: 203,
    previous_review_id: null,
    summary:
      'Reviewed weekly file clearance output and weekly Form 4 progress submissions for Licensing Team 1.',
    strengths: 'Cleared front-desk licence queue ahead of Friday close despite partial staffing.',
    gaps: 'Daily data entry delayed by two examiners; absent coverage needed on window 2.',
    directions: 'Assign cross-coverage backup for morning reception intake and daily log posting.',
    approved_by_employee_id: 202,
    approved_at: '2026-08-15',
    state: 'active',
    logs: [
      { id: 3103, actor: 'Tigist Alemu', action: 'approved weekly team minutes and locked 3 rated period scores.', changed_at: '2026-08-15' },
      { id: 3102, actor: 'Dawit Teshome', action: 'recorded team sitting held with 3 attendees signed.', changed_at: '2026-08-14' },
      { id: 3101, actor: 'System Scheduler', action: 'scheduled weekly sitting PRV-2018EC-0310 from Weekly Team Rating rule.', changed_at: '2026-08-10' }
    ]
  },
  {
    id: 311,
    code: 'PRV-2018EC-0311',
    entity_id: 20,
    performance_period_id: 2,
    review_cadence_rule_id: 3,
    review_level: 'organization_unit',
    cadence: 'weekly',
    style: 'by_perspective',
    review_state: 'held',
    scorecard_id: 2,
    organization_unit_id: 51,
    performance_team_id: null,
    committee_id: null,
    stakeholder_group_id: null,
    covers_from: '2026-08-10',
    covers_to: '2026-08-14',
    scheduled_at: '2026-08-15',
    held_at: '2026-08-15',
    chair_employee_id: 202,
    previous_review_id: 310,
    summary:
      'Licensing Directorate weekly operational follow-up covering turnarounds, fee logs, and examiner reports.',
    strengths: 'On-time submission of weekly Form 4 progress sheets across unit desks.',
    gaps: 'Duplicate signature loop slowing corporate renewal certificate release.',
    directions: 'Pilot single supervisor digital endorsement on routine renewals.',
    approved_by_employee_id: null,
    approved_at: null,
    state: 'active',
    logs: [
      { id: 3112, actor: 'Tigist Alemu', action: 'recorded unit weekly sitting minutes (awaiting approval).', changed_at: '2026-08-15' },
      { id: 3111, actor: 'System Scheduler', action: 'scheduled unit review PRV-2018EC-0311 following PRV-2018EC-0310.', changed_at: '2026-08-10' }
    ]
  },
  {
    id: 320,
    code: 'PRV-2018EC-0320',
    entity_id: 20,
    performance_period_id: 2,
    review_cadence_rule_id: 4,
    review_level: 'organization_unit',
    cadence: 'monthly',
    style: 'by_perspective',
    review_state: 'held',
    scorecard_id: 2,
    organization_unit_id: 51,
    performance_team_id: null,
    committee_id: null,
    stakeholder_group_id: null,
    covers_from: '2026-07-08',
    covers_to: '2026-08-06',
    scheduled_at: '2026-08-08',
    held_at: '2026-08-08',
    chair_employee_id: 202,
    previous_review_id: null,
    summary: 'Hamle monthly sitting confirming Licensing Directorate monthly examiner averages.',
    strengths: 'Exceeded Hamle new-licence volume target by 8%.',
    gaps: 'Scanner hardware downtime caused a 3-day indexing lag.',
    directions: 'Route bulk batch scanning through Planning Directorate high-speed feeder.',
    approved_by_employee_id: 201,
    approved_at: '2026-08-09',
    state: 'active',
    logs: [
      { id: 3202, actor: 'Girma Bekele', action: 'approved Hamle monthly sitting minutes and confirmed unit averages.', changed_at: '2026-08-09' },
      { id: 3201, actor: 'Tigist Alemu', action: 'held Hamle monthly unit performance sitting PRV-2018EC-0320.', changed_at: '2026-08-08' }
    ]
  },
  {
    id: 321,
    code: 'PRV-2018EC-0321',
    entity_id: 20,
    performance_period_id: 2,
    review_cadence_rule_id: 4,
    review_level: 'organization_unit',
    cadence: 'monthly',
    style: 'by_perspective',
    review_state: 'held',
    scorecard_id: 2,
    organization_unit_id: 51,
    performance_team_id: null,
    committee_id: null,
    stakeholder_group_id: null,
    covers_from: '2026-08-07',
    covers_to: '2026-09-05',
    scheduled_at: '2026-09-08',
    held_at: '2026-09-08',
    chair_employee_id: 202,
    previous_review_id: 320,
    summary: 'Nehase monthly sitting reviewing Licensing Directorate results and weekly score consolidation.',
    strengths: 'Consistent turnaround below 5 days across all examiner teams.',
    gaps: 'One backlog item carried forward due to tax clearance API latency.',
    directions: 'Coordinate weekly TIN batch reconciliation before Nehase close.',
    approved_by_employee_id: 201,
    approved_at: '2026-09-09',
    state: 'active',
    logs: [
      { id: 3212, actor: 'Girma Bekele', action: 'approved Nehase monthly sitting minutes.', changed_at: '2026-09-09' },
      { id: 3211, actor: 'Tigist Alemu', action: 'held Nehase monthly unit sitting PRV-2018EC-0321.', changed_at: '2026-09-08' }
    ]
  },
  {
    id: 312,
    code: 'PRV-2018EC-0340',
    entity_id: 20,
    performance_period_id: 1,
    review_cadence_rule_id: 5,
    review_level: 'management_committee',
    cadence: 'quarterly',
    style: 'by_cause_effect_chain',
    review_state: 'held',
    scorecard_id: 1,
    organization_unit_id: null,
    performance_team_id: null,
    committee_id: 21,
    stakeholder_group_id: null,
    covers_from: '2026-07-08',
    covers_to: '2026-10-10',
    scheduled_at: '2026-10-14',
    held_at: '2026-10-14',
    chair_employee_id: 201,
    previous_review_id: null,
    summary:
      'Q1 Bureau Management Committee cause-and-effect review tracing training adoption into service turnaround and citizen satisfaction.',
    strengths: 'E-licensing intake turnaround dropped from 6.4 days to 5.8 days in Q1.',
    gaps: 'Counter customer-handling consistency varies during peak walk-in hours.',
    directions: 'Run short service-excellence refresher before Q2 peak renewal wave.',
    approved_by_employee_id: 201,
    approved_at: '2026-10-15',
    state: 'active',
    logs: [
      { id: 3122, actor: 'Girma Bekele', action: 'approved Q1 Management Committee review minutes.', changed_at: '2026-10-15' },
      { id: 3121, actor: 'Girma Bekele', action: 'chaired Q1 Management Committee sitting PRV-2018EC-0340.', changed_at: '2026-10-14' }
    ]
  },
  {
    id: 313,
    code: 'PRV-2018EC-0341',
    entity_id: 20,
    performance_period_id: 1,
    review_cadence_rule_id: 7,
    review_level: 'stakeholder',
    cadence: 'quarterly',
    style: 'by_perspective',
    review_state: 'scheduled',
    scorecard_id: 1,
    organization_unit_id: null,
    performance_team_id: null,
    committee_id: null,
    stakeholder_group_id: 1,
    covers_from: '2026-07-08',
    covers_to: '2026-10-10',
    scheduled_at: '2026-12-22',
    held_at: null,
    chair_employee_id: 201,
    previous_review_id: 312,
    summary: null,
    strengths: null,
    gaps: null,
    directions: null,
    approved_by_employee_id: null,
    approved_at: null,
    state: 'active',
    logs: [
      { id: 3131, actor: 'Girma Bekele', action: 'scheduled joint Trade Citizen Wing consultation PRV-2018EC-0341.', changed_at: '2026-12-10' }
    ]
  },
  {
    id: 314,
    code: 'PRV-FY27-0012',
    entity_id: 3,
    performance_period_id: 4,
    review_cadence_rule_id: 6,
    review_level: 'management_committee',
    cadence: 'monthly',
    style: 'by_exception',
    review_state: 'held',
    scorecard_id: 5,
    organization_unit_id: 6,
    performance_team_id: null,
    committee_id: 6,
    stakeholder_group_id: null,
    covers_from: '2026-08-07',
    covers_to: '2026-09-05',
    scheduled_at: '2026-09-09',
    held_at: '2026-09-09',
    chair_employee_id: 44,
    previous_review_id: null,
    summary:
      'August Executive Committee exception review focusing on day-3 payroll close and supplier stock-out prevention.',
    strengths: 'Finance close completed ahead of SLA with zero payroll variance.',
    gaps: 'Forecast lead-time variability across top 5 regional suppliers.',
    directions: 'Run monthly stock-out check-ins and demand forecasting clinics.',
    approved_by_employee_id: 44,
    approved_at: '2026-09-10',
    state: 'active',
    logs: [
      { id: 3142, actor: 'Marta Tadesse', action: 'approved August Executive Committee review minutes.', changed_at: '2026-09-10' },
      { id: 3141, actor: 'Marta Tadesse', action: 'held August monthly executive review PRV-FY27-0012.', changed_at: '2026-09-09' }
    ]
  }
]);

export const performanceReviewParticipantsStore = ref<PerformanceReviewParticipantRecord[]>([
  // Review 310 (Weekly Team 1)
  { id: 1, entity_id: 20, performance_review_id: 310, employee_id: 203, party_id: null, attendance: 'present', signed_at: '2026-08-14', state: 'active' },
  { id: 2, entity_id: 20, performance_review_id: 310, employee_id: 204, party_id: null, attendance: 'present', signed_at: '2026-08-14', state: 'active' },
  { id: 3, entity_id: 20, performance_review_id: 310, employee_id: 205, party_id: null, attendance: 'excused', signed_at: null, state: 'active' },
  { id: 4, entity_id: 20, performance_review_id: 310, employee_id: 206, party_id: null, attendance: 'present', signed_at: '2026-08-14', state: 'active' },
  // Review 311 (Weekly Unit — Awaiting approval, 1 unsigned)
  { id: 5, entity_id: 20, performance_review_id: 311, employee_id: 202, party_id: null, attendance: 'present', signed_at: '2026-08-15', state: 'active' },
  { id: 6, entity_id: 20, performance_review_id: 311, employee_id: 203, party_id: null, attendance: 'present', signed_at: null, state: 'active' },
  { id: 7, entity_id: 20, performance_review_id: 311, employee_id: 204, party_id: null, attendance: 'present', signed_at: '2026-08-15', state: 'active' },
  // Review 313 (Stakeholder Joint Forum — Internal + External Party)
  { id: 8, entity_id: 20, performance_review_id: 313, employee_id: 201, party_id: null, attendance: 'present', signed_at: null, state: 'active' },
  { id: 9, entity_id: 20, performance_review_id: 313, employee_id: null, party_id: 9101, attendance: 'present', signed_at: null, state: 'active' },
  { id: 10, entity_id: 20, performance_review_id: 313, employee_id: null, party_id: 9102, attendance: 'present', signed_at: null, state: 'active' },
  // Review 314 (Corporate Executive)
  { id: 11, entity_id: 3, performance_review_id: 314, employee_id: 44, party_id: null, attendance: 'present', signed_at: '2026-09-09', state: 'active' },
  { id: 12, entity_id: 3, performance_review_id: 314, employee_id: 22, party_id: null, attendance: 'present', signed_at: '2026-09-09', state: 'active' }
]);

export const performanceReviewEmployeesStore = ref<PerformanceReviewEmployeeRecord[]>([
  // Review 310 (rates_performance = true)
  {
    id: 1,
    entity_id: 20,
    performance_review_id: 310,
    employee_id: 204,
    scorecard_id: 3,
    progress_report_id: 512,
    planned_task_count: 4,
    completed_task_count: 4,
    planned_summary: 'Examine 12 weekly new-licence dossiers and clear window backlog.',
    accomplished_summary: 'Completed 13 dossiers (108.3%) and assisted peer verification.',
    strengths: 'Cleared all files ahead of weekly cut-off.',
    gaps: 'Late daily data entry on two afternoons.',
    team_comment: 'Helps new colleagues resolve document checklist questions.',
    supervisor_comment: 'Consistent high accuracy; keep same-day data logging.',
    period_score: 92,
    state: 'active'
  },
  {
    id: 2,
    entity_id: 20,
    performance_review_id: 310,
    employee_id: 205,
    scorecard_id: 3,
    progress_report_id: 513,
    planned_task_count: 4,
    completed_task_count: 2,
    planned_summary: 'Process assigned commercial renewal queue.',
    accomplished_summary: 'Processed partial queue; missed two days on excused leave.',
    strengths: null,
    gaps: 'Absent 2 days, backlog increased.',
    team_comment: 'Needs a paired cover plan during scheduled leave.',
    supervisor_comment: 'Complete deferred dossiers early next week.',
    period_score: 61,
    state: 'active'
  },
  {
    id: 3,
    entity_id: 20,
    performance_review_id: 310,
    employee_id: 206,
    scorecard_id: 4,
    progress_report_id: null,
    planned_task_count: 3,
    completed_task_count: 3,
    planned_summary: 'Verify corporate partnership tax clearances.',
    accomplished_summary: 'Verified all assigned filings cleanly.',
    strengths: 'Accurate file review with zero return findings.',
    gaps: null,
    team_comment: null,
    supervisor_comment: 'Solid execution across all assigned files.',
    period_score: 88,
    state: 'active'
  },
  // Review 311 (rates_performance = false -> period_score is null)
  {
    id: 4,
    entity_id: 20,
    performance_review_id: 311,
    employee_id: 203,
    scorecard_id: 4,
    progress_report_id: 513,
    planned_task_count: 3,
    completed_task_count: 2,
    planned_summary: 'Lead weekly Team 1 review and clear corporate renewals.',
    accomplished_summary: 'Submitted team review pack cleanly; 1 renewal batch pending fee receipt match.',
    strengths: 'Reports on time.',
    gaps: null,
    team_comment: null,
    supervisor_comment: 'Reconcile pending corporate fee slips before Monday.',
    period_score: null,
    state: 'active'
  },
  {
    id: 5,
    entity_id: 20,
    performance_review_id: 311,
    employee_id: 204,
    scorecard_id: 3,
    progress_report_id: 512,
    planned_task_count: 4,
    completed_task_count: 4,
    planned_summary: 'Maintain weekly 5-day statutory turnaround standard.',
    accomplished_summary: '13/12 dossiers cleared with zero defects.',
    strengths: 'Zero rejected dossiers across weekly Form 4 verification.',
    gaps: null,
    team_comment: null,
    supervisor_comment: null,
    period_score: null,
    state: 'active'
  },
  // Review 314 (Corporate BSC rates_performance = true)
  {
    id: 6,
    entity_id: 3,
    performance_review_id: 314,
    employee_id: 22,
    scorecard_id: 5,
    progress_report_id: 516,
    planned_task_count: 2,
    completed_task_count: 2,
    planned_summary: 'Close August payroll & bank reconciliations by day 3.',
    accomplished_summary: 'Completed ledger close cleanly on working day 3.',
    strengths: 'Zero audit adjustments required during August close.',
    gaps: null,
    team_comment: 'Shared automated bank match macro with finance analysts.',
    supervisor_comment: 'Target achieved; continue standardizing month-end checklist.',
    period_score: 88,
    state: 'active'
  }
]);

export const performanceReviewActionsStore = ref<PerformanceReviewActionRecord[]>([
  {
    id: 1,
    entity_id: 20,
    performance_review_id: 310,
    scorecard_measure_id: null,
    employee_id: 205,
    gap_domain: 'resource',
    description: 'Cover for absent examiner',
    responsible_employee_id: 203,
    resources_needed: 'Temporary window desk login transfer',
    due_date: '2026-08-17',
    action_state: 'done',
    follow_up_review_id: 311,
    closed_in_review_id: 311,
    outcome: 'Queue cleared with zero missed SLA files.',
    state: 'active'
  },
  {
    id: 2,
    entity_id: 20,
    performance_review_id: 311,
    scorecard_measure_id: 3,
    employee_id: null,
    gap_domain: 'process',
    description: 'Drop 2nd signature on renewals',
    responsible_employee_id: 202,
    resources_needed: 'Updated SOP circular from Planning Directorate',
    due_date: '2026-09-15',
    action_state: 'in_progress',
    follow_up_review_id: 321,
    closed_in_review_id: null,
    outcome: null,
    state: 'active'
  },
  {
    id: 3,
    entity_id: 20,
    performance_review_id: 312,
    scorecard_measure_id: 1,
    employee_id: 203,
    gap_domain: 'attitude',
    description: 'Customer-handling refresher',
    responsible_employee_id: 203,
    resources_needed: '2-hour HR service clinic session',
    due_date: '2026-11-30',
    action_state: 'open',
    follow_up_review_id: 313,
    closed_in_review_id: null,
    outcome: null,
    state: 'active'
  },
  {
    id: 4,
    entity_id: 3,
    performance_review_id: 314,
    scorecard_measure_id: 20,
    employee_id: null,
    gap_domain: 'process',
    description: 'Audit top 5 supplier cycle times',
    responsible_employee_id: 22,
    resources_needed: 'ERP supplier lead-time export',
    due_date: '2026-09-30',
    action_state: 'in_progress',
    follow_up_review_id: null,
    closed_in_review_id: null,
    outcome: null,
    state: 'active'
  },
  {
    id: 5,
    entity_id: 3,
    performance_review_id: 314,
    scorecard_measure_id: 20,
    employee_id: null,
    gap_domain: 'skill',
    description: 'Close-day variance clinic',
    responsible_employee_id: 44,
    resources_needed: 'Finance training room',
    due_date: '2026-10-31',
    action_state: 'overdue',
    follow_up_review_id: null,
    closed_in_review_id: null,
    outcome: null,
    state: 'active'
  }
]);
