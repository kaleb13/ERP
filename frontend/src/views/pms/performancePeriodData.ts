import { ref } from 'vue';
import { frameworksStore, trackingDepthOptions, weightModeOptions } from './d1/pmsFrameworkData';
import { strategicPlansStore } from './d1/strategyData';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';

// ═════════════════════════════════════════════════════════════════════════════
// HR SECTION 14.5 — PERFORMANCE PERIODS (`PerformancePeriod` [DIST])
// Authoritative SQL: PMS/hr_pms-v9.sql (lines 1927–1961)
// ═════════════════════════════════════════════════════════════════════════════

export type PerformancePeriodType = 'strategic' | 'annual' | 'half_year' | 'quarter' | 'month';

export type PerformancePeriodState =
  | 'draft'
  | 'planning'
  | 'agreement'
  | 'in_progress'
  | 'evaluation'
  | 'calibration'
  | 'closed';

export interface PmsEntityRef {
  id: number;
  code: string;
  name: string;
  parent_id?: number | null;
  type?: 'entity' | 'branch' | 'outlet';
}

export interface PmsFrameworkRef {
  id: number;
  code: string;
  name: string;
  version: number;
  evaluation_period_type: PerformancePeriodType;
  agreement_due_days: number | null;
  evaluation_due_days: number | null;
  report_accept_note_required: boolean;
  tracking_depth: string;
  weight_mode: string;
  locked_at: string | null;
}

export interface PmsStrategicPlanRef {
  id: number;
  entity_id: number;
  code: string;
  name: string;
  period_start: string;
  period_end: string;
}

export interface PerformancePeriodLogEntry {
  id: number;
  from_state: PerformancePeriodState | null;
  to_state: PerformancePeriodState;
  actor: string;
  note: string;
  changed_at: string;
}

export interface PerformancePeriodRecord {
  id: number;
  code: string;
  name: string;
  entity_id: number;
  performance_framework_id: number;
  parent_id: number | null;
  strategic_plan_id: number | null;
  period_type: PerformancePeriodType;
  period_state: PerformancePeriodState;
  results_announced_at: string | null;
  period_start: string;
  period_end: string;
  planning_due_date: string | null;
  plan_lock_date: string | null;
  agreement_due_date: string | null;
  evaluation_start_date: string | null;
  evaluation_due_date: string | null;
  state: 'active' | 'inactive';
  logs: PerformancePeriodLogEntry[];
}

export const pmsEntitiesCatalog: PmsEntityRef[] = [
  { id: 3, code: 'HLG-HQ', name: 'Haleta Group HQ', parent_id: null, type: 'entity' },
  { id: 31, code: 'HLG-AA', name: 'Addis Ababa Branch', parent_id: 3, type: 'branch' },
  { id: 311, code: 'OUT-HO', name: 'Head Office Outlet', parent_id: 31, type: 'outlet' },
  { id: 312, code: 'OUT-BL', name: 'Bole Outlet', parent_id: 31, type: 'outlet' },
  { id: 313, code: 'OUT-PS', name: 'Piassa Outlet', parent_id: 31, type: 'outlet' },
  { id: 7, code: 'HLG-RET', name: 'Haleta Retail Division', parent_id: 3, type: 'branch' },
  { id: 71, code: 'OUT-HW', name: 'Hawassa Outlet', parent_id: 7, type: 'outlet' },
  { id: 72, code: 'OUT-AD', name: 'Adama Outlet', parent_id: 7, type: 'outlet' },
  { id: 20, code: 'FTB', name: 'Federal Trade Bureau', parent_id: null, type: 'entity' },
  { id: 21, code: 'FTB-CR', name: 'Central Regulatory Branch', parent_id: 20, type: 'branch' },
  { id: 211, code: 'OUT-KR', name: 'Kirkos Service Outlet', parent_id: 21, type: 'outlet' },
  { id: 212, code: 'OUT-AR', name: 'Arada Licensing Outlet', parent_id: 21, type: 'outlet' },
  { id: 22, code: 'FTB-DD', name: 'Dire Dawa Regional Branch', parent_id: 20, type: 'branch' },
  { id: 221, code: 'OUT-DD', name: 'Dire Dawa Trade Outlet', parent_id: 22, type: 'outlet' },
  { id: 30, code: 'LSN', name: 'Lisan Relief', parent_id: null, type: 'entity' },
  { id: 32, code: 'LSN-EF', name: 'East Field Branch', parent_id: 30, type: 'branch' },
  { id: 321, code: 'OUT-JJ', name: 'Jijiga Field Outlet', parent_id: 32, type: 'outlet' }
];

