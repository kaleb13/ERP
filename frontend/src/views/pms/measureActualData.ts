import { ref } from 'vue';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import { getFrameworkById } from './performancePeriodData';
import {
  scorecardsStore,
  scorecardObjectivesStore,
  scorecardMeasuresStore,
  getEmployeeRefById,
  getPeriodRefById,
  type MeasurePolarity,
  type MeasureUnitType,
  type TargetBucket
} from './scorecardData';

// ═════════════════════════════════════════════════════════════════════════════
// HR SECTION 14.6 — MEASURE ACTUALS & ORDERED SIGN-OFFS (2 SQL TABLES)
// Authoritative SQL: PMS/Designer 2 - hr_pms-v9.sql (lines 1194–1269)
// Tables: ScorecardMeasureActual [LINE], ScorecardMeasureActualApproval [LINE]
// ═════════════════════════════════════════════════════════════════════════════

export type ActualDataState = 'missing' | 'provisional' | 'final' | 'corrected';

export type ActualAssuranceState =
  | 'not_required'
  | 'pending'
  | 'in_progress'
  | 'accepted'
  | 'returned'
  | 'rejected';

export type MeasureSignoffRole = 'validator' | 'verifier' | 'approver';

export type MeasureSignoffDecision =
  | 'pending'
  | 'validated'
  | 'verified'
  | 'approved'
  | 'returned'
  | 'rejected';

export type SignoffOutcome = 'accepted' | 'returned' | 'rejected';

export type ActualSourceType =
  | 'Manual'
  | 'KpiValue'
  | 'PerformanceSurvey'
  | 'ScorecardActivityTarget';

export interface PmsStatusBandRef {
  id: number;
  performance_framework_id: number;
  code: string;
  name: string;
  min_achievement_percent: number;
  badge_color: BadgeColor;
  triggers_alert: boolean;
  order: number;
}

export interface MeasureActualActivityLogEntry {
  id: number;
  actor: string;
  action: string;
  changed_at: string;
}

export interface ScorecardMeasureActualRecord {
  id: number;
  code: string;
  entity_id: number;
  scorecard_id: number;
  scorecard_measure_id: number;
  bucket: TargetBucket;
  bucket_start: string;
  bucket_end: string;
  target_value: number | null;
  actual_value: number | null;
  achievement_percent: number | null;
  status_band_id: number | null;
  data_state: ActualDataState;
  assurance_state: ActualAssuranceState;
  source_type: ActualSourceType;
  kpi_value_id: number | null;
  entered_by_employee_id: number | null;
  entered_at: string | null;
  progress_report_id: number | null;
  commentary: string | null;
  problems: string | null;
  solutions: string | null;
  locked_at: string | null;
  locked_by_employee_id: number | null;
  correction_reason: string | null;
  corrected_by_employee_id: number | null;
  correction_approved_by_employee_id: number | null;
  corrected_at: string | null;
  state: 'active' | 'inactive';
  activity_log: MeasureActualActivityLogEntry[];
}

export interface ScorecardMeasureActualApprovalRecord {
  id: number;
  scorecard_measure_actual_id: number;
  measure_accountability_id: number;
  role: MeasureSignoffRole;
  assigned_employee_id: number;
  acted_by_employee_id: number | null;
  decision: MeasureSignoffDecision;
  outcome: SignoffOutcome | null;
  note: string | null;
  acted_at: string | null;
  order: number;
  state: 'active' | 'inactive';
}

// ─── StatusBand Catalog (from Designer 2 - hr_pms-v9.sql lines 410–430) ──────

