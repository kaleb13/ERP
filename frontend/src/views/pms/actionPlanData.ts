import { ref } from 'vue';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import {
  scorecardsStore,
  scorecardObjectivesStore,
  scorecardMeasuresStore,
  scorecardObjectiveLinksStore,
  getPeriodRefById,
  pmsInitiativesCatalog,
  pmsEmployeesCatalog,
  pmsJobPositionsCatalog,
  pmsOrgUnitsCatalog,
  pmsCommitteesCatalog,
  getEmployeeRefById,
  getOrgUnitRefById,
  type MeasureUnitType,
  type MeasurePolarity,
  type MeasureScoringMethod,
  type ScorecardRecord,
  type TargetBucket
} from './scorecardData';
import { frameworksStore } from './d1/pmsFrameworkData';
import { computeMeasureAchievementPercent, getFrameworkIdForScorecard } from './measureActualData';
import { bucketFitsPeriod, type TargetWindow } from './targetWindows';
import type { UploadedDocumentFile } from '../../components/common/forms/FormFileUpload.vue';

// ═════════════════════════════════════════════════════════════════════════════
// HR SECTION 14.6 — ACTION PLANS (3 SQL TABLES)
// Authoritative SQL: PMS/hr_pms-v9.sql (lines 2500–2617)
// Tables: ScorecardActivity [LINE], ScorecardActivityAssignment [LINE],
//   ScorecardActivityTarget [LINE]
// ═════════════════════════════════════════════════════════════════════════════

export type ActivityGroupType = 'objective' | 'initiative' | 'learning_growth';

export type ActivityState =
  | 'planned'
  | 'in_progress'
  | 'done'
  | 'delayed'
  | 'dropped'
  | 'carried_over';

export type ActivityRoleType =
  | 'responsible'
  | 'accountable'
  | 'consulted'
  | 'informed'
  | 'support';

export interface ActivityLogRecord {
  id: number;
  category: 'lifecycle' | 'bucket' | 'correction';
  actor: string;
  action: string;
  changed_at: string;
}

export interface ScorecardActivityRecord {
  id: number;
  name: string;
  entity_id: number;
  scorecard_id: number;
  scorecard_objective_id: number | null;
  activity_group: ActivityGroupType;
  remark: string | null;
  /** The improvement plan action it scores; learning activities only. */
  performance_improvement_plan_action_id?: number | null;
  scorecard_measure_id: number | null;
  strategic_initiative_id: number | null;
  parent_id: number | null;
  parent_scorecard_activity_id: number | null;
  unit: MeasureUnitType | null;
  polarity: MeasurePolarity | null;
  scoring_method: MeasureScoringMethod | null;
  weight_percent: number | null;
  target_value: number | null;
  responsible_employee_id: number | null;
  job_position_id: number | null;
  carried_from_activity_id: number | null;
  carry_reason: string | null;
  means_of_verification: string | null;
  /** Survey or checklist that proves it. */
  collection_criteria_set_id?: number | null;
  requires_evidence: boolean;
  is_continuous: boolean;
  start_date: string | null;
  due_date: string | null;
  activity_state: ActivityState;
  order: number;
  state: 'active' | 'inactive';
  logs: ActivityLogRecord[];
}

export interface ScorecardActivityAssignmentRecord {
  id: number;
  entity_id: number;
  scorecard_activity_id: number;
  role: ActivityRoleType;
  employee_id: number | null;
  job_position_id: number | null;
  organization_unit_id: number | null;
  committee_id: number | null;
  note: string | null;
  order: number;
  state: 'active' | 'inactive';
}

export interface ScorecardActivityTargetRecord {
  id: number;
  entity_id: number;
  scorecard_activity_id: number;
  bucket: TargetBucket;
  bucket_start: string;
  bucket_end: string;
  target_value: number | null;
  actual_value: number | null;
  achievement_percent: number | null;
  problems: string | null;
  solutions: string | null;
  reported_at: string | null;
  reported_by_employee_id: number | null;
  progress_report_id: number | null;
  locked_at: string | null;
  locked_by_employee_id: number | null;
  correction_reason: string | null;
  corrected_by_employee_id: number | null;
  correction_approved_by_employee_id: number | null;
  corrected_at: string | null;
  state: 'active' | 'inactive';
}

// ─── Options & Semantic Badge Helpers ────────────────────────────────────────

export const activityGroupOptions: Array<{ value: ActivityGroupType; label: string }> = [
  { value: 'objective', label: 'Objective' },
  { value: 'initiative', label: 'Initiative' },
  { value: 'learning_growth', label: 'Learning' }
];

export const activityStateOptions: Array<{ value: ActivityState; label: string }> = [
  { value: 'planned', label: 'Planned' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'done', label: 'Done' },
  { value: 'delayed', label: 'Delayed' },
  { value: 'dropped', label: 'Dropped' },
  { value: 'carried_over', label: 'Carried Over' }
];

