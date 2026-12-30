import type { SelectOption } from '../../components/common/forms/FormSelect.vue';
import {
  isScorecardEditable,
  pmsEmployeesCatalog,
  pmsJobPositionsCatalog,
  pmsOrgUnitsCatalog,
  scorecardLevelRefs,
  scorecardMeasureAssignmentsStore,
  scorecardMeasuresStore,
  scorecardObjectiveLinksStore,
  scorecardObjectivesStore,
  scorecardsStore,
  type ScorecardMeasureAssignmentRecord,
  type ScorecardMeasureRecord,
  type ScorecardObjectiveRecord,
  type ScorecardRecord,
  type ScorecardState
} from './scorecardData';

/** A finished plan has nothing left to hand out. */
export const canShareMeasures = (state: ScorecardState): boolean =>
  !['evaluated', 'closed', 'cancelled'].includes(state);

/** A plan that can still be edited is shared on its form; one in effect, on its own page. */
export function sharePath(card: Pick<ScorecardRecord, 'id' | 'state' | 'scorecard_state'>, measureId?: number | null) {
  const base = `/pms/scorecards/${card.id}`;
  return card.state === 'active' && isScorecardEditable(card.scorecard_state)
    ? `${base}/edit?add=share${measureId ? `&measureId=${measureId}` : ''}`
    : `${base}?action=share`;
}

export type ShareHolder = Pick<
  ScorecardMeasureAssignmentRecord,
  'organization_unit_id' | 'job_position_id' | 'employee_id'
>;

export type HolderType = 'unit' | 'position' | 'employee';

/** The first pick of a share: the kind of holder. The second lists only that kind. */
export const holderTypeOptions: SelectOption[] = [
  { value: 'unit', label: 'Unit', description: 'A whole department' },
  { value: 'position', label: 'Position', description: 'Everyone in that job' },
  { value: 'employee', label: 'Employee', description: 'One person' }
];

export const holderPlaceholder = (row: Record<string, any>): string => {
  const type = holderTypeOptions.find((o) => o.value === row.holder_type);
  return `Select ${type?.label ?? 'Name'}`;
};

/** The holders of the chosen kind that no other share of the measure has. */
export const holdersOfType = (all: SelectOption[], row: Record<string, any>, taken: string[]): SelectOption[] =>
  row.holder_type
    ? all.filter((o) => String(o.value).startsWith(`${row.holder_type}:`) && !taken.includes(String(o.value)))
    : [];

/** Another type empties the name picked before. */
export function matchHolderToType(row: ShareRow) {
  if (row.holder && !row.holder.startsWith(`${row.holder_type}:`)) row.holder = '';
}

/** One unit, one position or one employee, as `type:id`. */
export function toHolderKey(share: ShareHolder): string {
  if (share.organization_unit_id) return `unit:${share.organization_unit_id}`;
  if (share.job_position_id) return `position:${share.job_position_id}`;
  return share.employee_id ? `employee:${share.employee_id}` : '';
}

export function fromHolderKey(key: string): ShareHolder {
  const [kind, id] = key.split(':');
  return {
    organization_unit_id: kind === 'unit' ? Number(id) : null,
    job_position_id: kind === 'position' ? Number(id) : null,
    employee_id: kind === 'employee' ? Number(id) : null
  };
}

/** Everyone in the scorecard's entity except the unit or person the scorecard is for. */
export function shareHolderOptions(
  card: Pick<ScorecardRecord, 'entity_id' | 'organization_unit_id' | 'employee_id'>,
  keep: string[]
): SelectOption[] {
  const own = new Set([`unit:${card.organization_unit_id}`, `employee:${card.employee_id}`]);
  const option = (kind: HolderType) => (x: { id: number; name: string; code: string }) => ({
    value: `${kind}:${x.id}`,
    label: x.name,
    description: x.code
  });
  return [
    ...pmsOrgUnitsCatalog.filter((u) => u.entity_id === card.entity_id).map(option('unit')),
    ...pmsJobPositionsCatalog.map(option('position')),
    ...pmsEmployeesCatalog.filter((e) => e.entity_id === card.entity_id).map(option('employee'))
  ].filter((o) => !own.has(o.value) || keep.includes(o.value));
}

/** What a share needs to know about its measure, saved or still being typed. */
export interface ShareableMeasure {
  aggregation?: string | null;
  target_value: number | '' | null;
}

/** Only a measure whose results are added up is divided; the others pass on the same target. */
export const isDividedMeasure = (measure: ShareableMeasure): boolean => measure.aggregation === 'sum';

/** The target that goes with a share, or '' when it can't be worked out. */
export function targetForShare(measure: ShareableMeasure, percent: number | ''): number | '' {
  const target = numberOrEmpty(measure.target_value);
  if (percent === '' || target === '') return '';
  return isDividedMeasure(measure) ? Number(((target * percent) / 100).toFixed(2)) : target;
}

/** One share while it is being typed, in the popup and in the create form. */
export interface ShareRow {
  id: number;
  holder_type: HolderType | '';
  holder: string;
  contribution_percent: number | '';
  target_value: number | '';
  /** The last worked-out target, so one the user typed is never overwritten. */
  autoTarget: number | '';
}

export const numberOrEmpty = (v: unknown): number | '' =>
  v === '' || v === null || v === undefined ? '' : Number(v);

export const createShareRow = (): ShareRow => ({
  id: Date.now() + Math.random(),
  holder_type: '',
  holder: '',
  contribution_percent: '',
  target_value: '',
  autoTarget: ''
});