export const statusBandsCatalog: PmsStatusBandRef[] = [
  {
    id: 1,
    performance_framework_id: 1,
    code: 'GREEN',
    name: 'On Target',
    min_achievement_percent: 85,
    badge_color: 'success',
    triggers_alert: false,
    order: 1
  },
  {
    id: 2,
    performance_framework_id: 1,
    code: 'YELLOW',
    name: 'Medium Range',
    min_achievement_percent: 65,
    badge_color: 'warning',
    triggers_alert: false,
    order: 2
  },
  {
    id: 3,
    performance_framework_id: 1,
    code: 'RED',
    name: 'Below Medium',
    min_achievement_percent: 0,
    badge_color: 'error',
    triggers_alert: true,
    order: 3
  },
  {
    id: 4,
    performance_framework_id: 2,
    code: 'GREEN',
    name: 'On Target',
    min_achievement_percent: 100,
    badge_color: 'success',
    triggers_alert: false,
    order: 1
  },
  {
    id: 5,
    performance_framework_id: 2,
    code: 'YELLOW',
    name: 'Within 10%',
    min_achievement_percent: 90,
    badge_color: 'warning',
    triggers_alert: false,
    order: 2
  },
  {
    id: 6,
    performance_framework_id: 2,
    code: 'RED',
    name: 'Off Target',
    min_achievement_percent: 0,
    badge_color: 'error',
    triggers_alert: true,
    order: 3
  },
  {
    id: 7,
    performance_framework_id: 3,
    code: 'GREEN',
    name: 'On Target',
    min_achievement_percent: 100,
    badge_color: 'success',
    triggers_alert: false,
    order: 1
  },
  {
    id: 8,
    performance_framework_id: 3,
    code: 'YELLOW',
    name: 'Within 10%',
    min_achievement_percent: 90,
    badge_color: 'warning',
    triggers_alert: false,
    order: 2
  },
  {
    id: 9,
    performance_framework_id: 3,
    code: 'RED',
    name: 'Off Target',
    min_achievement_percent: 0,
    badge_color: 'error',
    triggers_alert: true,
    order: 3
  }
];

// ─── Select Options ──────────────────────────────────────────────────────────

export const actualDataStateOptions: Array<{ value: ActualDataState; label: string }> = [
  { value: 'missing', label: 'Missing' },
  { value: 'provisional', label: 'Provisional' },
  { value: 'final', label: 'Final' },
  { value: 'corrected', label: 'Corrected' }
];

export const actualAssuranceStateOptions: Array<{ value: ActualAssuranceState; label: string }> = [
  { value: 'not_required', label: 'Not Required' },
  { value: 'pending', label: 'Pending' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'returned', label: 'Returned' },
  { value: 'rejected', label: 'Rejected' }
];

export const actualSourceOptions: Array<{ value: ActualSourceType; label: string }> = [
  { value: 'Manual', label: 'Manual' },
  { value: 'KpiValue', label: 'KPI Feed' },
  { value: 'PerformanceSurvey', label: 'Survey' },
  { value: 'ScorecardActivityTarget', label: 'Activity' }
];

export const measureSignoffRoleOptions: Array<{ value: MeasureSignoffRole; label: string }> = [
  { value: 'validator', label: 'Validator' },
  { value: 'verifier', label: 'Verifier' },
  { value: 'approver', label: 'Approver' }
];

export const bandFilterOptions: Array<{ value: string; label: string }> = [
  { value: 'GREEN', label: 'On Target' },
  { value: 'YELLOW', label: 'Within Range' },
  { value: 'RED', label: 'Off Target' }
];

// ─── Label & Semantic Color Helpers (Zero gray on active lookups) ───────────

export function getDataStateLabel(s: ActualDataState): string {
  const map: Record<ActualDataState, string> = {
    missing: 'Missing',
    provisional: 'Provisional',
    final: 'Final',
    corrected: 'Corrected'
  };
  return map[s] || s;
}

export function getDataStateColor(s: ActualDataState): BadgeColor {
  const map: Record<ActualDataState, BadgeColor> = {
    missing: 'error',
    provisional: 'blue',
    final: 'success',
    corrected: 'purple'
  };
  return map[s] || 'blue';
}