export const activityRoleOptions: Array<{ value: ActivityRoleType; label: string }> = [
  { value: 'responsible', label: 'Responsible' },
  { value: 'accountable', label: 'Accountable' },
  { value: 'consulted', label: 'Consulted' },
  { value: 'informed', label: 'Informed' },
  { value: 'support', label: 'Support' }
];

export const activityBucketOptions: Array<{ value: TargetBucket; label: string }> = [
  { value: 'quarter', label: 'Quarter' },
  { value: 'month', label: 'Month' },
  { value: 'week', label: 'Week' },
  { value: 'day', label: 'Day' }
];

export function getActivityGroupLabel(g: ActivityGroupType): string {
  return activityGroupOptions.find((o) => o.value === g)?.label || g;
}

export function getActivityGroupColor(g: ActivityGroupType): BadgeColor {
  if (g === 'objective') return 'primary';
  if (g === 'initiative') return 'indigo';
  return 'purple';
}

export function getActivityStateLabel(s: ActivityState): string {
  return activityStateOptions.find((o) => o.value === s)?.label || s;
}

export function getActivityStateColor(s: ActivityState): BadgeColor {
  switch (s) {
    case 'planned':
      return 'blue';
    case 'in_progress':
      return 'primary';
    case 'done':
      return 'success';
    case 'delayed':
      return 'warning';
    case 'dropped':
      return 'error';
    case 'carried_over':
      return 'indigo';
  }
}

export function getActivityRoleLabel(r: ActivityRoleType): string {
  return activityRoleOptions.find((o) => o.value === r)?.label || r;
}

export function getActivityRoleColor(r: ActivityRoleType): BadgeColor {
  switch (r) {
    case 'responsible':
      return 'primary';
    case 'accountable':
      return 'indigo';
    case 'consulted':
      return 'blue';
    case 'informed':
      return 'purple';
    case 'support':
      return 'success';
  }
}

export function getBucketLabel(b: TargetBucket): string {
  const map: Record<TargetBucket, string> = {
    year: 'Annual',
    half_year: 'Half-Year',
    quarter: 'Quarter',
    month: 'Month',
    half_month: 'Half-Month',
    week: 'Week',
    day: 'Day'
  };
  return map[b] || b;
}

export function resolveActivityAnchorDisplay(act: ScorecardActivityRecord): {
  code: string;
  title: string;
} {
  // An initiative activity may also name the objective it serves
  if (act.scorecard_objective_id && !(act.activity_group === 'initiative' && act.strategic_initiative_id)) {
    const obj = scorecardObjectivesStore.value.find(
      (o) => o.id === act.scorecard_objective_id
    );
    if (obj) return { code: obj.code, title: obj.name };
  }
  if (act.strategic_initiative_id) {
    const ini = pmsInitiativesCatalog.find((i) => i.id === act.strategic_initiative_id);
    if (ini) return { code: ini.code, title: ini.name };
  }
  return { code: 'LRN', title: 'Skill Development' };
}

/** Scorecards that can still take activities. */
export const plannableScorecards = (): ScorecardRecord[] =>
  scorecardsStore.value.filter(
    (s) => s.state === 'active' && !['cancelled', 'closed', 'evaluated'].includes(s.scorecard_state)
  );

export const countActivities = (scorecardId: number): number =>
  scorecardActivitiesStore.value.filter((a) => a.scorecard_id === scorecardId && a.state === 'active').length;

export function resolveActivityOwnerLabel(act: ScorecardActivityRecord): string {
  if (act.responsible_employee_id) {
    const emp = getEmployeeRefById(act.responsible_employee_id);
    if (emp) return emp.name;
  }
  if (act.job_position_id) {
    const pos = pmsJobPositionsCatalog.find((p) => p.id === act.job_position_id);
    if (pos) return pos.name;
  }
  const sc = scorecardsStore.value.find((s) => s.id === act.scorecard_id);
  if (sc?.employee_id) {
    return getEmployeeRefById(sc.employee_id)?.name || 'Scorecard Owner';
  }
  return 'Unassigned';
}

export function resolveAssignmentPartyDisplay(a: ScorecardActivityAssignmentRecord): {
  name: string;
  partyType: string;
  avatar?: string;
} {
  if (a.employee_id) {
    const emp = pmsEmployeesCatalog.find((e) => e.id === a.employee_id);
    return {
      name: emp ? `${emp.name} (${emp.title})` : `Employee #${a.employee_id}`,
      partyType: 'Employee',
      avatar: emp?.avatar
    };
  }
  if (a.job_position_id) {
    const pos = pmsJobPositionsCatalog.find((p) => p.id === a.job_position_id);
    return {
      name: pos ? `${pos.name} (${pos.code})` : `Position #${a.job_position_id}`,
      partyType: 'Position'
    };
  }
  if (a.organization_unit_id) {
    const ou = getOrgUnitRefById(a.organization_unit_id) ||
      pmsOrgUnitsCatalog.find((u) => u.id === a.organization_unit_id);
    return {
      name: ou ? `${ou.name} (${ou.code})` : `Unit #${a.organization_unit_id}`,
      partyType: 'Unit'
    };
  }
  if (a.committee_id) {
    const com = pmsCommitteesCatalog.find((c) => c.id === a.committee_id);
    return {
      name: com ? `${com.name} (${com.code})` : `Committee #${a.committee_id}`,
      partyType: 'Committee'
    };
  }
  return { name: '—', partyType: '—' };
}