export const pmsFrameworksCatalog = ref<PmsFrameworkRef[]>([
  {
    id: 1,
    code: 'FTB_404',
    name: 'Directive 404 BSC',
    version: 1,
    evaluation_period_type: 'half_year',
    agreement_due_days: 14,
    evaluation_due_days: 15,
    report_accept_note_required: true,
    tracking_depth: 'Day',
    weight_mode: 'Share of Total (100%)',
    locked_at: '2026-07-08'
  },
  {
    id: 2,
    code: 'CORPORATE_BSC',
    name: 'Corporate BSC',
    version: 1,
    evaluation_period_type: 'annual',
    agreement_due_days: 30,
    evaluation_due_days: 20,
    report_accept_note_required: false,
    tracking_depth: 'Month',
    weight_mode: 'Share of Parent (100%)',
    locked_at: '2026-07-08'
  },
  {
    id: 3,
    code: 'RBM_LOGFRAME',
    name: 'Results LogFrame',
    version: 1,
    evaluation_period_type: 'annual',
    agreement_due_days: 21,
    evaluation_due_days: 21,
    report_accept_note_required: false,
    tracking_depth: 'Quarter',
    weight_mode: 'Share of Parent (100%)',
    locked_at: '2026-01-01'
  },
  {
    id: 4,
    code: 'SIMPLE_KPI',
    name: 'Simple KPI',
    version: 1,
    evaluation_period_type: 'annual',
    agreement_due_days: null,
    evaluation_due_days: 15,
    report_accept_note_required: false,
    tracking_depth: 'Month',
    weight_mode: 'Equal Weighting',
    locked_at: null
  }
]);

export const pmsStrategicPlansCatalog: PmsStrategicPlanRef[] = [
  {
    id: 1,
    entity_id: 20,
    code: 'SP-FTB-2026-2031',
    name: 'Trade Modernisation Plan',
    period_start: '2026-07-08',
    period_end: '2031-07-07'
  },
  {
    id: 2,
    entity_id: 3,
    code: 'SP-HLG-2026-2030',
    name: 'Group Growth Strategy',
    period_start: '2026-07-08',
    period_end: '2030-07-07'
  },
  {
    id: 3,
    entity_id: 30,
    code: 'SP-LSN-2026-2028',
    name: 'WASH Strategic Plan',
    period_start: '2026-01-01',
    period_end: '2028-12-31'
  }
];

export const periodTypeOptions: Array<{ value: PerformancePeriodType; label: string }> = [
  { value: 'strategic', label: 'Strategic' },
  { value: 'annual', label: 'Annual' },
  { value: 'half_year', label: 'Half-Year' },
  { value: 'quarter', label: 'Quarter' },
  { value: 'month', label: 'Month' }
];

export const periodStateOptions: Array<{ value: PerformancePeriodState; label: string }> = [
  { value: 'draft', label: 'Draft' },
  { value: 'planning', label: 'Planning' },
  { value: 'agreement', label: 'Agreement' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'evaluation', label: 'Evaluation' },
  { value: 'calibration', label: 'Calibration' },
  { value: 'closed', label: 'Closed' }
];

// Legal transitions for PERFORMANCE_PERIOD_STATE
export const PERIOD_STATE_TRANSITIONS: Record<PerformancePeriodState, PerformancePeriodState[]> = {
  draft: ['planning'],
  planning: ['agreement', 'in_progress'],
  agreement: ['in_progress'],
  in_progress: ['evaluation'],
  evaluation: ['calibration', 'closed'],
  calibration: ['closed'],
  closed: []
};

export function getPeriodTypeLabel(type: PerformancePeriodType): string {
  return periodTypeOptions.find((o) => o.value === type)?.label || type;
}