export function getAssuranceLabel(s: ActualAssuranceState): string {
  const map: Record<ActualAssuranceState, string> = {
    not_required: 'Not Required',
    pending: 'Pending',
    in_progress: 'In Progress',
    accepted: 'Accepted',
    returned: 'Returned',
    rejected: 'Rejected'
  };
  return map[s] || s;
}

export function getAssuranceColor(s: ActualAssuranceState): BadgeColor {
  const map: Record<ActualAssuranceState, BadgeColor> = {
    not_required: 'indigo',
    pending: 'warning',
    in_progress: 'blue',
    accepted: 'success',
    returned: 'warning',
    rejected: 'error'
  };
  return map[s] || 'blue';
}

export function getSourceLabel(src: ActualSourceType): string {
  const map: Record<ActualSourceType, string> = {
    Manual: 'Manual',
    KpiValue: 'KPI Feed',
    PerformanceSurvey: 'Survey',
    ScorecardActivityTarget: 'Activity'
  };
  return map[src] || src;
}

export function getSignoffRoleLabel(role: MeasureSignoffRole): string {
  const map: Record<MeasureSignoffRole, string> = {
    validator: 'Validator',
    verifier: 'Verifier',
    approver: 'Approver'
  };
  return map[role] || role;
}

export function getSignoffDecisionLabel(d: MeasureSignoffDecision): string {
  const map: Record<MeasureSignoffDecision, string> = {
    pending: 'Pending',
    validated: 'Validated',
    verified: 'Verified',
    approved: 'Approved',
    returned: 'Returned',
    rejected: 'Rejected'
  };
  return map[d] || d;
}

export function getSignoffDecisionColor(d: MeasureSignoffDecision): BadgeColor {
  const map: Record<MeasureSignoffDecision, BadgeColor> = {
    pending: 'warning',
    validated: 'success',
    verified: 'success',
    approved: 'success',
    returned: 'warning',
    rejected: 'error'
  };
  return map[d] || 'blue';
}

export function getRoleApprovalDecision(role: MeasureSignoffRole): MeasureSignoffDecision {
  if (role === 'validator') return 'validated';
  if (role === 'verifier') return 'verified';
  return 'approved';
}

export function getStatusBandById(bandId: number | null | undefined): PmsStatusBandRef | null {
  if (!bandId) return null;
  return statusBandsCatalog.find((b) => b.id === bandId) || null;
}

export function computeMeasureAchievementPercent(
  actual: number | null,
  target: number | null,
  polarity: MeasurePolarity
): number | null {
  if (actual === null || target === null || Number.isNaN(actual) || Number.isNaN(target)) {
    return null;
  }
  if (polarity === 'lower_is_better') {
    if (target === 0) return actual === 0 ? 100 : 0;
    if (actual <= 0) return 100;
    return Number(((target / actual) * 100).toFixed(2));
  }
  if (polarity === 'within_range') {
    if (target === 0) return actual === 0 ? 100 : 0;
    const diffRatio = Math.abs(actual - target) / Math.abs(target);
    return Number((Math.max(0, 1 - diffRatio) * 100).toFixed(2));
  }
  if (target === 0) return actual > 0 ? 100 : 0;
  return Number(((actual / target) * 100).toFixed(2));
}

export function resolveStatusBand(
  frameworkId: number,
  achievementPercent: number | null
): PmsStatusBandRef | null {
  if (achievementPercent === null) return null;
  const bands = statusBandsCatalog
    .filter((b) => b.performance_framework_id === frameworkId)
    .sort((a, b) => b.min_achievement_percent - a.min_achievement_percent);
  for (const band of bands) {
    if (achievementPercent >= band.min_achievement_percent) {
      return band;
    }
  }
  return bands[bands.length - 1] || null;
}

export function getFrameworkIdForScorecard(scorecardId: number): number {
  const sc = scorecardsStore.value.find((s) => s.id === scorecardId);
  if (!sc) return 1;
  const period = getPeriodRefById(sc.performance_period_id);
  const fw = period ? getFrameworkById(period.performance_framework_id) : null;
  return fw?.id || 1;
}