export function getActivityAssignments(activityId: number) {
  return scorecardActivityAssignmentsStore.value
    .filter((a) => a.scorecard_activity_id === activityId && a.state === 'active')
    .sort((a, b) => a.order - b.order);
}

export function getActivityTargets(activityId: number) {
  return scorecardActivityTargetsStore.value
    .filter((t) => t.scorecard_activity_id === activityId && t.state === 'active')
    .sort((a, b) => a.bucket_start.localeCompare(b.bucket_start));
}

/** Longest first. */
const BUCKET_ORDER: TargetBucket[] = ['year', 'half_year', 'quarter', 'month', 'half_month', 'week', 'day'];

type BucketRow = Pick<ScorecardActivityTargetRecord, 'id' | 'bucket' | 'bucket_start' | 'bucket_end'>;

/** Rows inside a longer listed row; they are part of it, so a total counts the work once. */
function outerBuckets<T extends BucketRow>(rows: T[]): T[] {
  const rank = (row: T) => BUCKET_ORDER.indexOf(row.bucket);
  return rows.filter(
    (row) =>
      !rows.some(
        (o) => rank(o) < rank(row) && o.bucket_start <= row.bucket_start && o.bucket_end >= row.bucket_end
      )
  );
}

function sumActuals(rows: ScorecardActivityTargetRecord[]): number | null {
  const values = outerBuckets(rows)
    .map((outer) => {
      if (outer.actual_value !== null) return outer.actual_value;
      return sumActuals(
        rows.filter(
          (r) => r.id !== outer.id && r.bucket_start >= outer.bucket_start && r.bucket_end <= outer.bucket_end
        )
      );
    })
    .filter((v): v is number => v !== null);
  return values.length ? Number(values.reduce((sum, v) => sum + v, 0).toFixed(2)) : null;
}

export const getPassedDownActivities = (activityId: number) =>
  scorecardActivitiesStore.value.filter(
    (a) => a.parent_scorecard_activity_id === activityId && a.state === 'active'
  );

/** Null until something is reported. */
export function reportedActual(activityId: number): number | null {
  const own = getActivityTargets(activityId);
  if (own.length) return sumActuals(own);
  const passed = getPassedDownActivities(activityId)
    .map((a) => reportedActual(a.id))
    .filter((v): v is number => v !== null);
  return passed.length ? Number(passed.reduce((sum, v) => sum + v, 0).toFixed(2)) : null;
}

export const computeActivityCumulativeActual = (activityId: number): number => reportedActual(activityId) ?? 0;

export const activityAchievement = (
  actual: number | null,
  target: number | null,
  polarity: MeasurePolarity | null
): number | null =>
  target === null ? null : computeMeasureAchievementPercent(actual, target, polarity ?? 'higher_is_better');

export function computeActivityProgressPercent(act: ScorecardActivityRecord): number | null {
  const percent = activityAchievement(reportedActual(act.id), act.target_value, act.polarity);
  return percent === null ? null : Number(Math.min(150, percent).toFixed(1));
}

/** The work is keyed once by the people doing it, so an activity passed down adds up their results. */
export function rollUpActuals(activityId: number) {
  const activity = scorecardActivitiesStore.value.find((a) => a.id === activityId);
  const parent = scorecardActivitiesStore.value.find((a) => a.id === activity?.parent_scorecard_activity_id);
  if (!parent) return;
  const rows = getPassedDownActivities(parent.id).map((a) => getActivityTargets(a.id));
  getActivityTargets(parent.id)
    .filter((t) => !t.locked_at)
    .forEach((t) => {
      const parts = rows
        .map((list) =>
          sumActuals(list.filter((x) => x.bucket_start >= t.bucket_start && x.bucket_end <= t.bucket_end))
        )
        .filter((v): v is number => v !== null);
      if (!parts.length) return;
      t.actual_value = Number(parts.reduce((sum, v) => sum + v, 0).toFixed(2));
      t.achievement_percent = activityAchievement(t.actual_value, t.target_value, parent.polarity);
    });
  rollUpActuals(parent.id);
}

// ─── Time targets ────────────────────────────────────────────────────────────

export function activityPeriod(scorecardId: number): TargetWindow | null {
  const card = scorecardsStore.value.find((s) => s.id === scorecardId);
  const period = card && getPeriodRefById(card.performance_period_id);
  return period ? { start: period.period_start, end: period.period_end } : null;
}

/** Intervals that fit the period and are no shorter than the framework tracks. */
export function activityBucketsFor(scorecardId: number): Array<{ value: TargetBucket; label: string }> {
  const window = activityPeriod(scorecardId);
  if (!window) return [];
  const depth = frameworksStore.find(
    (f) => f.id === getFrameworkIdForScorecard(scorecardId)
  )?.tracking_depth_lookup_value_id;
  return BUCKET_ORDER.slice(0, BUCKET_ORDER.indexOf(depth ?? 'day') + 1)
    .filter((b) => bucketFitsPeriod(b, window))
    .map((value) => ({ value, label: getBucketLabel(value) }));
}