export function getPeriodTypeBadgeColor(type: PerformancePeriodType): BadgeColor {
  switch (type) {
    case 'strategic':
      return 'purple';
    case 'annual':
      return 'indigo';
    case 'half_year':
      return 'blue';
    case 'quarter':
      return 'primary';
    case 'month':
      return 'success';
  }
}

export function getPeriodStateLabel(state: PerformancePeriodState): string {
  return periodStateOptions.find((o) => o.value === state)?.label || state;
}

export function getPeriodStateBadgeColor(state: PerformancePeriodState): BadgeColor {
  switch (state) {
    case 'draft':
      return 'warning';
    case 'planning':
      return 'blue';
    case 'agreement':
      return 'indigo';
    case 'in_progress':
      return 'primary';
    case 'evaluation':
      return 'purple';
    case 'calibration':
      return 'warning';
    case 'closed':
      return 'success';
  }
}

export function getTransitionActionLabel(target: PerformancePeriodState): string {
  switch (target) {
    case 'planning':
      return 'Open Planning';
    case 'agreement':
      return 'Open Agreements';
    case 'in_progress':
      return 'Start Execution';
    case 'evaluation':
      return 'Open Evaluation';
    case 'calibration':
      return 'Start Calibration';
    case 'closed':
      return 'Close Period';
    default:
      return 'Advance Period';
  }
}

// ─── Frameworks and strategic plans, read from Framework & Setup ─────────────

export interface PeriodFramework extends PmsFrameworkRef {
  uses_perspectives: boolean;
  uses_weights: boolean;
  weight_mode_value: 'share_of_parent' | 'share_of_total';
  weight_total: number;
  uses_capacity_check: boolean;
}

type SharedFramework = (typeof frameworksStore)[number];

function toPeriodFramework(f: SharedFramework): PeriodFramework {
  return {
    id: f.id,
    code: f.code,
    name: f.name,
    version: f.version,
    evaluation_period_type: f.evaluation_period_type_lookup_value_id as PerformancePeriodType,
    agreement_due_days: f.agreement_due_days,
    evaluation_due_days: f.evaluation_due_days,
    report_accept_note_required: f.report_accept_note_required,
    tracking_depth:
      trackingDepthOptions.find((o) => o.value === f.tracking_depth_lookup_value_id)?.label ?? '',
    weight_mode: weightModeOptions.find((o) => o.value === f.weight_mode_lookup_value_id)?.label ?? '',
    locked_at: f.locked_at ? f.locked_at.slice(0, 10) : null,
    uses_perspectives: f.uses_perspectives,
    uses_weights: f.uses_weights,
    weight_mode_value: f.weight_mode_lookup_value_id,
    weight_total: f.weight_total,
    uses_capacity_check: f.uses_capacity_check
  };
}

export function getPeriodFramework(id?: number | null): PeriodFramework {
  return toPeriodFramework(frameworksStore.find((f) => f.id === id) ?? frameworksStore[0]);
}

/** Every framework, for filters. */
export function allPeriodFrameworks(): PeriodFramework[] {
  return frameworksStore.map(toPeriodFramework);
}

/** A new period can only pin a published framework of the platform or its own entity. */
export function selectablePeriodFrameworks(entityId: string, pinnedId?: number | null): PeriodFramework[] {
  return frameworksStore
    .filter(
      (f) =>
        f.id === pinnedId ||
        (f.state === 1 &&
          f.publication_state_lookup_value_id === 'published' &&
          (f.entity_id === null || !entityId || f.entity_id === entityId))
    )
    .map(toPeriodFramework);
}

export function lockFramework(id: number, date: string) {
  const framework = frameworksStore.find((f) => f.id === id);
  if (framework && !framework.locked_at) framework.locked_at = date;
}

export function periodStrategicPlans(): PmsStrategicPlanRef[] {
  return strategicPlansStore.value.map((p) => ({
    id: p.id,
    entity_id: Number(p.entity_id),
    code: p.code,
    name: p.name,
    period_start: p.period_start,
    period_end: p.period_end
  }));
}