export function formatMeasureNumeric(
  value: number | null,
  unit: MeasureUnitType,
  currency?: string | null
): string {
  if (value === null || Number.isNaN(value)) return '—';
  const formatted = Number.isInteger(value)
    ? value.toLocaleString()
    : value.toLocaleString(undefined, { maximumFractionDigits: 2 });
  if (unit === 'percent') return `${formatted}%`;
  if (unit === 'days') return `${formatted} d`;
  if (unit === 'hours') return `${formatted} h`;
  if (unit === 'currency') return `${currency || 'ETB'} ${formatted}`;
  return formatted;
}

export function resolveActualMeasureMeta(record: ScorecardMeasureActualRecord) {
  const measure = scorecardMeasuresStore.value.find((m) => m.id === record.scorecard_measure_id);
  const objective = measure
    ? scorecardObjectivesStore.value.find((o) => o.id === measure.scorecard_objective_id)
    : undefined;
  const scorecard = scorecardsStore.value.find((s) => s.id === record.scorecard_id);
  return {
    measure,
    objective,
    scorecard,
    measureName: measure?.name || 'Measure',
    unit: (measure?.unit || 'number') as MeasureUnitType,
    currency: measure?.currency_id ?? null,
    polarity: (measure?.polarity || 'higher_is_better') as MeasurePolarity,
    collectorName: record.entered_by_employee_id
      ? getEmployeeRefById(record.entered_by_employee_id)?.name || '—'
      : '—'
  };
}

export function generateMeasureActualCode(scorecardId: number): string {
  const sc = scorecardsStore.value.find((s) => s.id === scorecardId);
  const yearTag = sc?.code.includes('FY27') ? 'FY27' : '2018';
  const nextNum = scorecardMeasureActualsStore.value.length + 1;
  return `ACT-${yearTag}-${String(nextNum).padStart(3, '0')}`;
}

export function getActualApprovals(actualId: number): ScorecardMeasureActualApprovalRecord[] {
  return scorecardMeasureActualApprovalsStore.value
    .filter((a) => a.scorecard_measure_actual_id === actualId && a.state === 'active')
    .sort((a, b) => a.order - b.order);
}

// ─── Authoritative Seed Store (ScorecardMeasureActual + Approval) ────────────