// ─── Status, evidence and carrying over ──────────────────────────────────────

/** Core DocumentAttachment rows of an activity. */
export const activityEvidenceStore = ref<Record<number, UploadedDocumentFile[]>>({
  3: [
    {
      id: 1,
      file_name: 'Backlog Closure Register.pdf',
      file_size: 248000,
      mime_type: 'application/pdf',
      uploaded_by: 'Tigist Alemu',
      uploaded_at: '2026-09-04',
      status: 'success'
    }
  ]
});

export const doneBlocker = (act: ScorecardActivityRecord): string =>
  act.requires_evidence && !activityEvidenceStore.value[act.id]?.length
    ? 'Attach the evidence first. This activity needs it before it is Done.'
    : '';

/** Returns why the change is refused, or an empty text once it is made. */
export function changeActivityState(act: ScorecardActivityRecord, next: ActivityState, reason = ''): string {
  if (next === 'done' && doneBlocker(act)) return doneBlocker(act);
  const from = getActivityStateLabel(act.activity_state);
  act.activity_state = next;
  act.logs.unshift({
    id: Date.now(),
    category: 'lifecycle',
    actor: resolveActivityOwnerLabel(act),
    action: `moved activity from ${from} to ${getActivityStateLabel(next)}${reason.trim() ? ` (${reason.trim()})` : ''}.`,
    changed_at: new Date().toISOString().slice(0, 10)
  });
  return '';
}

const openCard = (s: ScorecardRecord) =>
  s.state === 'active' && !['cancelled', 'closed', 'evaluated'].includes(s.scorecard_state);

/** The same subject's scorecards in a later period. */
export function laterScorecards(act: ScorecardActivityRecord): ScorecardRecord[] {
  const card = scorecardsStore.value.find((s) => s.id === act.scorecard_id);
  const period = activityPeriod(act.scorecard_id);
  if (!card || !period) return [];
  const same = (['entity_id', 'employee_id', 'performance_team_id', 'committee_id', 'strategic_initiative_id'] as const);
  return scorecardsStore.value.filter(
    (s) =>
      openCard(s) &&
      same.every((key) => s[key] === card[key]) &&
      (card.employee_id !== null || s.organization_unit_id === card.organization_unit_id) &&
      (activityPeriod(s.id)?.start ?? '') > period.end
  );
}

/** Unfinished activities of the same subject from an earlier period. */
export const carryableActivities = (scorecardId: number) =>
  scorecardActivitiesStore.value.filter(
    (a) =>
      a.state === 'active' &&
      !['done', 'dropped'].includes(a.activity_state) &&
      laterScorecards(a).some((s) => s.id === scorecardId)
  );

interface CopyOptions {
  scorecard_id: number;
  scorecard_objective_id: number | null;
  target_value: number | null;
}

function copyActivity(act: ScorecardActivityRecord, options: CopyOptions, links: Partial<ScorecardActivityRecord>) {
  const card = scorecardsStore.value.find((s) => s.id === options.scorecard_id)!;
  const id = Math.max(0, ...scorecardActivitiesStore.value.map((a) => a.id)) + 1;
  const copy: ScorecardActivityRecord = {
    ...act,
    ...options,
    id,
    entity_id: card.entity_id,
    scorecard_measure_id: null,
    parent_id: null,
    parent_scorecard_activity_id: null,
    carried_from_activity_id: null,
    carry_reason: null,
    activity_state: 'planned',
    order: scorecardActivitiesStore.value.filter((a) => a.scorecard_id === card.id).length + 1,
    logs: [],
    ...links
  };
  scorecardActivitiesStore.value.push(copy);
  return scorecardActivitiesStore.value[scorecardActivitiesStore.value.length - 1];
}

const nextRowId = (rows: Array<{ id: number }>) => Math.max(0, ...rows.map((r) => r.id)) + 1;

/** Continues an unfinished activity on a later scorecard and closes this one as carried over. */
export function carryOverActivity(act: ScorecardActivityRecord, options: CopyOptions, reason: string) {
  const period = activityPeriod(options.scorecard_id);
  const copy = copyActivity(act, options, {
    carried_from_activity_id: act.id,
    carry_reason: reason.trim(),
    start_date: act.is_continuous ? null : period?.start ?? null,
    due_date: act.is_continuous ? null : period?.end ?? null
  });
  getActivityAssignments(act.id).forEach((a) =>
    scorecardActivityAssignmentsStore.value.push({
      ...a,
      id: nextRowId(scorecardActivityAssignmentsStore.value),
      scorecard_activity_id: copy.id
    })
  );
  changeActivityState(act, 'carried_over', reason);
  return copy;
}

// ─── Passing an activity down ────────────────────────────────────────────────