export function getPeriodStrategicPlan(id?: number | null): PmsStrategicPlanRef | null {
  return periodStrategicPlans().find((p) => p.id === id) ?? null;
}

export function getEntityById(id?: number | null): PmsEntityRef | null {
  return pmsEntitiesCatalog.find((e) => e.id === id) || null;
}

export function getFrameworkById(id?: number | null): PmsFrameworkRef {
  return pmsFrameworksCatalog.value.find((f) => f.id === id) || pmsFrameworksCatalog.value[0];
}

export function getStrategicPlanById(id?: number | null): PmsStrategicPlanRef | null {
  return pmsStrategicPlansCatalog.find((s) => s.id === id) || null;
}

export function isEvaluationWindow(record: PerformancePeriodRecord): boolean {
  const fw = getPeriodFramework(record.performance_framework_id);
  return record.period_type === fw.evaluation_period_type;
}

export function addDaysIso(isoDate: string, days: number): string {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '';
  const dt = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  dt.setDate(dt.getDate() + days);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** How much of the period's time has passed. It says nothing about how much work is done. */
export function getPeriodTimePassed(
  period: Pick<PerformancePeriodRecord, 'period_start' | 'period_end'>,
  today = new Date().toISOString().slice(0, 10)
): { percent: number; caption: string } {
  const day = (iso: string) => Math.round(Date.parse(iso) / 86_400_000);
  const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;
  const start = day(period.period_start);
  const end = day(period.period_end);
  const now = day(today);
  if (now < start) return { percent: 0, caption: `Starts in ${days(start - now)}` };
  if (now > end) return { percent: 100, caption: 'Ended' };
  const left = end - now;
  return {
    percent: ((now - start + 1) / (end - start + 1)) * 100,
    caption: left ? `${days(left)} left` : 'Last day'
  };
}

export function resolveNextPeriodDeadline(record: PerformancePeriodRecord): {
  label: string;
  date: string | null;
} {
  switch (record.period_state) {
    case 'draft':
    case 'planning':
      return { label: 'Planning Due', date: record.planning_due_date || record.plan_lock_date };
    case 'agreement':
      return { label: 'Agreement Due', date: record.agreement_due_date };
    case 'in_progress':
      return { label: 'Evaluation Opens', date: record.evaluation_start_date || record.period_end };
    case 'evaluation':
    case 'calibration':
      return { label: 'Evaluation Due', date: record.evaluation_due_date };
    case 'closed':
      return { label: 'Closed', date: record.results_announced_at || record.period_end };
  }
}

export const performancePeriodsStore = ref<PerformancePeriodRecord[]>([
  {
    id: 1,
    code: 'PP-2018EC',
    name: 'FY 2026/27 Annual',
    entity_id: 20,
    performance_framework_id: 1,
    parent_id: null,
    strategic_plan_id: null,
    period_type: 'annual',
    period_state: 'in_progress',
    results_announced_at: null,
    period_start: '2026-07-08',
    period_end: '2027-07-07',
    planning_due_date: '2026-07-18',
    plan_lock_date: '2026-07-20',
    agreement_due_date: '2026-07-22',
    evaluation_start_date: '2027-07-08',
    evaluation_due_date: '2027-07-23',
    state: 'active',
    logs: [
      {
        id: 103,
        from_state: 'agreement',
        to_state: 'in_progress',
        actor: 'Girma Bekele',
        note: 'All directorate performance agreements signed and plans locked',
        changed_at: '2026-07-23'
      },
      {
        id: 102,
        from_state: 'planning',
        to_state: 'agreement',
        actor: 'Girma Bekele',
        note: 'Scorecard cascading completed across all work processes',
        changed_at: '2026-07-19'
      },
      {
        id: 101,
        from_state: 'draft',
        to_state: 'planning',
        actor: 'Tigist Alemu',
        note: 'Opened annual budget year planning window under FTB_404 v1',
        changed_at: '2026-07-08'
      }
    ]
  },
  {
    id: 2,
    code: 'PP-2018EC-H1',
    name: 'FY 2026/27 H1',
    entity_id: 20,
    performance_framework_id: 1,
    parent_id: 1,
    strategic_plan_id: null,
    period_type: 'half_year',
    period_state: 'evaluation',
    results_announced_at: null,
    period_start: '2026-07-08',
    period_end: '2027-01-07',
    planning_due_date: '2026-07-18',
    plan_lock_date: '2026-07-20',
    agreement_due_date: '2026-07-22',
    evaluation_start_date: '2027-01-08',
    evaluation_due_date: '2027-01-23',
    state: 'active',
    logs: [
      {
        id: 203,
        from_state: 'in_progress',
        to_state: 'evaluation',
        actor: 'Girma Bekele',
        note: 'Opened H1 half-year evaluation window for all units and staff',
        changed_at: '2026-12-10'
      },
      {
        id: 202,
        from_state: 'agreement',
        to_state: 'in_progress',
        actor: 'Tigist Alemu',
        note: 'Individual H1 agreements completed',
        changed_at: '2026-07-23'
      },
      {
        id: 201,
        from_state: 'draft',
        to_state: 'planning',
        actor: 'Tigist Alemu',
        note: 'Initialized H1 evaluation period under PP-2018EC',
        changed_at: '2026-07-08'
      }
    ]
  },
  {
    id: 3,
    code: 'PP-2018EC-H2',
    name: 'FY 2026/27 H2',
    entity_id: 20,
    performance_framework_id: 1,
    parent_id: 1,
    strategic_plan_id: null,
    period_type: 'half_year',
    period_state: 'draft',
    results_announced_at: null,
    period_start: '2027-01-08',
    period_end: '2027-07-07',
    planning_due_date: '2027-01-18',
    plan_lock_date: '2027-01-20',
    agreement_due_date: '2027-01-22',
    evaluation_start_date: '2027-07-08',
    evaluation_due_date: '2027-07-23',
    state: 'active',
    logs: [
      {
        id: 301,
        from_state: null,
        to_state: 'draft',
        actor: 'Tigist Alemu',
        note: 'Prepared H2 schedule draft under PP-2018EC',
        changed_at: '2026-07-08'
      }
    ]
  },
  {
    id: 4,
    code: 'PP-FY2027',
    name: 'FY 2027 Annual',
    entity_id: 3,
    performance_framework_id: 2,
    parent_id: null,
    strategic_plan_id: null,
    period_type: 'annual',
    period_state: 'agreement',
    results_announced_at: null,
    period_start: '2026-07-08',
    period_end: '2027-07-07',
    planning_due_date: '2026-07-28',
    plan_lock_date: '2026-08-01',
    agreement_due_date: '2026-08-07',
    evaluation_start_date: '2027-07-08',
    evaluation_due_date: '2027-07-28',
    state: 'active',
    logs: [
      {
        id: 402,
        from_state: 'planning',
        to_state: 'agreement',
        actor: 'Marta Tadesse',
        note: 'Corporate scorecards approved; awaiting executive and manager signatures',
        changed_at: '2026-07-29'
      },
      {
        id: 401,
        from_state: 'draft',
        to_state: 'planning',
        actor: 'Marta Tadesse',
        note: 'Opened FY 2027 planning window under CORPORATE_BSC v1',
        changed_at: '2026-07-08'
      }
    ]
  },
  {
    id: 5,
    code: 'PP-2018EC-Q1',
    name: 'FY 2026/27 Q1',
    entity_id: 20,
    performance_framework_id: 1,
    parent_id: 1,
    strategic_plan_id: null,
    period_type: 'quarter',
    period_state: 'closed',
    results_announced_at: '2026-10-20',
    period_start: '2026-07-08',
    period_end: '2026-10-10',
    planning_due_date: '2026-07-15',
    plan_lock_date: '2026-07-18',
    agreement_due_date: '2026-07-22',
    evaluation_start_date: '2026-10-11',
    evaluation_due_date: '2026-10-18',
    state: 'active',
    logs: [
      {
        id: 502,
        from_state: 'evaluation',
        to_state: 'closed',
        actor: 'Girma Bekele',
        note: 'Quarter 1 review completed and results officially announced',
        changed_at: '2026-10-20'
      },
      {
        id: 501,
        from_state: 'draft',
        to_state: 'in_progress',
        actor: 'Tigist Alemu',
        note: 'Activated Q1 monitoring window',
        changed_at: '2026-07-08'
      }
    ]
  },
  {
    id: 6,
    code: 'PP-2026',
    name: '2026 Annual',
    entity_id: 30,
    performance_framework_id: 3,
    parent_id: null,
    strategic_plan_id: null,
    period_type: 'annual',
    period_state: 'calibration',
    results_announced_at: null,
    period_start: '2026-01-01',
    period_end: '2026-12-31',
    planning_due_date: '2026-01-15',
    plan_lock_date: '2026-01-20',
    agreement_due_date: '2026-01-22',
    evaluation_start_date: '2026-12-05',
    evaluation_due_date: '2027-01-21',
    state: 'active',
    logs: [
      {
        id: 602,
        from_state: 'evaluation',
        to_state: 'calibration',
        actor: 'Samuel Getachew',
        note: 'Unit evaluations submitted; calibration committee session opened',
        changed_at: '2026-12-09'
      },
      {
        id: 601,
        from_state: 'draft',
        to_state: 'in_progress',
        actor: 'Samuel Getachew',
        note: 'Opened 2026 LogFrame annual execution window',
        changed_at: '2026-01-22'
      }
    ]
  }
]);

export function generatePerformancePeriodCode(
  entityId: number,
  type: PerformancePeriodType,
  periodStart: string
): string {
  const year = periodStart ? periodStart.slice(0, 4) : String(new Date().getFullYear());
  const entity = getEntityById(entityId);
  const prefix = entity ? `PP-${entity.code}-${year}` : `PP-${year}`;
  const typeTag =
    type === 'strategic'
      ? '-STR'
      : type === 'annual'
      ? ''
      : type === 'half_year'
      ? '-H'
      : type === 'quarter'
      ? '-Q'
      : '-M';
  // Codes are unique per entity, so keep counting until one is free.
  const taken = new Set(
    performancePeriodsStore.value.filter((p) => p.entity_id === entityId).map((p) => p.code)
  );
  let seq = 1;
  let candidate = type === 'annual' ? prefix : `${prefix}${typeTag}${seq}`;
  while (taken.has(candidate)) {
    seq += 1;
    candidate = type === 'annual' ? `${prefix}-${seq}` : `${prefix}${typeTag}${seq}`;
  }
  return candidate;
}

export function transitionPerformancePeriodState(params: {
  periodId: number;
  toState: PerformancePeriodState;
  note: string;
  actor?: string;
}): { ok: boolean; message: string } {
  const record = performancePeriodsStore.value.find((p) => p.id === params.periodId);
  if (!record) return { ok: false, message: 'Performance period not found.' };
  if (record.state !== 'active') {
    return { ok: false, message: 'Inactive periods cannot change workflow status.' };
  }

  const allowed = PERIOD_STATE_TRANSITIONS[record.period_state] || [];
  if (!allowed.includes(params.toState)) {
    return {
      ok: false,
      message: `Cannot move directly from ${getPeriodStateLabel(record.period_state)} to ${getPeriodStateLabel(params.toState)}.`
    };
  }

  const prev = record.period_state;
  record.period_state = params.toState;

  // Rule 6: Framework version locks when the first period on it leaves draft
  const fw = getPeriodFramework(record.performance_framework_id);
  if (prev === 'draft' && params.toState !== 'draft' && !fw.locked_at) {
    lockFramework(fw.id, new Date().toISOString().slice(0, 10));
  }

  if (params.toState === 'closed' && !record.results_announced_at) {
    record.results_announced_at = new Date().toISOString().slice(0, 10);
  }

  record.logs.unshift({
    id: Date.now(),
    from_state: prev,
    to_state: params.toState,
    actor: params.actor || 'Marta Tadesse',
    note: params.note.trim() || `Moved period to ${getPeriodStateLabel(params.toState)}`,
    changed_at: new Date().toISOString().slice(0, 10)
  });

  return {
    ok: true,
    message: `${record.code} moved to ${getPeriodStateLabel(params.toState)}.`
  };
}