export const toShareRow = (a: ScorecardMeasureAssignmentRecord, measure?: ShareableMeasure | null): ShareRow => ({
  id: a.id,
  holder_type: toHolderKey(a).split(':')[0] as HolderType | '',
  holder: toHolderKey(a),
  contribution_percent: a.contribution_percent ?? '',
  target_value: a.target_value ?? '',
  autoTarget: measure ? targetForShare(measure, a.contribution_percent ?? '') : ''
});

/** The target follows the share until the user types their own. */
export function followShare(row: ShareRow, measure: ShareableMeasure) {
  const next = targetForShare(measure, numberOrEmpty(row.contribution_percent));
  const current = numberOrEmpty(row.target_value);
  if (current === '' || current === row.autoTarget) row.target_value = next;
  row.autoTarget = next;
}

export function getShareError(row: Record<string, any>): string | undefined {
  const share = numberOrEmpty(row.contribution_percent);
  return share !== '' && (share <= 0 || share > 100) ? 'Between 1 and 100' : undefined;
}

export const totalUnitShares = (rows: ShareRow[]): number =>
  rows
    .filter((r) => r.holder.startsWith('unit:'))
    .reduce((sum, r) => sum + Number(r.contribution_percent || 0), 0);

/** The record of a typed share. A new or changed one has to be approved again. */
export function toShareRecord(
  row: ShareRow,
  id: number,
  measureId: number,
  old?: ScorecardMeasureAssignmentRecord
): ScorecardMeasureAssignmentRecord {
  const percent = numberOrEmpty(row.contribution_percent);
  const target = numberOrEmpty(row.target_value);
  const typed = {
    contribution_percent: percent === '' ? null : percent,
    target_value: target === '' ? null : target
  };
  if (
    old &&
    toHolderKey(old) === row.holder &&
    old.contribution_percent === typed.contribution_percent &&
    old.target_value === typed.target_value
  ) {
    return { ...old, id, scorecard_measure_id: measureId };
  }
  return {
    id,
    scorecard_measure_id: measureId,
    ...fromHolderKey(row.holder),
    ...typed,
    assignment_state: 'proposed',
    approved_at: null,
    note: null,
    cascaded_scorecard_measure_id: old?.cascaded_scorecard_measure_id ?? null
  };
}

/** Approves a proposed share. Returns the reason when the units would pass 100% of a divided measure. */
export function approveShare(share: ScorecardMeasureAssignmentRecord, measure: ScorecardMeasureRecord): string {
  if (isDividedMeasure(measure) && share.organization_unit_id) {
    const total = scorecardMeasureAssignmentsStore.value
      .filter((a) => a.scorecard_measure_id === measure.id && a.organization_unit_id)
      .filter((a) => a.id === share.id || a.assignment_state === 'approved')
      .reduce((sum, a) => sum + Number(a.contribution_percent ?? 0), 0);
    if (total > 100) return `Approved unit shares would total ${total}%, more than 100%.`;
  }
  decide(share.id, 'approved', null);
  return '';
}

export const rejectShare = (id: number, reason: string) => decide(id, 'rejected', reason);

function decide(id: number, state: 'approved' | 'rejected', note: string | null) {
  scorecardMeasureAssignmentsStore.value = scorecardMeasureAssignmentsStore.value.map((a) =>
    a.id === id
      ? {
          ...a,
          assignment_state: state,
          approved_at: state === 'approved' ? new Date().toISOString().slice(0, 10) : null,
          note: note ?? a.note
        }
      : a
  );
}

// ─── What has not reached the scorecards below ───────────────────────────────

/**
 * Goals no scorecard below supports yet. A goal counts as supported through any goal under it.
 * Assigned and committee work is never passed down, so it is left out.
 */
export function goalsNotPassedDown(card: ScorecardRecord): ScorecardObjectiveRecord[] {
  if (!scorecardLevelRefs().some((l) => l.parent_id === card.scorecard_level_id)) return [];
  const live = new Set(
    scorecardsStore.value.filter((s) => s.state === 'active' && s.scorecard_state !== 'cancelled').map((s) => s.id)
  );
  const cardOf = new Map(scorecardObjectivesStore.value.map((o) => [o.id, o.scorecard_id]));
  const linked = new Set(
    scorecardObjectiveLinksStore.value
      .filter((l) => live.has(cardOf.get(l.scorecard_objective_id) ?? 0))
      .map((l) => l.parent_scorecard_objective_id)
  );
  const goals = scorecardObjectivesStore.value.filter((o) => o.scorecard_id === card.id);
  const supported = (o: ScorecardObjectiveRecord): boolean =>
    linked.has(o.id) || goals.some((child) => child.parent_id === o.id && supported(child));
  return goals.filter((o) => !o.parent_id && o.origin === 'planned' && !supported(o));
}

/** Divided measures whose units, together, take less than the whole target. */
export function measuresNotFullyShared(card: ScorecardRecord): { name: string; total: number }[] {
  const goals = new Set(scorecardObjectivesStore.value.filter((o) => o.scorecard_id === card.id).map((o) => o.id));
  return scorecardMeasuresStore.value.flatMap((m) => {
    if (!goals.has(m.scorecard_objective_id) || !isDividedMeasure(m)) return [];
    const shares = scorecardMeasureAssignmentsStore.value.filter(
      (a) => a.scorecard_measure_id === m.id && a.organization_unit_id && a.assignment_state !== 'rejected'
    );
    const total = shares.reduce((sum, a) => sum + (a.contribution_percent ?? 0), 0);
    return shares.length > 0 && shares.every((a) => a.contribution_percent !== null) && total < 100
      ? [{ name: m.name, total }]
      : [];
  });
}