/** Scorecards directly below this activity's own that do not have it yet. */
export function scorecardsBelow(act: ScorecardActivityRecord): ScorecardRecord[] {
  const taken = new Set(getPassedDownActivities(act.id).map((a) => a.scorecard_id));
  return scorecardsStore.value.filter((s) => s.parent_id === act.scorecard_id && openCard(s) && !taken.has(s.id));
}

/** The objective on a scorecard below that already serves this activity's objective. */
export const linkedObjectiveId = (act: ScorecardActivityRecord, scorecardId: number): number | null =>
  scorecardObjectivesStore.value.find(
    (o) =>
      o.scorecard_id === scorecardId &&
      scorecardObjectiveLinksStore.value.some(
        (l) =>
          l.scorecard_objective_id === o.id && l.parent_scorecard_objective_id === act.scorecard_objective_id
      )
  )?.id ?? null;

export function passActivityDown(act: ScorecardActivityRecord, options: CopyOptions) {
  const card = scorecardsStore.value.find((s) => s.id === options.scorecard_id)!;
  const window = activityPeriod(card.id);
  const copy = copyActivity(act, options, {
    parent_scorecard_activity_id: act.id,
    responsible_employee_id: card.employee_id,
    job_position_id: card.job_position_id,
    start_date: act.start_date && window && act.start_date < window.start ? window.start : act.start_date,
    due_date: act.due_date && window && act.due_date > window.end ? window.end : act.due_date
  });
  if (card.employee_id) {
    scorecardActivityAssignmentsStore.value.push({
      id: nextRowId(scorecardActivityAssignmentsStore.value),
      entity_id: card.entity_id,
      scorecard_activity_id: copy.id,
      role: 'responsible',
      employee_id: card.employee_id,
      job_position_id: null,
      organization_unit_id: null,
      committee_id: null,
      note: null,
      order: 1,
      state: 'active'
    });
  }
  const share = options.target_value !== null && act.target_value ? options.target_value / act.target_value : 1;
  getActivityTargets(act.id)
    .filter((t) => t.actual_value === null && window && t.bucket_start >= window.start && t.bucket_end <= window.end)
    .forEach((t) =>
      scorecardActivityTargetsStore.value.push({
        ...t,
        id: nextRowId(scorecardActivityTargetsStore.value),
        entity_id: card.entity_id,
        scorecard_activity_id: copy.id,
        target_value: t.target_value === null ? null : Number((t.target_value * share).toFixed(2))
      })
    );
  const stamp = new Date().toISOString().slice(0, 10);
  const actor = resolveActivityOwnerLabel(act);
  act.logs.unshift({ id: Date.now(), category: 'lifecycle', actor, action: `passed this activity down to ${card.code}.`, changed_at: stamp });
  copy.logs.unshift({ id: Date.now() + 1, category: 'lifecycle', actor, action: 'passed this activity down from the scorecard above.', changed_at: stamp });
  return copy;
}

/** A named doer's own scorecard gets the activity by itself when it is clear where it goes. */
export function passDownToDoers(act: ScorecardActivityRecord): ScorecardActivityRecord[] {
  const doers = getActivityAssignments(act.id)
    .filter((a) => a.role === 'responsible' && a.employee_id)
    .map((a) => a.employee_id);
  const cards = scorecardsBelow(act).filter((s) => doers.includes(s.employee_id));
  // Several doers share one target, so only the user can say who takes how much
  if (doers.length !== 1 || cards.length !== 1) return [];
  const objective = linkedObjectiveId(act, cards[0].id);
  if (act.activity_group === 'objective' && !objective) return [];
  return [
    passActivityDown(act, {
      scorecard_id: cards[0].id,
      scorecard_objective_id: objective,
      target_value: act.target_value
    })
  ];
}

// ─── Improvement plan actions (owned by the evaluation pages) ────────────────

export const improvementPlanActionsCatalog = [
  { id: 71, plan_code: 'PIP-2018EC-0012', employee_id: 205, entity_id: 20, name: 'Fixed Friday slot and checklist' },
  { id: 72, plan_code: 'PIP-2018EC-0012', employee_id: 205, entity_id: 20, name: 'Customer-handling course' },
  { id: 73, plan_code: 'PIP-2018EC-0013', employee_id: 204, entity_id: 20, name: 'Self-study of the regulation' },
  { id: 74, plan_code: 'PIP-2018EC-0013', employee_id: 204, entity_id: 20, name: 'Team clinic every second Friday' }
];

export const getImprovementPlanAction = (id?: number | null) =>
  improvementPlanActionsCatalog.find((a) => a.id === id) ?? null;

export function getMeasureRefName(measureId: number | null): string {
  if (!measureId) return '—';
  return scorecardMeasuresStore.value.find((m) => m.id === measureId)?.name || '—';
}

// ─── Seeded Stores Across All 3 Action Plan Tables (hr_pms-v9.sql Examples) ──

