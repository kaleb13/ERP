import { ref } from 'vue';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import type { UploadedDocumentFile } from '../../components/common/forms/FormFileUpload.vue';
import { todayIso } from '../../utils/dateFormat';
import { getFrameworkById } from './performancePeriodData';
import {
  accountabilityRoleOptions,
  holderRuleOptions,
  measureAccountabilitiesStore,
  type AccountabilityRole,
  type MeasureAccountabilityRow
} from './d1/measuresData';
import { frequencyBucket, listTargetWindows, windowsOverlap, type TargetWindow } from './targetWindows';
import {
  scorecardsStore,
  scorecardObjectivesStore,
  scorecardMeasuresStore,
  scorecardMeasureTargetsStore,
  pmsCommitteesCatalog,
  pmsJobPositionsCatalog,
  getOrgUnitRefById,
  getEmployeeRefById,
  getPeriodRefById,
  getScorecardMeasures,
  type MeasurePolarity,
  type MeasureUnitType,
  type ScorecardMeasureRecord,
  type ScorecardRecord,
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

export type MeasureSignoffRole = AccountabilityRole;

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
  /** Named holder; null when a position, unit or committee signs. */
  assigned_employee_id: number | null;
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
  return accountabilityRoleOptions.find((o) => o.value === role)?.label || role;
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
  polarity: MeasurePolarity,
  range?: { min?: number | null; max?: number | null }
): number | null {
  if (polarity === 'within_range' && actual !== null && range && (range.min ?? range.max) != null) {
    const bound = range.min != null && actual < range.min ? range.min : range.max != null && actual > range.max ? range.max : null;
    if (bound === null) return 100;
    if (bound === 0) return 0;
    return Number((Math.max(0, 1 - Math.abs(actual - bound) / Math.abs(bound)) * 100).toFixed(2));
  }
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

export function formatAchievement(percent: number | null | undefined): string {
  return percent == null ? '—' : `${Math.round(percent)}%`;
}

/** Puts the unit people type in beside the label: `Result (%)`, `Result (days)`. A plain count needs none. */
export function withUnit(label: string, unit?: MeasureUnitType, currency?: string | null): string {
  if (unit === 'percent') return `${label} (%)`;
  if (unit === 'currency') return `${label} (${currency || 'ETB'})`;
  return unit && ['days', 'hours', 'ratio', 'index', 'rating'].includes(unit) ? `${label} (${unit})` : label;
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

// ─── What the system fills on a reading ──────────────────────────────────────

/** Scorecards whose measures take readings: agreed or running, not drafts or closed ones. */
export const readingScorecardStates = ['approved', 'agreed', 'locked', 'in_progress'];

/** Core DocumentAttachment rows of a result. */
export const actualEvidenceStore = ref<Record<number, UploadedDocumentFile[]>>(
  Object.fromEntries(
    ([
      [1, 'Licence Dispatch Register.pdf', 'Selamawit Kebede', '2026-08-07'],
      [2, 'Nehase Turnaround Log.xlsx', 'Selamawit Kebede', '2026-09-06'],
      [3, 'Quarter File Register.pdf', 'Tigist Alemu', '2026-10-12'],
      [4, 'E-Licensing Export.xlsx', 'Tigist Alemu', '2026-09-07'],
      [7, 'November Ledger Close.pdf', 'Rahel Desta', '2026-12-03']
    ] as Array<[number, string, string, string]>).map(([id, file_name, uploaded_by, uploaded_at]) => [
      id,
      [
        {
          id,
          file_name,
          file_size: 184000,
          mime_type: file_name.endsWith('.pdf')
            ? 'application/pdf'
            : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          uploaded_by,
          uploaded_at,
          status: 'success'
        }
      ]
    ])
  )
);

type SignoffRule = Omit<MeasureAccountabilityRow, 'measure_id'>;

const placementRule = (
  id: number,
  scorecardMeasureId: number,
  role: AccountabilityRole,
  employeeId: number,
  order: number,
  effective_from = '2026-07-08'
): SignoffRule & { scorecard_measure_id: number } => ({
  id,
  scorecard_measure_id: scorecardMeasureId,
  role,
  employee_id: employeeId,
  job_position_id: null,
  organization_unit_id: null,
  committee_id: null,
  holder_rule: null,
  holder_scorecard_level_id: null,
  requires_signoff: true,
  order,
  is_required: true,
  effective_from,
  effective_to: null,
  state: 'active'
});

/** MeasureAccountability rows set on a placed measure; each replaces the measure's own row for that role. */
export const placementAccountabilitiesStore = ref([
  placementRule(11, 13, 'validator', 202, 3),
  placementRule(12, 13, 'verifier', 201, 4),
  placementRule(21, 12, 'validator', 202, 3),
  placementRule(22, 12, 'verifier', 201, 4),
  placementRule(31, 8, 'validator', 207, 3),
  placementRule(32, 8, 'verifier', 201, 4),
  placementRule(41, 3, 'validator', 207, 3),
  placementRule(42, 3, 'verifier', 201, 4),
  placementRule(51, 6, 'validator', 202, 3),
  placementRule(61, 1, 'validator', 207, 3)
]);

/** The people who must sign a result of this measure, in order. */
export function getSignoffRules(measure: Pick<ScorecardMeasureRecord, 'id' | 'measure_id'>): SignoffRule[] {
  const today = todayIso();
  const current = (r: SignoffRule) =>
    r.state === 'active' && r.effective_from <= today && (!r.effective_to || r.effective_to >= today);
  const placed = placementAccountabilitiesStore.value.filter(
    (r) => r.scorecard_measure_id === measure.id && current(r)
  );
  const shared = measureAccountabilitiesStore.value.filter(
    (r) =>
      measure.measure_id !== null &&
      r.measure_id === measure.measure_id &&
      current(r) &&
      !placed.some((p) => p.role === r.role)
  );
  return [...placed, ...shared].filter((r) => r.requires_signoff).sort((a, b) => a.order - b.order);
}

/** `Signed By` on a scorecard's measure: the measure's own signers apply. */
export const MEASURE_SIGNERS = 'measure';

const placedRules = (scorecardMeasureId: number | null) =>
  placementAccountabilitiesStore.value
    .filter((r) => r.scorecard_measure_id === scorecardMeasureId && r.state === 'active')
    .sort((a, b) => a.order - b.order);

/** Names of the people the Measures page sets for a measure, or an empty text. */
export function sharedSigners(measureId: number | null): string {
  return measureId === null
    ? ''
    : getSignoffRules({ id: -1, measure_id: measureId }).map(getSignoffHolder).join(', ');
}

/** The `Signed By` value of a placed measure: who signs last here, else the measure's own signers. */
export function getPlacedSigner(measure: Pick<ScorecardMeasureRecord, 'id' | 'measure_id'>): string {
  const last = placedRules(measure.id).at(-1);
  if (last) return String(last.employee_id);
  return sharedSigners(measure.measure_id) ? MEASURE_SIGNERS : '';
}

/**
 * Saves `Signed By`. `fromId` is the placed measure it was loaded from: the same one when editing,
 * the older version's when revising. Anyone set to sign before this person stays.
 */
export function savePlacedSigner(fromId: number | null, toId: number, signer: string) {
  const before = placedRules(fromId);
  const others = placementAccountabilitiesStore.value.filter((r) => r.scorecard_measure_id !== toId);
  const nextId = () => Math.max(0, ...placementAccountabilitiesStore.value.map((r) => r.id)) + 1;
  if (!signer || signer === MEASURE_SIGNERS) {
    placementAccountabilitiesStore.value = others;
    return;
  }
  const last = before.at(-1);
  const kept = last
    ? before.map((r) => ({ ...r, employee_id: r === last ? Number(signer) : r.employee_id }))
    : [placementRule(0, toId, 'verifier', Number(signer), 4, todayIso())];
  const firstId = nextId();
  placementAccountabilitiesStore.value = [
    ...others,
    ...kept.map((r, i) => ({
      ...r,
      id: fromId === toId && last ? r.id : firstId + i,
      scorecard_measure_id: toId
    }))
  ];
}

export function getSignoffHolder(rule: SignoffRule): string {
  return (
    getEmployeeRefById(rule.employee_id)?.name ||
    pmsJobPositionsCatalog.find((p) => p.id === rule.job_position_id)?.name ||
    getOrgUnitRefById(rule.organization_unit_id)?.name ||
    pmsCommitteesCatalog.find((c) => c.id === rule.committee_id)?.name ||
    holderRuleOptions.find((o) => o.value === rule.holder_rule)?.label ||
    '—'
  );
}

/** Who signed the step, else who should. */
export function getSignoffStepHolder(step: ScorecardMeasureActualApprovalRecord): string {
  const named = getEmployeeRefById(step.acted_by_employee_id ?? step.assigned_employee_id);
  if (named) return named.name;
  const rule = [...placementAccountabilitiesStore.value, ...measureAccountabilitiesStore.value].find(
    (r) => r.id === step.measure_accountability_id
  );
  return rule ? getSignoffHolder(rule) : '—';
}

/** Raises a fresh sign-off chain, so nobody's earlier signature covers a new number. */
export function startSignoff(actual: ScorecardMeasureActualRecord) {
  const measure = scorecardMeasuresStore.value.find((m) => m.id === actual.scorecard_measure_id);
  const rules = measure ? getSignoffRules(measure) : [];
  const others = scorecardMeasureActualApprovalsStore.value.filter(
    (a) => a.scorecard_measure_actual_id !== actual.id
  );
  const firstId = Math.max(0, ...scorecardMeasureActualApprovalsStore.value.map((a) => a.id)) + 1;
  scorecardMeasureActualApprovalsStore.value = [
    ...others,
    ...rules.map((rule, i) => ({
      id: firstId + i,
      scorecard_measure_actual_id: actual.id,
      measure_accountability_id: rule.id,
      role: rule.role,
      assigned_employee_id: rule.employee_id,
      acted_by_employee_id: null,
      decision: 'pending' as const,
      outcome: null,
      note: null,
      acted_at: null,
      order: rule.order,
      state: 'active' as const
    }))
  ];
  actual.data_state = rules.length > 0 ? 'provisional' : 'final';
  actual.assurance_state = rules.length > 0 ? 'pending' : 'not_required';
}

const isAdditive = (m: ScorecardMeasureRecord) =>
  m.aggregation ? m.aggregation === 'sum' : m.unit === 'number' || m.unit === 'currency';

/** The target these dates are compared with; null when the scorecard sets none for them. */
export function getReadingTarget(measure: ScorecardMeasureRecord, window: TargetWindow): number | null {
  const bucket = frequencyBucket[measure.frequency];
  const covering = scorecardMeasureTargetsStore.value.filter(
    (t) =>
      t.scorecard_measure_id === measure.id &&
      windowsOverlap(window, { start: t.bucket_start, end: t.bucket_end })
  );
  const own = covering.find((t) => t.bucket === bucket);
  if (own) return own.target_value;
  // A yearly count says nothing about one month; an average or a percentage holds for any dates
  if (isAdditive(measure) && measure.target_value !== 0) return null;
  return covering[0]?.target_value ?? measure.target_value;
}

/** Result dates that have started and have no result yet, latest first. */
export function listOpenReadingWindows(measure: ScorecardMeasureRecord, period: TargetWindow): TargetWindow[] {
  const bucket = frequencyBucket[measure.frequency];
  const read = scorecardMeasureActualsStore.value.filter(
    (r) => r.scorecard_measure_id === measure.id && r.bucket === bucket
  );
  const today = todayIso();
  return listTargetWindows(bucket, period)
    .filter((w) => w.start <= today)
    .filter((w) => !read.some((r) => windowsOverlap(w, { start: r.bucket_start, end: r.bucket_end })))
    .reverse();
}

export interface ReadingDates extends TargetWindow {
  /** Set when a row for these dates exists but has no number yet. */
  record: ScorecardMeasureActualRecord | null;
}

/** Every date still waiting for a number, oldest first. */
export function listDatesToEnter(measure: ScorecardMeasureRecord, period: TargetWindow): ReadingDates[] {
  const empty = scorecardMeasureActualsStore.value.filter(
    (r) => r.scorecard_measure_id === measure.id && r.state === 'active' && r.actual_value === null && !r.locked_at
  );
  return [
    ...listOpenReadingWindows(measure, period).map((w) => ({ start: w.start, end: w.end, record: null })),
    ...empty.map((r) => ({ start: r.bucket_start, end: r.bucket_end, record: r }))
  ].sort((a, b) => a.start.localeCompare(b.start));
}

export interface ResultToEnter extends ReadingDates {
  key: string;
  scorecard: ScorecardRecord;
  measure: ScorecardMeasureRecord;
  period: TargetWindow;
  /** These dates have ended without a number. */
  late: boolean;
}

/** Every result someone still has to enter, on all scorecards in use: the longest overdue first. */
export function listResultsToEnter(): ResultToEnter[] {
  const today = todayIso();
  return scorecardsStore.value
    .filter((s) => s.state === 'active' && readingScorecardStates.includes(s.scorecard_state))
    .flatMap((scorecard) => {
      const p = getPeriodRefById(scorecard.performance_period_id);
      if (!p) return [];
      const period = { start: p.period_start, end: p.period_end };
      const measures = getScorecardMeasures(scorecard.id);
      // A composite adds up from its components and takes no results itself
      return measures
        .filter((m) => !measures.some((part) => part.component_of_id === m.id))
        .flatMap((measure) =>
          listDatesToEnter(measure, period).map((dates) => ({
            ...dates,
            key: `${measure.id}|${dates.start}`,
            scorecard,
            measure,
            period,
            late: dates.end < today
          }))
        );
    })
    .sort((a, b) => a.end.localeCompare(b.end));
}

/** The sign-off step a result is waiting on now. */
export function getWaitingStep(actualId: number): ScorecardMeasureActualApprovalRecord | null {
  return getActualApprovals(actualId).find((a) => a.decision === 'pending') ?? null;
}

/** Achievement and band of a number, before it is saved. */
export function previewReading(
  measure: ScorecardMeasureRecord,
  scorecardId: number,
  target: number | null,
  actual: number
) {
  const percent = computeMeasureAchievementPercent(actual, target, measure.polarity, {
    min: measure.range_min,
    max: measure.range_max
  });
  const band = percent === null ? null : resolveStatusBand(getFrameworkIdForScorecard(scorecardId), percent);
  return { percent, band };
}

export interface ReadingInput {
  /** The row being filled or changed; null for new dates. */
  record: ScorecardMeasureActualRecord | null;
  scorecardId: number;
  measure: ScorecardMeasureRecord;
  dates: TargetWindow;
  actual: number;
  commentary: string | null;
  problems: string | null;
  solutions: string | null;
  evidence: UploadedDocumentFile[];
  employeeId: number;
}

/** Stores a result and raises its sign-off. Used by the form and by the scorecard's Progress tab. */
export function enterReading(input: ReadingInput): ScorecardMeasureActualRecord {
  const { record, measure, scorecardId, dates } = input;
  const target = record ? record.target_value : getReadingTarget(measure, dates);
  const { percent, band } = previewReading(measure, scorecardId, target, input.actual);
  const reading = {
    actual_value: input.actual,
    achievement_percent: percent,
    status_band_id: band?.id ?? null,
    entered_by_employee_id: input.employeeId,
    entered_at: todayIso(),
    commentary: input.commentary,
    problems: input.problems,
    solutions: input.solutions
  };
  const entry = (action: string) => ({
    id: Date.now(),
    actor: getEmployeeRefById(input.employeeId)?.name || 'Collector',
    action,
    changed_at: todayIso()
  });

  if (record) {
    const before = record.actual_value;
    Object.assign(record, reading);
    record.activity_log.unshift(
      entry(`changed ${record.code} from ${before ?? 'no result'} to ${input.actual}.`)
    );
  } else {
    const code = generateMeasureActualCode(scorecardId);
    scorecardMeasureActualsStore.value.unshift({
      id: Math.max(0, ...scorecardMeasureActualsStore.value.map((r) => r.id)) + 1,
      code,
      entity_id: scorecardsStore.value.find((s) => s.id === scorecardId)!.entity_id,
      scorecard_id: scorecardId,
      scorecard_measure_id: measure.id,
      bucket: frequencyBucket[measure.frequency],
      bucket_start: dates.start,
      bucket_end: dates.end,
      target_value: target,
      data_state: 'provisional',
      assurance_state: 'pending',
      source_type: 'Manual',
      kpi_value_id: null,
      progress_report_id: null,
      locked_at: null,
      locked_by_employee_id: null,
      correction_reason: null,
      corrected_by_employee_id: null,
      correction_approved_by_employee_id: null,
      corrected_at: null,
      state: 'active',
      ...reading,
      activity_log: [entry(`entered ${code} at ${input.actual}.`)]
    });
  }
  const saved = record ?? scorecardMeasureActualsStore.value[0];
  actualEvidenceStore.value[saved.id] = [...input.evidence];
  startSignoff(saved);
  return saved;
}

/** Why the result cannot be sent yet, or an empty text. */
export function evidenceBlocker(measure: ScorecardMeasureRecord | null | undefined, files: UploadedDocumentFile[]): string {
  return measure?.requires_evidence && files.length === 0 ? 'Attach the evidence for this result.' : '';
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
      { id: 104, actor: 'Girma Bekele', action: 'verified and locked Hamle result at 52 files.', changed_at: '2026-08-10' },
      { id: 103, actor: 'Tigist Alemu', action: 'validated source registry count against e-licensing log.', changed_at: '2026-08-08' },
      { id: 102, actor: 'Selamawit Kebede', action: 'submitted Hamle result ACT-2018-001.', changed_at: '2026-08-07' }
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
      { id: 202, actor: 'Selamawit Kebede', action: 'submitted Nehase turnaround result for validation.', changed_at: '2026-09-06' }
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
      { id: 302, actor: 'Tigist Alemu', action: 'submitted quarterly rollup result ACT-2018-003.', changed_at: '2026-10-12' }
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
      { id: 404, actor: 'Tigist Alemu', action: 'corrected locked result from 6.9 to 6.4 days (authorised by Girma Bekele).', changed_at: '2026-09-14' },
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
      { id: 503, actor: 'Tigist Alemu', action: 'returned result for missing September 28 cash reconciliation sheet.', changed_at: '2026-10-12' },
      { id: 502, actor: 'Dawit Teshome', action: 'submitted Meskerem reconciliation result.', changed_at: '2026-10-11' }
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
  // Actual 6 (Missing Result awaiting entry + sign-off)
  {
    id: 11,
    scorecard_measure_actual_id: 6,
    measure_accountability_id: 4,
    role: 'verifier',
    assigned_employee_id: 201,
    acted_by_employee_id: null,
    decision: 'pending',
    outcome: null,
    note: null,
    acted_at: null,
    order: 4,
    state: 'active'
  },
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