export const scorecardMeasureActualsStore = ref<ScorecardMeasureActualRecord[]>([
  {
    id: 1,
    code: 'ACT-2018-001',
    entity_id: 20,
    scorecard_id: 3,
    scorecard_measure_id: 13,
    bucket: 'month',
    bucket_start: '2026-07-08',
    bucket_end: '2026-08-06',
    target_value: 48,
    actual_value: 52,
    achievement_percent: 108.33,
    status_band_id: 1,
    data_state: 'final',
    assurance_state: 'accepted',
    source_type: 'Manual',
    kpi_value_id: null,
    entered_by_employee_id: 204,
    entered_at: '2026-08-07',
    progress_report_id: 512,
    commentary: 'Evening review queue cleared 4 additional new trade licence files.',
    problems: null,
    solutions: null,
    locked_at: '2026-08-10',
    locked_by_employee_id: 201,
    correction_reason: null,
    corrected_by_employee_id: null,
    correction_approved_by_employee_id: null,
    corrected_at: null,
    state: 'active',
    activity_log: [
      { id: 104, actor: 'Girma Bekele', action: 'verified and locked Hamle reading at 52 files.', changed_at: '2026-08-10' },
      { id: 103, actor: 'Tigist Alemu', action: 'validated source registry count against e-licensing log.', changed_at: '2026-08-08' },
      { id: 102, actor: 'Selamawit Kebede', action: 'submitted Hamle reading ACT-2018-001.', changed_at: '2026-08-07' }
    ]
  },
  {
    id: 2,
    code: 'ACT-2018-002',
    entity_id: 20,
    scorecard_id: 3,
    scorecard_measure_id: 12,
    bucket: 'month',
    bucket_start: '2026-08-07',
    bucket_end: '2026-09-05',
    target_value: 5,
    actual_value: 5.8,
    achievement_percent: 86.21,
    status_band_id: 1,
    data_state: 'provisional',
    assurance_state: 'pending',
    source_type: 'Manual',
    kpi_value_id: null,
    entered_by_employee_id: 204,
    entered_at: '2026-09-06',
    progress_report_id: null,
    commentary: 'Two complex partnership filings stretched mean turnaround slightly.',
    problems: 'Document completeness checks took an extra working day.',
    solutions: 'Started pre-screening checklist at reception counter.',
    locked_at: null,
    locked_by_employee_id: null,
    correction_reason: null,
    corrected_by_employee_id: null,
    correction_approved_by_employee_id: null,
    corrected_at: null,
    state: 'active',
    activity_log: [
      { id: 202, actor: 'Selamawit Kebede', action: 'submitted Nehase turnaround reading for validation.', changed_at: '2026-09-06' }
    ]
  },
  {
    id: 3,
    code: 'ACT-2018-003',
    entity_id: 20,
    scorecard_id: 2,
    scorecard_measure_id: 8,
    bucket: 'quarter',
    bucket_start: '2026-07-08',
    bucket_end: '2026-10-10',
    target_value: 640,
    actual_value: 618,
    achievement_percent: 96.56,
    status_band_id: 1,
    data_state: 'provisional',
    assurance_state: 'in_progress',
    source_type: 'ScorecardActivityTarget',
    kpi_value_id: null,
    entered_by_employee_id: 202,
    entered_at: '2026-10-12',
    progress_report_id: 514,
    commentary: 'Q1 unit volume rolled up from Team 1 and Team 2 registries.',
    problems: null,
    solutions: null,
    locked_at: null,
    locked_by_employee_id: null,
    correction_reason: null,
    corrected_by_employee_id: null,
    correction_approved_by_employee_id: null,
    corrected_at: null,
    state: 'active',
    activity_log: [
      { id: 303, actor: 'Yonas Tadesse', action: 'validated Q1 cumulative file register.', changed_at: '2026-10-13' },
      { id: 302, actor: 'Tigist Alemu', action: 'submitted quarterly rollup reading ACT-2018-003.', changed_at: '2026-10-12' }
    ]
  },
  {
    id: 4,
    code: 'ACT-2018-004',
    entity_id: 20,
    scorecard_id: 1,
    scorecard_measure_id: 3,
    bucket: 'month',
    bucket_start: '2026-08-07',
    bucket_end: '2026-09-05',
    target_value: 5,
    actual_value: 6.4,
    achievement_percent: 78.13,
    status_band_id: 2,
    data_state: 'corrected',
    assurance_state: 'accepted',
    source_type: 'Manual',
    kpi_value_id: null,
    entered_by_employee_id: 202,
    entered_at: '2026-09-07',
    progress_report_id: 520,
    commentary: 'Includes corrected e-licensing timestamp export for regional desks.',
    problems: 'Portal downtime delayed batch release on August 21.',
    solutions: 'Issued weekend batch clearance protocol.',
    locked_at: '2026-09-10',
    locked_by_employee_id: 201,
    correction_reason: 'Excluded two cancelled filings mistakenly counted in initial average.',
    corrected_by_employee_id: 202,
    correction_approved_by_employee_id: 201,
    corrected_at: '2026-09-14',
    state: 'active',
    activity_log: [
      { id: 404, actor: 'Tigist Alemu', action: 'corrected locked reading from 6.9 to 6.4 days (authorised by Girma Bekele).', changed_at: '2026-09-14' },
      { id: 403, actor: 'Girma Bekele', action: 'verified and locked monthly turnaround figure.', changed_at: '2026-09-10' }
    ]
  },
  {
    id: 5,
    code: 'ACT-2018-005',
    entity_id: 20,
    scorecard_id: 2,
    scorecard_measure_id: 6,
    bucket: 'month',
    bucket_start: '2026-09-11',
    bucket_end: '2026-10-10',
    target_value: 98,
    actual_value: 92.5,
    achievement_percent: 94.39,
    status_band_id: 1,
    data_state: 'provisional',
    assurance_state: 'returned',
    source_type: 'Manual',
    kpi_value_id: null,
    entered_by_employee_id: 203,
    entered_at: '2026-10-11',
    progress_report_id: null,
    commentary: 'Daily reconciliation percentage across licensing cashiers.',
    problems: 'Bank statement sync delayed twice in Meskerem.',
    solutions: 'Reconcile cash slip register alongside bank feed.',
    locked_at: null,
    locked_by_employee_id: null,
    correction_reason: null,
    corrected_by_employee_id: null,
    correction_approved_by_employee_id: null,
    corrected_at: null,
    state: 'active',
    activity_log: [
      { id: 503, actor: 'Tigist Alemu', action: 'returned reading for missing September 28 cash reconciliation sheet.', changed_at: '2026-10-12' },
      { id: 502, actor: 'Dawit Teshome', action: 'submitted Meskerem reconciliation reading.', changed_at: '2026-10-11' }
    ]
  },
  {
    id: 6,
    code: 'ACT-2018-006',
    entity_id: 20,
    scorecard_id: 1,
    scorecard_measure_id: 1,
    bucket: 'half_year',
    bucket_start: '2026-07-08',
    bucket_end: '2027-01-07',
    target_value: 75,
    actual_value: null,
    achievement_percent: null,
    status_band_id: null,
    data_state: 'missing',
    assurance_state: 'pending',
    source_type: 'PerformanceSurvey',
    kpi_value_id: null,
    entered_by_employee_id: null,
    entered_at: null,
    progress_report_id: null,
    commentary: null,
    problems: null,
    solutions: null,
    locked_at: null,
    locked_by_employee_id: null,
    correction_reason: null,
    corrected_by_employee_id: null,
    correction_approved_by_employee_id: null,
    corrected_at: null,
    state: 'active',
    activity_log: [
      { id: 601, actor: 'System Scheduler', action: 'opened H1 Citizen Satisfaction collection bucket.', changed_at: '2026-12-01' }
    ]
  },
  {
    id: 7,
    code: 'ACT-FY27-007',
    entity_id: 3,
    scorecard_id: 5,
    scorecard_measure_id: 20,
    bucket: 'month',
    bucket_start: '2026-11-01',
    bucket_end: '2026-11-30',
    target_value: 5,
    actual_value: 4.5,
    achievement_percent: 111.11,
    status_band_id: 4,
    data_state: 'final',
    assurance_state: 'not_required',
    source_type: 'KpiValue',
    kpi_value_id: 408,
    entered_by_employee_id: 22,
    entered_at: '2026-12-03',
    progress_report_id: null,
    commentary: 'Auto-ingested from Report KPI #408 after November ledger sign-off.',
    problems: null,
    solutions: null,
    locked_at: null,
    locked_by_employee_id: null,
    correction_reason: null,
    corrected_by_employee_id: null,
    correction_approved_by_employee_id: null,
    corrected_at: null,
    state: 'active',
    activity_log: [
      { id: 701, actor: 'KPI Feeder', action: 'imported November close-days value (4.5 d) from Report KPI #408.', changed_at: '2026-12-03' }
    ]
  }
]);