export const scorecardActivitiesStore = ref<ScorecardActivityRecord[]>([
  {
    id: 1,
    name: 'Examine Licence Files',
    entity_id: 20,
    scorecard_id: 3,
    scorecard_objective_id: 11,
    activity_group: 'objective',
    remark: 'Primary H1 file examination workload across Q1 and Q2.',
    scorecard_measure_id: 13,
    strategic_initiative_id: null,
    parent_id: null,
    parent_scorecard_activity_id: null,
    unit: 'number',
    polarity: 'higher_is_better',
    scoring_method: 'capped_linear',
    weight_percent: 60,
    target_value: 320,
    responsible_employee_id: 204,
    job_position_id: 83,
    carried_from_activity_id: null,
    carry_reason: null,
    means_of_verification: 'E-licensing certificate timestamp extract and weekly Form 4 tally.',
    requires_evidence: true,
    is_continuous: false,
    start_date: '2026-07-08',
    due_date: '2027-01-07',
    activity_state: 'in_progress',
    order: 1,
    state: 'active',
    logs: [
      {
        id: 7102,
        category: 'bucket',
        actor: 'Tigist Alemu',
        action: 'locked Q1 bucket reading (158 / 150 files — 105.3%) during quarterly review.',
        changed_at: '2026-10-12'
      },
      {
        id: 7101,
        category: 'lifecycle',
        actor: 'Selamawit Kebede',
        action: 'started H1 execution on new-licence file examination action plan.',
        changed_at: '2026-07-23'
      }
    ]
  },
  {
    id: 2,
    name: 'Verify Intake Documents',
    entity_id: 20,
    scorecard_id: 3,
    scorecard_objective_id: 9,
    activity_group: 'objective',
    remark: 'First-pass document completeness screening to prevent applicant callbacks.',
    scorecard_measure_id: 10,
    strategic_initiative_id: null,
    parent_id: 1,
    parent_scorecard_activity_id: null,
    unit: 'number',
    polarity: 'higher_is_better',
    scoring_method: 'linear',
    weight_percent: 25,
    target_value: 320,
    responsible_employee_id: 204,
    job_position_id: 83,
    carried_from_activity_id: null,
    carry_reason: null,
    means_of_verification: 'Signed applicant intake checklist log.',
    requires_evidence: false,
    is_continuous: true,
    start_date: null,
    due_date: null,
    activity_state: 'in_progress',
    order: 2,
    state: 'active',
    logs: [
      {
        id: 7201,
        category: 'bucket',
        actor: 'Selamawit Kebede',
        action: 'reported August Week 2 intake screening count (13 / 12 files).',
        changed_at: '2026-08-14'
      }
    ]
  },
  {
    id: 3,
    name: 'Clear Licence Backlog',
    entity_id: 20,
    scorecard_id: 2,
    scorecard_objective_id: 7,
    activity_group: 'objective',
    remark: 'Targeted Q1 backlog sweep across Teams 1 and 2.',
    scorecard_measure_id: 7,
    strategic_initiative_id: null,
    parent_id: null,
    parent_scorecard_activity_id: null,
    unit: 'number',
    polarity: 'higher_is_better',
    scoring_method: 'exact_target',
    weight_percent: 40,
    target_value: 45,
    responsible_employee_id: 202,
    job_position_id: 82,
    carried_from_activity_id: null,
    carry_reason: null,
    means_of_verification: 'Backlog closure register countersigned by Plan & Change Directorate.',
    requires_evidence: true,
    is_continuous: false,
    start_date: '2026-07-08',
    due_date: '2026-09-05',
    activity_state: 'done',
    order: 1,
    state: 'active',
    logs: [
      {
        id: 7302,
        category: 'lifecycle',
        actor: 'Tigist Alemu',
        action: 'completed all 45 legacy backlog files and attached signed closure register.',
        changed_at: '2026-09-04'
      },
      {
        id: 7301,
        category: 'bucket',
        actor: 'Tigist Alemu',
        action: 'reported Month 1 clearance (41 / 45 files; system outage 3 days).',
        changed_at: '2026-08-06'
      }
    ]
  },
  {
    id: 4,
    name: 'Reconcile Bank Accounts',
    entity_id: 3,
    scorecard_id: 5,
    scorecard_objective_id: 18,
    activity_group: 'objective',
    remark: 'Monthly close prerequisite feeding KPI-F09 cycle time.',
    scorecard_measure_id: 20,
    strategic_initiative_id: null,
    parent_id: null,
    parent_scorecard_activity_id: null,
    unit: 'number',
    polarity: 'higher_is_better',
    scoring_method: 'exact_target',
    weight_percent: 50,
    target_value: 12,
    responsible_employee_id: 22,
    job_position_id: 84,
    carried_from_activity_id: null,
    carry_reason: null,
    means_of_verification: 'Signed monthly trial balance reconciliation pack.',
    requires_evidence: true,
    is_continuous: true,
    start_date: null,
    due_date: null,
    activity_state: 'in_progress',
    order: 1,
    state: 'active',
    logs: [
      {
        id: 7401,
        category: 'bucket',
        actor: 'Rahel Desta',
        action: 'completed Month 1 & Month 2 bank reconciliations on working day 3.',
        changed_at: '2026-09-05'
      }
    ]
  },
  {
    id: 5,
    name: 'Train Water Committees',
    entity_id: 30,
    scorecard_id: 6,
    scorecard_objective_id: 20,
    activity_group: 'initiative',
    remark: 'Field governance and solar pump maintenance training.',
    scorecard_measure_id: 22,
    strategic_initiative_id: 15,
    parent_id: null,
    parent_scorecard_activity_id: null,
    unit: 'number',
    polarity: 'higher_is_better',
    scoring_method: 'linear',
    weight_percent: 40,
    target_value: 12,
    responsible_employee_id: 301,
    job_position_id: 85,
    carried_from_activity_id: null,
    carry_reason: null,
    means_of_verification: 'Participant attendance sheets and woreda water office certificates.',
    requires_evidence: true,
    is_continuous: false,
    start_date: '2026-02-01',
    due_date: '2026-11-30',
    activity_state: 'delayed',
    order: 1,
    state: 'active',
    logs: [
      {
        id: 7501,
        category: 'lifecycle',
        actor: 'Samuel Getachew',
        action: 'flagged Q3 training schedule as Delayed due to seasonal road access in 2 woredas.',
        changed_at: '2026-10-15'
      }
    ]
  },
  {
    id: 6,
    name: 'Complete Portal Certification',
    entity_id: 20,
    scorecard_id: 4,
    scorecard_objective_id: 17,
    activity_group: 'learning_growth',
    remark: 'Mandatory capability building for v2 batch corporate renewal portal.',
    scorecard_measure_id: 19,
    strategic_initiative_id: null,
    parent_id: null,
    parent_scorecard_activity_id: null,
    unit: 'number',
    polarity: 'higher_is_better',
    scoring_method: 'binary',
    weight_percent: 15,
    target_value: 4,
    responsible_employee_id: 203,
    job_position_id: 83,
    carried_from_activity_id: null,
    carry_reason: null,
    means_of_verification: 'Digital academy completion certificate.',
    requires_evidence: true,
    is_continuous: false,
    start_date: '2026-12-10',
    due_date: '2027-01-30',
    activity_state: 'planned',
    order: 1,
    state: 'active',
    logs: [
      {
        id: 7601,
        category: 'lifecycle',
        actor: 'Dawit Teshome',
        action: 'scheduled 4 certification modules in H1 learning & growth block.',
        changed_at: '2026-12-09'
      }
    ]
  }
]);

export const scorecardActivityAssignmentsStore = ref<ScorecardActivityAssignmentRecord[]>([
  { id: 1, entity_id: 20, scorecard_activity_id: 1, role: 'responsible', employee_id: 204, job_position_id: null, organization_unit_id: null, committee_id: null, note: 'Examines assigned daily new-licence files.', order: 1, state: 'active' },
  { id: 2, entity_id: 20, scorecard_activity_id: 1, role: 'accountable', employee_id: 202, job_position_id: null, organization_unit_id: null, committee_id: null, note: 'Signs weekly Form 4 verification count.', order: 2, state: 'active' },
  { id: 3, entity_id: 20, scorecard_activity_id: 1, role: 'consulted', employee_id: null, job_position_id: null, organization_unit_id: 53, committee_id: null, note: 'Confirms updated intake checklist standards.', order: 3, state: 'active' },
  { id: 4, entity_id: 20, scorecard_activity_id: 1, role: 'informed', employee_id: null, job_position_id: null, organization_unit_id: 52, committee_id: null, note: 'Notified of refused or referred inspection cases.', order: 4, state: 'active' },
  { id: 5, entity_id: 20, scorecard_activity_id: 2, role: 'responsible', employee_id: 204, job_position_id: null, organization_unit_id: null, committee_id: null, note: 'Screens applicant dossier at window.', order: 1, state: 'active' },
  { id: 6, entity_id: 20, scorecard_activity_id: 3, role: 'responsible', employee_id: 202, job_position_id: null, organization_unit_id: null, committee_id: null, note: 'Leads backlog clearance across Teams 1 & 2.', order: 1, state: 'active' },
  { id: 7, entity_id: 20, scorecard_activity_id: 3, role: 'accountable', employee_id: 201, job_position_id: null, organization_unit_id: null, committee_id: null, note: 'Approves final backlog closure sign-off.', order: 2, state: 'active' },
  { id: 8, entity_id: 3, scorecard_activity_id: 4, role: 'responsible', employee_id: 22, job_position_id: null, organization_unit_id: null, committee_id: null, note: 'Prepares monthly bank & payroll reconciliation.', order: 1, state: 'active' },
  { id: 9, entity_id: 3, scorecard_activity_id: 4, role: 'accountable', employee_id: null, job_position_id: null, organization_unit_id: null, committee_id: 6, note: 'Group Executive Committee financial close oversight.', order: 2, state: 'active' },
  { id: 10, entity_id: 30, scorecard_activity_id: 5, role: 'responsible', employee_id: 301, job_position_id: null, organization_unit_id: null, committee_id: null, note: 'Coordinates woreda WASH field trainers.', order: 1, state: 'active' }
]);