export const scorecardMeasureActualApprovalsStore = ref<ScorecardMeasureActualApprovalRecord[]>([
  // Actual 1 (Accepted + Locked)
  {
    id: 1,
    scorecard_measure_actual_id: 1,
    measure_accountability_id: 11,
    role: 'validator',
    assigned_employee_id: 202,
    acted_by_employee_id: 202,
    decision: 'validated',
    outcome: 'accepted',
    note: 'Matched e-licensing certificate dispatch register.',
    acted_at: '2026-08-08',
    order: 1,
    state: 'active'
  },
  {
    id: 2,
    scorecard_measure_actual_id: 1,
    measure_accountability_id: 12,
    role: 'verifier',
    assigned_employee_id: 201,
    acted_by_employee_id: 201,
    decision: 'verified',
    outcome: 'accepted',
    note: 'Verified monthly submission totals.',
    acted_at: '2026-08-10',
    order: 2,
    state: 'active'
  },
  // Actual 2 (Pending Validator)
  {
    id: 3,
    scorecard_measure_actual_id: 2,
    measure_accountability_id: 21,
    role: 'validator',
    assigned_employee_id: 202,
    acted_by_employee_id: null,
    decision: 'pending',
    outcome: null,
    note: null,
    acted_at: null,
    order: 1,
    state: 'active'
  },
  {
    id: 4,
    scorecard_measure_actual_id: 2,
    measure_accountability_id: 22,
    role: 'verifier',
    assigned_employee_id: 201,
    acted_by_employee_id: null,
    decision: 'pending',
    outcome: null,
    note: null,
    acted_at: null,
    order: 2,
    state: 'active'
  },
  // Actual 3 (In Progress — Validator done, Verifier pending)
  {
    id: 5,
    scorecard_measure_actual_id: 3,
    measure_accountability_id: 31,
    role: 'validator',
    assigned_employee_id: 207,
    acted_by_employee_id: 207,
    decision: 'validated',
    outcome: 'accepted',
    note: 'Reconciled against signed weekly team sheets.',
    acted_at: '2026-10-13',
    order: 1,
    state: 'active'
  },
  {
    id: 6,
    scorecard_measure_actual_id: 3,
    measure_accountability_id: 32,
    role: 'verifier',
    assigned_employee_id: 201,
    acted_by_employee_id: null,
    decision: 'pending',
    outcome: null,
    note: null,
    acted_at: null,
    order: 2,
    state: 'active'
  },
  // Actual 4 (Corrected + Locked)
  {
    id: 7,
    scorecard_measure_actual_id: 4,
    measure_accountability_id: 41,
    role: 'validator',
    assigned_employee_id: 207,
    acted_by_employee_id: 207,
    decision: 'validated',
    outcome: 'accepted',
    note: 'Verified revised timestamp export.',
    acted_at: '2026-09-09',
    order: 1,
    state: 'active'
  },
  {
    id: 8,
    scorecard_measure_actual_id: 4,
    measure_accountability_id: 42,
    role: 'verifier',
    assigned_employee_id: 201,
    acted_by_employee_id: 201,
    decision: 'verified',
    outcome: 'accepted',
    note: 'Authorised post-lock adjustment for excluded cancellations.',
    acted_at: '2026-09-10',
    order: 2,
    state: 'active'
  },
  // Actual 5 (Returned by Validator)
  {
    id: 9,
    scorecard_measure_actual_id: 5,
    measure_accountability_id: 51,
    role: 'validator',
    assigned_employee_id: 202,
    acted_by_employee_id: 202,
    decision: 'returned',
    outcome: 'returned',
    note: 'Attach September 28 cash reconciliation sheet before resubmitting.',
    acted_at: '2026-10-12',
    order: 1,
    state: 'active'
  },
  // Actual 6 (Missing Reading awaiting entry + sign-off)
  {
    id: 10,
    scorecard_measure_actual_id: 6,
    measure_accountability_id: 61,
    role: 'validator',
    assigned_employee_id: 207,
    acted_by_employee_id: null,
    decision: 'pending',
    outcome: null,
    note: null,
    acted_at: null,
    order: 1,
    state: 'active'
  }
]);