export const scorecardActivityTargetsStore = ref<ScorecardActivityTargetRecord[]>([
  {
    id: 1,
    entity_id: 20,
    scorecard_activity_id: 1,
    bucket: 'quarter',
    bucket_start: '2026-07-08',
    bucket_end: '2026-10-10',
    target_value: 150,
    actual_value: 158,
    achievement_percent: 105.33,
    problems: null,
    solutions: null,
    reported_at: '2026-10-11',
    reported_by_employee_id: 204,
    progress_report_id: 512,
    locked_at: '2026-10-12',
    locked_by_employee_id: 202,
    correction_reason: null,
    corrected_by_employee_id: null,
    correction_approved_by_employee_id: null,
    corrected_at: null,
    state: 'active'
  },
  {
    id: 2,
    entity_id: 20,
    scorecard_activity_id: 1,
    bucket: 'quarter',
    bucket_start: '2026-10-11',
    bucket_end: '2027-01-07',
    target_value: 170,
    actual_value: 112,
    achievement_percent: 65.88,
    problems: '2 corporate files delayed awaiting external tax clearance verification.',
    solutions: 'Routed through new TIN batch verification desk on Dec 9.',
    reported_at: '2026-12-09',
    reported_by_employee_id: 204,
    progress_report_id: null,
    locked_at: null,
    locked_by_employee_id: null,
    correction_reason: null,
    corrected_by_employee_id: null,
    correction_approved_by_employee_id: null,
    corrected_at: null,
    state: 'active'
  },
  {
    id: 3,
    entity_id: 20,
    scorecard_activity_id: 2,
    bucket: 'week',
    bucket_start: '2026-08-10',
    bucket_end: '2026-08-14',
    target_value: 12,
    actual_value: 13,
    achievement_percent: 108.33,
    problems: null,
    solutions: null,
    reported_at: '2026-08-14',
    reported_by_employee_id: 204,
    progress_report_id: 512,
    locked_at: '2026-08-15',
    locked_by_employee_id: 202,
    correction_reason: null,
    corrected_by_employee_id: null,
    correction_approved_by_employee_id: null,
    corrected_at: null,
    state: 'active'
  },
  {
    id: 4,
    entity_id: 20,
    scorecard_activity_id: 3,
    bucket: 'month',
    bucket_start: '2026-07-08',
    bucket_end: '2026-08-06',
    target_value: 30,
    actual_value: 28,
    achievement_percent: 93.33,
    problems: 'Portal document scanner offline for 3 working days.',
    solutions: 'Shifted scanning batch to Plan & Change high-speed feeder.',
    reported_at: '2026-08-06',
    reported_by_employee_id: 202,
    progress_report_id: 514,
    locked_at: '2026-08-09',
    locked_by_employee_id: 201,
    correction_reason: null,
    corrected_by_employee_id: null,
    correction_approved_by_employee_id: null,
    corrected_at: null,
    state: 'active'
  },
  {
    id: 5,
    entity_id: 20,
    scorecard_activity_id: 3,
    bucket: 'month',
    bucket_start: '2026-08-07',
    bucket_end: '2026-09-05',
    target_value: 15,
    actual_value: 17,
    achievement_percent: 113.33,
    problems: null,
    solutions: 'Cleared remaining 2 carry-over files from Month 1.',
    reported_at: '2026-09-04',
    reported_by_employee_id: 202,
    progress_report_id: null,
    locked_at: '2026-09-05',
    locked_by_employee_id: 201,
    correction_reason: null,
    corrected_by_employee_id: null,
    correction_approved_by_employee_id: null,
    corrected_at: null,
    state: 'active'
  },
  {
    id: 6,
    entity_id: 3,
    scorecard_activity_id: 4,
    bucket: 'month',
    bucket_start: '2026-08-07',
    bucket_end: '2026-09-05',
    target_value: 1,
    actual_value: 1,
    achievement_percent: 100,
    problems: null,
    solutions: null,
    reported_at: '2026-09-03',
    reported_by_employee_id: 22,
    progress_report_id: 516,
    locked_at: null,
    locked_by_employee_id: null,
    correction_reason: null,
    corrected_by_employee_id: null,
    correction_approved_by_employee_id: null,
    corrected_at: null,
    state: 'active'
  },
  {
    id: 7,
    entity_id: 30,
    scorecard_activity_id: 5,
    bucket: 'quarter',
    bucket_start: '2026-07-01',
    bucket_end: '2026-09-30',
    target_value: 6,
    actual_value: 4,
    achievement_percent: 66.67,
    problems: 'Heavy seasonal rains blocked vehicle access in 2 remote woredas.',
    solutions: 'Rescheduled remaining 2 committee workshops to dry-season November window.',
    reported_at: '2026-10-03',
    reported_by_employee_id: 301,
    progress_report_id: null,
    locked_at: null,
    locked_by_employee_id: null,
    correction_reason: null,
    corrected_by_employee_id: null,
    correction_approved_by_employee_id: null,
    corrected_at: null,
    state: 'active'
  }
]);
