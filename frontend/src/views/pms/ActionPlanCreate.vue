<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ClipboardList, Users, CalendarRange, ExternalLink } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseTabs, { type TabItem } from '../../components/common/navigation/BaseTabs.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormCheckboxCard from '../../components/common/forms/FormCheckboxCard.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { pmsEntitiesCatalog } from './performancePeriodData';
import {
  SIGNED_IN_EMPLOYEE_ID,
  employeeOption,
  scorecardsStore,
  scorecardObjectivesStore,
  scorecardMeasuresStore,
  pmsInitiativesCatalog,
  pmsEmployeesCatalog,
  pmsJobPositionsCatalog,
  pmsOrgUnitsCatalog,
  pmsCommitteesCatalog,
  measureUnitOptions,
  measurePolarityOptions,
  measureScoringOptions,
  getEmployeeRefById,
  type MeasureUnitType,
  type MeasurePolarity,
  type MeasureScoringMethod,
  type TargetBucket
} from './scorecardData';
import {
  addActivity,
  addTotalTarget,
  DEFAULT_SCORING,
  scorecardActivitiesStore,
  scorecardActivityAssignmentsStore,
  scorecardActivityTargetsStore,
  activityGroupOptions,
  activityRoleOptions,
  activityBucketsFor,
  activityPeriod,
  carryableActivities,
  changeActivityState,
  getActivityAssignments,
  getActivityTargets,
  getBucketLabel,
  improvementPlanActionsCatalog,
  passDownToDoers,
  plannableScorecards,
  rollUpActuals,
  activityAchievement,
  type ActivityGroupType,
  type ActivityRoleType,
  myRoleOn,
  signedInName,
  type ScorecardActivityRecord
} from './actionPlanData';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import { listTargetWindows, nextTargetWindow, windowsOverlap } from './targetWindows';
import { evaluationCriteriaSetsStore } from './evaluationCriteriaSetData';
import { formatDisplayDateRange } from '../../utils/dateFormat';
import SplitTargetModal, { type TargetPart } from './SplitTargetModal.vue';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

/** Given by the drawer on the Action Plans board; the page itself reads its address. */
const props = defineProps<{ activityId?: number; tab?: string }>();
const emit = defineEmits<{ (e: 'saved'): void }>();
const inDrawer = computed(() => props.activityId !== undefined);

const editId = computed(() => props.activityId ?? (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => Boolean(editId.value));

const existingActivity = computed<ScorecardActivityRecord | null>(() =>
  editId.value
    ? scorecardActivitiesStore.value.find((a) => a.id === editId.value) || null
    : null
);

// ─── SaveStateBadge Contract ─────────────────────────────────────────────────
const isSaved = ref(false);
const isDraft = ref(false);
const isHydrating = ref(false);

type ActionPlanFormTab = 'details' | 'assignments' | 'targets';
const activeTab = ref<ActionPlanFormTab>('details');

const emptyForm = () => ({
  name: '',
  entity_id: '',
  scorecard_id: '',
  activity_group: 'objective' as ActivityGroupType,
  scorecard_objective_id: '',
  strategic_initiative_id: '',
  scorecard_measure_id: '',
  parent_id: '',
  parent_scorecard_activity_id: '',
  performance_improvement_plan_action_id: '',
  collection_criteria_set_id: '',
  unit: DEFAULT_SCORING.unit as MeasureUnitType | '',
  polarity: DEFAULT_SCORING.polarity as MeasurePolarity | '',
  scoring_method: DEFAULT_SCORING.scoring_method as MeasureScoringMethod | '',
  target_value: '',
  weight_percent: '',
  start_date: todayIso(),
  due_date: '',
  carried_from_activity_id: '',
  requires_evidence: false,
  is_continuous: false,
  means_of_verification: '',
  remark: '',
  carry_reason: ''
});
const form = reactive(emptyForm());

const errors = reactive<Record<string, string>>({});

type AssignmentHolderType = 'employee' | 'job_position' | 'organization_unit' | 'committee';

interface AssignmentDraftRow {
  id: number;
  role: ActivityRoleType | '';
  holder_type: AssignmentHolderType | '';
  holder_id: string;
  note: string;
}

interface TargetDraftRow {
  id: number;
  bucket: TargetBucket | '';
  /** Start and end picked together, as start|end. */
  window: string;
  target_value: number | '';
  /** Reported or locked rows keep their results and cannot be changed here. */
  is_reported: boolean;
}

const assignmentRows = ref<AssignmentDraftRow[]>([]);
const targetRows = ref<TargetDraftRow[]>([]);

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isDraft,
  isHydrating,
  captureState: () => ({
    form: { ...form },
    assignmentRows: assignmentRows.value,
    targetRows: targetRows.value
  }),
  restoreState: (snap) => {
    Object.assign(form, snap.form);
    assignmentRows.value = snap.assignmentRows;
    targetRows.value = snap.targetRows;
  },
  onAfterUndo: () => {
    Object.keys(errors).forEach((k) => delete errors[k]);
  }
});

const tabs = computed<TabItem[]>(() => [
  { id: 'details', label: 'Details', icon: ClipboardList },
  {
    id: 'assignments',
    label: 'Roles',
    icon: Users,
    count: assignmentRows.value.length
  },
  {
    id: 'targets',
    label: 'Targets',
    icon: CalendarRange,
    count: targetRows.value.length
  }
]);

function stripRichHtml(raw: string): string {
  return (raw || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

const hasMeansText = computed(() => stripRichHtml(form.means_of_verification).length > 0);
const hasRemarkText = computed(() => stripRichHtml(form.remark).length > 0);
const hasCarryReasonText = computed(() => stripRichHtml(form.carry_reason).length > 0);

// ─── Dynamic Dropdown Options ────────────────────────────────────────────────

const entityOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({
    value: String(e.id),
    label: `${e.name} (${e.code})`
  }))
);

const scorecardOptions = computed(() => {
  const entId = Number(form.entity_id);
  const open = plannableScorecards();
  return scorecardsStore.value
    .filter(
      (s) =>
        (open.includes(s) || s.id === existingActivity.value?.scorecard_id) && (!entId || s.entity_id === entId)
    )
    .map((s) => ({
      value: String(s.id),
      label: `${s.code} — ${s.name}`
    }));
});

const objectiveOptions = computed(() => {
  const scId = Number(form.scorecard_id);
  return scorecardObjectivesStore.value
    .filter((o) => o.scorecard_id === scId)
    .map((o) => ({
      value: String(o.id),
      label: `${o.code} — ${o.name}`
    }));
});

const initiativeOptions = computed(() => {
  const entId = Number(form.entity_id);
  return pmsInitiativesCatalog
    .filter((i) => !entId || i.entity_id === entId)
    .map((i) => ({
      value: String(i.id),
      label: `${i.code} — ${i.name}`
    }));
});

const measureOptions = computed(() => {
  const scId = Number(form.scorecard_id);
  const objIds = new Set(
    scorecardObjectivesStore.value
      .filter(
        (o) =>
          o.scorecard_id === scId && (!form.scorecard_objective_id || String(o.id) === form.scorecard_objective_id)
      )
      .map((o) => o.id)
  );
  return scorecardMeasuresStore.value
    .filter((m) => objIds.has(m.scorecard_objective_id))
    .map((m) => ({
      value: String(m.id),
      label: m.name
    }));
});

/** An activity cannot sit under itself or under one of its own steps. */
const parentActivityOptions = computed(() => {
  const scId = Number(form.scorecard_id);
  const isBelowThis = (id: number | null): boolean => {
    for (let at = id, steps = 0; at && steps < 20; steps += 1) {
      if (at === editId.value) return true;
      at = scorecardActivitiesStore.value.find((a) => a.id === at)?.parent_id ?? null;
    }
    return false;
  };
  return scorecardActivitiesStore.value
    .filter((a) => scId && a.scorecard_id === scId && !isBelowThis(a.id))
    .map((a) => ({ value: String(a.id), label: a.name }));
});

const selectedScorecard = computed(
  () => scorecardsStore.value.find((s) => String(s.id) === form.scorecard_id) ?? null
);

/** Activities on the scorecard above that this one can feed. */
const activityAboveOptions = computed(() =>
  scorecardActivitiesStore.value
    .filter((a) => selectedScorecard.value?.parent_id && a.scorecard_id === selectedScorecard.value.parent_id)
    .map((a) => ({ value: String(a.id), label: a.name }))
);

const improvementActionOptions = computed(() =>
  improvementPlanActionsCatalog
    .filter((a) => a.employee_id === selectedScorecard.value?.employee_id)
    .map((a) => ({ value: String(a.id), label: `${a.name} (${a.plan_code})` }))
);

const criteriaSetOptions = computed(() =>
  evaluationCriteriaSetsStore.value
    .filter((c) => c.state === 'active' && (!c.entity_id || String(c.entity_id) === form.entity_id))
    .map((c) => ({ value: String(c.id), label: c.name }))
);

/** Unfinished activities of the same person or unit from an earlier period. */
const carryFromOptions = computed(() => {
  const list = form.scorecard_id ? carryableActivities(Number(form.scorecard_id)) : [];
  const saved = scorecardActivitiesStore.value.find((a) => String(a.id) === form.carried_from_activity_id);
  return [...(saved && !list.includes(saved) ? [saved] : []), ...list]
    .filter((a) => a.id !== editId.value)
    .map((a) => ({ value: String(a.id), label: a.name }));
});

/** The first Responsible person or position does the work; a personal scorecard implies its own person. */
const owner = computed(() => {
  const row = assignmentRows.value.find((r) => r.role === 'responsible' && r.holder_id);
  const employeeId =
    row?.holder_type === 'employee' ? Number(row.holder_id) : row ? null : selectedScorecard.value?.employee_id ?? null;
  const kept = existingActivity.value?.responsible_employee_id === employeeId ? existingActivity.value : null;
  return {
    employee_id: employeeId,
    job_position_id: row?.holder_type === 'job_position' ? Number(row.holder_id) : kept?.job_position_id ?? null,
    label: row
      ? getHolderOptionsForType(row.holder_type).find((o) => o.value === row.holder_id)?.label ?? ''
      : getEmployeeRefById(employeeId)?.name ?? ''
  };
});

/** A unit scorecard needs a name; choosing one writes the first Responsible row on the Roles tab. */
const canPickOwner = computed(() => {
  const row = assignmentRows.value.find((x) => x.role === 'responsible');
  return Boolean(selectedScorecard.value && !selectedScorecard.value.employee_id && (!row || row.holder_type !== 'job_position'));
});
const ownerId = computed({
  get: () => assignmentRows.value.find((x) => x.role === 'responsible' && x.holder_type === 'employee')?.holder_id ?? '',
  set: (id: string) => {
    const row = assignmentRows.value.find((x) => x.role === 'responsible');
    if (!id) assignmentRows.value = assignmentRows.value.filter((x) => x !== row);
    else if (row) Object.assign(row, { holder_type: 'employee', holder_id: id });
    else assignmentRows.value.unshift({ ...createDefaultAssignmentRow(), role: 'responsible', holder_type: 'employee', holder_id: id });
  }
});

// ─── Optional sections ───────────────────────────────────────────────────────

const linksOpen = ref(false);
const scoringOpen = ref(false);

/** The measure decides how the work is counted. */
function onMeasureChanged() {
  const measure = scorecardMeasuresStore.value.find((m) => String(m.id) === form.scorecard_measure_id);
  if (measure) Object.assign(form, { unit: measure.unit, polarity: measure.polarity, scoring_method: measure.scoring_method });
}

// ─── Tab 2: RACI Assignments DynamicSubTable ─────────────────────────────────

const holderTypeOptions = [
  { value: 'employee', label: 'Employee' },
  { value: 'job_position', label: 'Position' },
  { value: 'organization_unit', label: 'Unit' },
  { value: 'committee', label: 'Committee' }
];

/** The input is named after what it lists: Employee, Position, Unit or Committee. */
const holderLabel = (type: string): string => holderTypeOptions.find((o) => o.value === type)?.label ?? 'Party';

function getHolderOptionsForType(holderType: AssignmentHolderType | '') {
  if (!holderType) return [];
  const entId = Number(form.entity_id);
  if (holderType === 'job_position') {
    return pmsJobPositionsCatalog.map((p) => ({
      value: String(p.id),
      label: `${p.name} (${p.code})`
    }));
  }
  if (holderType === 'organization_unit') {
    return pmsOrgUnitsCatalog
      .filter((u) => !entId || u.entity_id === entId)
      .map((u) => ({
        value: String(u.id),
        label: `${u.name} (${u.code})`
      }));
  }
  if (holderType === 'committee') {
    return pmsCommitteesCatalog
      .filter((c) => !entId || c.entity_id === entId)
      .map((c) => ({
        value: String(c.id),
        label: `${c.name} (${c.code})`
      }));
  }
  return pmsEmployeesCatalog
    .filter((e) => !entId || e.entity_id === entId)
    .map(employeeOption);
}

const accountableCount = computed(
  () => assignmentRows.value.filter((r) => r.role === 'accountable').length
);

/** Each party holds a role once. */
const getPartyError = (row: Record<string, any>): string | undefined =>
  row.holder_id &&
  assignmentRows.value.some(
    (r) =>
      r.id !== row.id &&
      r.role === row.role &&
      r.holder_type === row.holder_type &&
      String(r.holder_id) === String(row.holder_id)
  )
    ? 'Already has this role'
    : undefined;

// A party of the old type does not belong under a new one
watch(
  () => assignmentRows.value.map((r) => `${r.id}|${r.holder_type}`).join(','),
  () =>
    assignmentRows.value.forEach((r) => {
      if (r.holder_id && !getHolderOptionsForType(r.holder_type).some((o) => o.value === String(r.holder_id))) {
        r.holder_id = '';
      }
    })
);

const assignmentColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'role',
    label: 'Role',
    type: 'select',
    options: activityRoleOptions,
    placeholder: 'Select Role',
    minWidth: '160px',
    error: (row) =>
      row.role === 'accountable' && accountableCount.value > 1
        ? 'At most one Accountable party is permitted per activity.'
        : undefined
  },
  {
    key: 'holder_type',
    label: 'Type',
    type: 'select',
    options: holderTypeOptions,
    placeholder: 'Select Type',
    minWidth: '170px'
  },
  {
    key: 'holder_id',
    label: 'Assigned To',
    type: 'select',
    placeholder: (row) => `Select ${holderLabel(row.holder_type)}`,
    minWidth: '240px',
    rowOptions: (row) => getHolderOptionsForType(row.holder_type),
    disabled: (row) => !row.holder_type,
    disabledTitle: 'Choose Type first',
    error: getPartyError
  },
  {
    key: 'note',
    label: 'Note',
    type: 'text',
    minWidth: '220px'
  }
]);

function createDefaultAssignmentRow(): AssignmentDraftRow {
  return {
    id: Date.now() + Math.floor(Math.random() * 1000),
    role: '',
    holder_type: '',
    holder_id: '',
    note: ''
  };
}

// ─── Tab 3: Time-Bucket Targets DynamicSubTable ──────────────────────────────

const plannedBucketSum = computed(() =>
  Number(
    targetRows.value
      .reduce((sum, r) => sum + Number(r.target_value || 0), 0)
      .toFixed(2)
  )
);

const periodWindow = computed(() => activityPeriod(Number(form.scorecard_id)));
const bucketOptions = computed(() => activityBucketsFor(Number(form.scorecard_id)));

const toWindow = (value: string) => {
  const [start, end] = value.split('|');
  return { start, end };
};
const otherWindows = (row: Record<string, any>) =>
  targetRows.value.filter((t) => t.id !== row.id && t.window).map((t) => toWindow(t.window));

/** Calculated dates of the interval that no other row covers, plus the row's own. */
function windowOptionsFor(row: Record<string, any>) {
  const taken = otherWindows(row);
  const windows =
    row.bucket && periodWindow.value
      ? listTargetWindows(row.bucket, periodWindow.value).filter((w) => !taken.some((t) => windowsOverlap(t, w)))
      : [];
  const options = windows.map((w) => ({
    value: `${w.start}|${w.end}`,
    label: formatDisplayDateRange(w.start, w.end)
  }));
  if (row.window && !options.some((o) => o.value === row.window)) {
    const own = toWindow(row.window);
    options.unshift({ value: row.window, label: formatDisplayDateRange(own.start, own.end) });
  }
  return options;
}

function getWindowError(row: Record<string, any>): string | undefined {
  if (!row.window || row.is_reported) return undefined;
  const own = toWindow(row.window);
  if (otherWindows(row).some((w) => windowsOverlap(w, own))) return 'Overlaps another target';
  const period = periodWindow.value;
  return period && (own.start < period.start || own.end > period.end) ? 'Outside the scorecard period' : undefined;
}

const getBucketError = (row: Record<string, any>): string | undefined => {
  if (!row.bucket || row.is_reported || !form.scorecard_id) return undefined;
  if (!bucketOptions.value.some((b) => b.value === row.bucket)) return 'Not used by this framework or period';
  return !row.window && windowOptionsFor(row).length === 0 ? 'Every date is already listed' : undefined;
};

const lastBuckets = new Map<number, string>();
// Choosing an interval offers its next free dates
watch(
  () => targetRows.value.map((t) => `${t.id}|${t.bucket}`).join(','),
  () =>
    targetRows.value.forEach((t) => {
      const before = lastBuckets.get(t.id);
      lastBuckets.set(t.id, t.bucket);
      if (isHydrating.value || before === undefined || before === t.bucket) return;
      const next = t.bucket && periodWindow.value ? nextTargetWindow(t.bucket, periodWindow.value, otherWindows(t)) : undefined;
      t.window = next ? `${next.start}|${next.end}` : '';
    })
);

const REPORTED_TEXT = 'Already reported. Change it from the activity page.';
const isReportedRow = (row: Record<string, any>) => Boolean(row.is_reported);

const targetColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'bucket',
    label: 'Interval',
    type: 'select',
    options: bucketOptions.value,
    rowOptions: (row) =>
      row.bucket && !bucketOptions.value.some((b) => b.value === row.bucket)
        ? [{ value: row.bucket, label: getBucketLabel(row.bucket) }, ...bucketOptions.value]
        : bucketOptions.value,
    placeholder: 'Select Interval',
    minWidth: '160px',
    disabled: isReportedRow,
    disabledTitle: REPORTED_TEXT,
    error: getBucketError
  },
  {
    key: 'window',
    label: 'Dates',
    type: 'select',
    rowOptions: windowOptionsFor,
    placeholder: 'Select Dates',
    minWidth: '240px',
    disabled: (row) => !row.bucket || isReportedRow(row),
    disabledTitle: (row) => (row.is_reported ? REPORTED_TEXT : 'Choose Interval first'),
    error: getWindowError
  },
  {
    key: 'target_value',
    label: 'Target',
    type: 'number',
    min: 0,
    step: 1,
    minWidth: '150px',
    disabled: isReportedRow,
    disabledTitle: REPORTED_TEXT
  }
]);

/** The next row continues with the interval above it. */
function createDefaultTargetRow(): TargetDraftRow {
  const id = Date.now() + Math.floor(Math.random() * 1000);
  const bucket = targetRows.value[targetRows.value.length - 1]?.bucket ?? '';
  const next = bucket && periodWindow.value ? nextTargetWindow(bucket, periodWindow.value, otherWindows({ id })) : undefined;
  return { id, bucket, window: next ? `${next.start}|${next.end}` : '', target_value: '', is_reported: false };
}

const splitModal = ref<InstanceType<typeof SplitTargetModal> | null>(null);
const splitBlocker = computed(() =>
  !form.scorecard_id
    ? 'Choose a scorecard on the Details tab first.'
    : Number(form.target_value) > 0
      ? ''
      : 'Enter a target on the Details tab first.'
);
const reportedTargets = computed(() =>
  targetRows.value.filter((t) => t.is_reported && t.window).map((t) => ({ ...toWindow(t.window), target: Number(t.target_value || 0) }))
);
function applySplit(parts: TargetPart[]) {
  const first = Date.now();
  targetRows.value = [
    ...targetRows.value.filter((t) => t.is_reported),
    ...parts.map((p, i) => ({
      id: first + i,
      bucket: p.bucket,
      window: `${p.start}|${p.end}`,
      target_value: p.target,
      is_reported: false
    }))
  ];
}

// ─── Hydration & Reactive Watchers ───────────────────────────────────────────

function onEntityChanged() {
  delete errors.entity_id;
  form.scorecard_id = '';
  form.scorecard_objective_id = '';
  form.strategic_initiative_id = '';
  form.scorecard_measure_id = '';
  form.parent_id = '';
  form.parent_scorecard_activity_id = '';
  form.performance_improvement_plan_action_id = '';
  form.collection_criteria_set_id = '';
  form.carried_from_activity_id = '';
}

function onScorecardChanged() {
  delete errors.scorecard_id;
  const sc = scorecardsStore.value.find((s) => String(s.id) === form.scorecard_id);
  if (!sc) return;
  // Smart workload-reducing auto-fill from the selected Scorecard
  form.entity_id = String(sc.entity_id);
  form.scorecard_objective_id = '';
  form.scorecard_measure_id = '';
  form.parent_id = '';
  form.parent_scorecard_activity_id = '';
  form.performance_improvement_plan_action_id = '';
  form.carried_from_activity_id = '';
  suggestStart();
}

let suggestedStart = todayIso();
/** Today, or the first day of a period that is not running today; a date the user picked stays. */
function suggestStart() {
  if (isEditMode.value || form.start_date !== suggestedStart) return;
  const period = periodWindow.value;
  const today = todayIso();
  suggestedStart = period && (today < period.start || today > period.end) ? period.start : today;
  form.start_date = suggestedStart;
}

/** A measure belongs to one objective, so another objective drops it. */
function onObjectiveChanged() {
  delete errors.scorecard_objective_id;
  if (!measureOptions.value.some((m) => m.value === form.scorecard_measure_id)) form.scorecard_measure_id = '';
}

const periodHint = computed(() => {
  const period = periodWindow.value;
  return period
    ? `The scorecard runs ${formatDisplayDateRange(period.start, period.end)}.`
    : '';
});

watch(
  [form, assignmentRows, targetRows],
  () => {
    if (isHydrating.value) return;
    isSaved.value = false;
  },
  { deep: true }
);

function hydrateForm() {
  isHydrating.value = true;
  Object.keys(errors).forEach((k) => delete errors[k]);

  if (existingActivity.value) {
    const a = existingActivity.value;
    form.name = a.name;
    form.entity_id = String(a.entity_id);
    form.scorecard_id = String(a.scorecard_id);
    form.activity_group = a.activity_group;
    form.scorecard_objective_id = a.scorecard_objective_id
      ? String(a.scorecard_objective_id)
      : '';
    form.strategic_initiative_id = a.strategic_initiative_id
      ? String(a.strategic_initiative_id)
      : '';
    form.scorecard_measure_id = a.scorecard_measure_id ? String(a.scorecard_measure_id) : '';
    form.parent_id = a.parent_id ? String(a.parent_id) : '';
    form.parent_scorecard_activity_id = String(a.parent_scorecard_activity_id ?? '');
    form.performance_improvement_plan_action_id = String(a.performance_improvement_plan_action_id ?? '');
    form.collection_criteria_set_id = String(a.collection_criteria_set_id ?? '');
    form.unit = a.unit || '';
    form.polarity = a.polarity || '';
    form.scoring_method = a.scoring_method || '';
    form.target_value = a.target_value !== null ? String(a.target_value) : '';
    form.weight_percent = a.weight_percent !== null ? String(a.weight_percent) : '';
    form.start_date = a.start_date || '';
    form.due_date = a.due_date || '';
    form.carried_from_activity_id = a.carried_from_activity_id
      ? String(a.carried_from_activity_id)
      : '';
    form.requires_evidence = a.requires_evidence;
    form.is_continuous = a.is_continuous;
    form.means_of_verification = a.means_of_verification || '';
    form.remark = a.remark || '';
    form.carry_reason = a.carry_reason || '';

    const existingAsgns = getActivityAssignments(a.id);
    assignmentRows.value =
      existingAsgns.length > 0
        ? existingAsgns.map((asgn) => {
            let holder_type: AssignmentHolderType = 'employee';
            let holder_id = '';
            if (asgn.employee_id) {
              holder_type = 'employee';
              holder_id = String(asgn.employee_id);
            } else if (asgn.job_position_id) {
              holder_type = 'job_position';
              holder_id = String(asgn.job_position_id);
            } else if (asgn.organization_unit_id) {
              holder_type = 'organization_unit';
              holder_id = String(asgn.organization_unit_id);
            } else if (asgn.committee_id) {
              holder_type = 'committee';
              holder_id = String(asgn.committee_id);
            }
            return {
              id: asgn.id,
              role: asgn.role,
              holder_type,
              holder_id,
              note: asgn.note || ''
            };
          })
        : [];
    // An older activity may name its owner without a Responsible row
    if (!assignmentRows.value.some((x) => x.role === 'responsible') && (a.responsible_employee_id || a.job_position_id)) {
      assignmentRows.value.unshift({
        id: Date.now(),
        role: 'responsible',
        holder_type: a.responsible_employee_id ? 'employee' : 'job_position',
        holder_id: String(a.responsible_employee_id ?? a.job_position_id),
        note: ''
      });
    }

    const existingTargets = getActivityTargets(a.id);
    targetRows.value =
      existingTargets.length > 0
        ? existingTargets.map((t) => ({
            id: t.id,
            bucket: t.bucket,
            window: `${t.bucket_start}|${t.bucket_end}`,
            target_value: t.target_value ?? ('' as const),
            is_reported: t.actual_value !== null || t.locked_at !== null
          }))
        : [];

    isDraft.value = false;
    isSaved.value = true;
    captureBaseline();
  } else {
    Object.assign(form, emptyForm());
    suggestedStart = form.start_date;
    // The scorecard and plan pages open this form with what the user picked there
    const from = plannableScorecards().find((s) => String(s.id) === route.query.scorecardId);
    if (from) {
      form.scorecard_id = String(from.id);
      form.entity_id = String(from.entity_id);
      const { objectiveId, initiativeId, parentId, group } = route.query;
      if (activityGroupOptions.some((g) => g.value === group)) form.activity_group = group as ActivityGroupType;
      if (objectiveOptions.value.some((o) => o.value === objectiveId)) form.scorecard_objective_id = String(objectiveId);
      if (initiativeOptions.value.some((i) => i.value === initiativeId)) form.strategic_initiative_id = String(initiativeId);
      if (parentActivityOptions.value.some((p) => p.value === parentId)) form.parent_id = String(parentId);
      suggestStart();
    }
    // Continue with what was typed in the short form
    const typed = (key: string) => (typeof route.query[key] === 'string' ? (route.query[key] as string) : '');
    form.name = typed('name');
    if (typed('start')) form.start_date = typed('start');
    form.due_date = typed('due');
    form.target_value = typed('target');
    form.is_continuous = typed('continuous') === '1';

    assignmentRows.value = [];
    targetRows.value = [];
    if (typed('ownerId')) ownerId.value = typed('ownerId');
    isDraft.value = false;
    isSaved.value = false;
  }

  // Links already chosen stay in sight
  linksOpen.value = Boolean(
    form.scorecard_measure_id || form.parent_id || form.parent_scorecard_activity_id || form.carried_from_activity_id ||
      (form.strategic_initiative_id && form.activity_group !== 'initiative')
  );

  nextTick(() => {
    isHydrating.value = false;
  });
}

onMounted(() => {
  hydrateForm();
  if ((props.tab ?? route.query.tab) === 'targets') activeTab.value = 'targets';
});

watch(editId, () => {
  hydrateForm();
});

const breadcrumbItems = computed<BreadcrumbItem[]>(() => {
  if (isEditMode.value && existingActivity.value) {
    return [
      { label: 'Action Plans', to: '/pms/action-plans' },
      { label: existingActivity.value.name, to: `/pms/action-plans?activity=${existingActivity.value.id}` },
      { label: 'Edit' }
    ];
  }
  return [
    { label: 'Action Plans', to: '/pms/action-plans' },
    { label: 'Create Activity' }
  ];
});

function clearForm() {
  clearProblems();
  Object.keys(errors).forEach((k) => delete errors[k]);
  Object.assign(form, emptyForm());
  suggestedStart = form.start_date;
  assignmentRows.value = [];
  targetRows.value = [];
  isDraft.value = false;
  isSaved.value = false;
  toast.info('Form cleared.');
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.name.trim()) errors.name = 'Enter an activity name.';
  if (!form.entity_id) errors.entity_id = 'Select an entity.';
  if (!form.scorecard_id) errors.scorecard_id = 'Select a scorecard.';
  if (!form.activity_group) errors.activity_group = 'Select a group.';

  if (form.activity_group === 'objective' && !form.scorecard_objective_id) {
    errors.scorecard_objective_id = 'Select the scorecard objective served by this activity.';
  }
  if (form.activity_group === 'initiative' && !form.strategic_initiative_id) {
    errors.strategic_initiative_id = 'Select the strategic initiative served by this activity.';
  }
  if (!form.is_continuous && form.start_date && form.due_date && form.due_date < form.start_date) {
    errors.due_date = 'Due date must be on or after start date.';
  }
  const weight = Number(form.weight_percent || 0);
  if (weight < 0 || weight > 100) errors.weight_percent = 'Enter a weight from 0 to 100.';
  if (Number(form.target_value || 0) < 0) errors.target_value = 'Enter a target of 0 or more.';
  if (form.carried_from_activity_id && !hasCarryReasonText.value) {
    errors.carry_reason = 'Provide a carry-over reason when continuing an earlier activity.';
  }

  return errors;
}

/** One problem per bad row: names every empty field, else the first rule the row breaks. */
function rowProblem(
  section: 'assignments' | 'targets',
  id: number | string,
  index: number,
  missing: Array<[isMissing: boolean, key: string, label: string]>,
  broken: Array<[key: string, text: string | undefined]> = []
): ChecklistProblem[] {
  const empty = missing.filter(([isMissing]) => isMissing);
  const rule = broken.find(([, text]) => Boolean(text));
  if (empty.length === 0 && !rule) return [];
  const labels = empty.map(([, , label]) => label).join(', ').replace(/, ([^,]+)$/, ' and $1');
  const key = empty.length > 0 ? empty[0][1] : rule![0];
  const text = empty.length > 0 ? `fill in ${labels}` : rule![1]!.replace(/\.$/, '');
  return [
    {
      id: `${section}-${id}`,
      text: `Line ${index + 1}: ${text}.`,
      go: () => {
        activeTab.value = section;
        focusProblemTarget(...rowTargets(section, index, key));
      }
    }
  ];
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectProblems(): ChecklistProblem[] {
  const found = collectErrors();
  const problems = fieldProblems(found, () => {
    activeTab.value = 'details';
    if (found.weight_percent) scoringOpen.value = true;
  });

  assignmentRows.value.forEach((r, idx) => {
    problems.push(
      ...rowProblem('assignments', r.id, idx, [
        [!r.role, 'role', 'Role'],
        [!r.holder_type, 'holder_type', 'Type'],
        [!r.holder_id, 'holder_id', holderLabel(r.holder_type)]
      ], [['holder_id', getPartyError(r)]])
    );
  });
  if (accountableCount.value > 1) {
    problems.push({
      id: 'accountable',
      text: 'Keep only one Accountable party on the Roles tab.',
      go: () => {
        activeTab.value = 'assignments';
        const second = assignmentRows.value.filter((r) => r.role === 'accountable')[1];
        focusProblemTarget(
          ...rowTargets('assignments', second ? assignmentRows.value.indexOf(second) : 0, 'role')
        );
      }
    });
  }

  targetRows.value.forEach((t, idx) => {
    if (t.is_reported) return;
    problems.push(
      ...rowProblem('targets', t.id, idx, [
        [!t.bucket, 'bucket', 'Interval'],
        [!t.window, 'window', 'Dates'],
        [String(t.target_value ?? '') === '', 'target_value', 'Target']
      ], [['bucket', getBucketError(t)], ['window', getWindowError(t)]])
    );
  });

  return problems;
}

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() => collectProblems());

/** An inline error goes away once its field is fixed, in step with the checklist. */
watch(
  form,
  () => {
    const left: Record<string, string> = collectErrors();
    Object.keys(errors).forEach((key) => {
      if (!left[key]) delete errors[key];
    });
  },
  { deep: true }
);

function validate(): boolean {
  Object.keys(errors).forEach((k) => delete errors[k]);
  Object.assign(errors, collectErrors());
  if (Object.keys(errors).length > 0) activeTab.value = 'details';
  return checkProblems();
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Links and owner, saved the same way on create and edit. */
const linkedFields = () => ({
  responsible_employee_id: owner.value.employee_id,
  job_position_id: owner.value.job_position_id,
  parent_scorecard_activity_id: Number(form.parent_scorecard_activity_id) || null,
  performance_improvement_plan_action_id:
    form.activity_group === 'learning_growth' ? Number(form.performance_improvement_plan_action_id) || null : null,
  collection_criteria_set_id: Number(form.collection_criteria_set_id) || null
});

function saveActivity() {
  if (!validate()) return;
  const carriedBefore = existingActivity.value?.carried_from_activity_id ?? null;

  const stamp = todayIso();
  const entId = Number(form.entity_id);
  const scId = Number(form.scorecard_id);
  const actorName = signedInName();

  let actId: number;

  if (isEditMode.value && existingActivity.value) {
    const rec = existingActivity.value;
    actId = rec.id;
    rec.name = form.name.trim();
    rec.entity_id = entId;
    rec.scorecard_id = scId;
    rec.activity_group = form.activity_group;
    rec.scorecard_objective_id = Number(form.scorecard_objective_id) || null;
    rec.strategic_initiative_id = Number(form.strategic_initiative_id) || null;
    rec.scorecard_measure_id = form.scorecard_measure_id
      ? Number(form.scorecard_measure_id)
      : null;
    rec.parent_id = form.parent_id ? Number(form.parent_id) : null;
    Object.assign(rec, linkedFields());
    rec.unit = form.unit || null;
    rec.polarity = form.polarity || null;
    rec.scoring_method = form.scoring_method || null;
    rec.target_value = form.target_value !== '' ? Number(form.target_value) : null;
    rec.weight_percent = form.weight_percent !== '' ? Number(form.weight_percent) : null;
    rec.is_continuous = form.is_continuous;
    rec.start_date = form.is_continuous ? null : form.start_date || null;
    rec.due_date = form.is_continuous ? null : form.due_date || null;
    rec.carried_from_activity_id = form.carried_from_activity_id
      ? Number(form.carried_from_activity_id)
      : null;
    rec.carry_reason =
      form.carried_from_activity_id && hasCarryReasonText.value ? form.carry_reason : null;
    rec.requires_evidence = form.requires_evidence;
    rec.means_of_verification = hasMeansText.value ? form.means_of_verification : null;
    rec.remark = hasRemarkText.value ? form.remark : null;
    rec.logs.unshift({
      id: Date.now(),
      category: 'lifecycle',
      actor: actorName,
      action: 'updated this activity, its roles and its targets.',
      changed_at: stamp
    });
  } else {
    actId = addActivity(
      {
        name: form.name.trim(),
        entity_id: entId,
        scorecard_id: scId,
        activity_group: form.activity_group,
        scorecard_objective_id: Number(form.scorecard_objective_id) || null,
        strategic_initiative_id: Number(form.strategic_initiative_id) || null,
        scorecard_measure_id: form.scorecard_measure_id
          ? Number(form.scorecard_measure_id)
          : null,
        parent_id: form.parent_id ? Number(form.parent_id) : null,
        ...linkedFields(),
        unit: form.unit || null,
        polarity: form.polarity || null,
        scoring_method: form.scoring_method || null,
        target_value: form.target_value !== '' ? Number(form.target_value) : null,
        weight_percent: form.weight_percent !== '' ? Number(form.weight_percent) : null,
        is_continuous: form.is_continuous,
        start_date: form.is_continuous ? null : form.start_date || null,
        due_date: form.is_continuous ? null : form.due_date || null,
        carried_from_activity_id: form.carried_from_activity_id
          ? Number(form.carried_from_activity_id)
          : null,
        carry_reason:
          form.carried_from_activity_id && hasCarryReasonText.value ? form.carry_reason : null,
        requires_evidence: form.requires_evidence,
        means_of_verification: hasMeansText.value ? form.means_of_verification : null,
        remark: hasRemarkText.value ? form.remark : null,
        activity_state: 'planned'
      },
      actorName
    ).id;
  }

  // Replace RACI assignments for this activity (filtering untouched blank holder_id rows)
  scorecardActivityAssignmentsStore.value =
    scorecardActivityAssignmentsStore.value.filter(
      (a) => a.scorecard_activity_id !== actId
    );
  const validAssignments = assignmentRows.value.filter((r) => Boolean(r.holder_id));
  validAssignments.forEach((r, idx) => {
    const hId = Number(r.holder_id);
    scorecardActivityAssignmentsStore.value.push({
      id: Date.now() + idx + 10,
      entity_id: entId,
      scorecard_activity_id: actId,
      role: r.role as ActivityRoleType,
      employee_id: r.holder_type === 'employee' ? hId : null,
      job_position_id: r.holder_type === 'job_position' ? hId : null,
      organization_unit_id: r.holder_type === 'organization_unit' ? hId : null,
      committee_id: r.holder_type === 'committee' ? hId : null,
      note: r.note.trim() || null,
      order: idx + 1,
      state: 'active'
    });
  });

  // Results are never typed here, so a reported target always stays as it is
  const listed = new Set(targetRows.value.map((t) => t.id));
  scorecardActivityTargetsStore.value = scorecardActivityTargetsStore.value.filter(
    (t) => t.scorecard_activity_id !== actId || t.actual_value !== null || t.locked_at !== null || listed.has(t.id)
  );
  targetRows.value.forEach((t, idx) => {
    const { start, end } = toWindow(t.window);
    const saved = scorecardActivityTargetsStore.value.find((x) => x.id === t.id && x.scorecard_activity_id === actId);
    if (saved) {
      if (t.is_reported || saved.actual_value !== null || saved.locked_at) return;
      Object.assign(saved, {
        bucket: t.bucket,
        bucket_start: start,
        bucket_end: end,
        target_value: Number(t.target_value)
      });
      return;
    }
    scorecardActivityTargetsStore.value.push({
      id: Date.now() + idx + 100,
      entity_id: entId,
      scorecard_activity_id: actId,
      bucket: t.bucket as TargetBucket,
      bucket_start: start,
      bucket_end: end,
      target_value: Number(t.target_value),
      actual_value: null,
      achievement_percent: null,
      problems: null,
      solutions: null,
      reported_at: null,
      reported_by_employee_id: null,
      progress_report_id: null,
      locked_at: null,
      locked_by_employee_id: null,
      correction_reason: null,
      corrected_by_employee_id: null,
      correction_approved_by_employee_id: null,
      corrected_at: null,
      state: 'active'
    });
  });

  const saved = scorecardActivitiesStore.value.find((a) => a.id === actId)!;
  if (!isEditMode.value) addTotalTarget(saved);
  // Polarity decides which way the percentage runs
  getActivityTargets(actId).forEach((t) => {
    if (!t.locked_at) t.achievement_percent = activityAchievement(t.actual_value, t.target_value, saved.polarity);
  });
  rollUpActuals(actId);

  const carried = scorecardActivitiesStore.value.find((a) => a.id === saved.carried_from_activity_id);
  if (carried && carried.id !== carriedBefore) {
    changeActivityState(carried, 'carried_over', stripRichHtml(form.carry_reason));
  }
  const passedDown = passDownToDoers(saved);

  isHydrating.value = true;
  isSaved.value = true;
  nextTick(() => {
    isHydrating.value = false;
  });

  toast.success(isEditMode.value ? 'Activity updated.' : 'Activity created.');
  if (passedDown.length) toast.info(`Also added to ${getEmployeeRefById(passedDown[0].responsible_employee_id)?.name ?? 'the owner'}'s own scorecard.`);
  if (inDrawer.value) return emit('saved');
  // Action Plans lists only the user's own work, so someone else's activity opens on its scorecard
  const onList = !route.query.scorecardId && myRoleOn(saved, SIGNED_IN_EMPLOYEE_ID);
  router.push(onList ? '/pms/action-plans' : `/pms/scorecards/${scId}?tab=plan`);
}

defineExpose({ isSaved });
</script>

<template>
  <div class="create-page">
    <!-- Transparent Top Breadcrumb Bar with Sealed SaveStateBadge -->
    <div class="create-top-bar">
      <SaveStateBadge v-if="inDrawer" :isSaved="isSaved" :isDraft="isDraft" />
      <AppBreadcrumb v-else :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="isDraft" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <FormClearUndoButton
          :is-undo="canUndo"
          size="md"
          @clear="clearForm"
          @undo="undoChanges"
        />

        <AppButton variant="primary" size="md" @click="saveActivity">
          Save
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      action-label="Save"
      @select="goToProblem"
      @action="saveActivity"
      @close="clearProblems"
    />

    <div class="tabs-row">
      <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" :showCount="true" />
    </div>

    <!-- TAB 1: ACTIVITY DETAILS (Titleless 3-Column Form Cards + Collapsed Narratives) -->
    <div v-if="activeTab === 'details'" class="form-stack">
      <!-- Card 1: Core Identity, Anchor & Responsibility -->
      <section class="form-card">
        <div class="form-grid-3">
          <FormEntitySelect
            v-model="form.entity_id"
            label="Entity"
            placeholder="Select Entity"
            :options="entityOptions"
            :error="errors.entity_id"
            data-problem="entity_id"
            required
            :teleport="true"
            @update:model-value="onEntityChanged"
          />

          <FormSelect
            v-model="form.scorecard_id"
            label="Scorecard"
            placeholder="Select Scorecard"
            :options="scorecardOptions"
            :error="errors.scorecard_id"
            data-problem="scorecard_id"
            required
            :teleport="true"
            @update:model-value="onScorecardChanged"
          />

          <FormSelect
            v-model="form.activity_group"
            label="Group"
            placeholder="Select Group"
            :options="activityGroupOptions"
            :error="errors.activity_group"
            data-problem="activity_group"
            required
            :teleport="true"
          />

          <FormSelect
            v-if="form.activity_group === 'initiative'"
            v-model="form.strategic_initiative_id"
            label="Initiative"
            placeholder="Select Initiative"
            :options="initiativeOptions"
            :error="errors.strategic_initiative_id"
            data-problem="strategic_initiative_id"
            required
            :teleport="true"
            @update:model-value="delete errors.strategic_initiative_id"
          />

          <FormSelect
            v-if="form.activity_group === 'learning_growth'"
            v-model="form.performance_improvement_plan_action_id"
            label="Improvement Plan Action"
            placeholder="Select Action"
            :options="improvementActionOptions"
            :hint="
              form.scorecard_id && improvementActionOptions.length === 0
                ? 'The person on this scorecard has no improvement plan.'
                : ''
            "
            :clearable="true"
            :teleport="true"
          />

          <BaseTooltip block text="Select a scorecard first." :disabled="Boolean(form.scorecard_id)">
            <FormSelect
              v-model="form.scorecard_objective_id"
              label="Objective"
              placeholder="Select Objective"
              :options="objectiveOptions"
              :disabled="!form.scorecard_id"
              :error="errors.scorecard_objective_id"
              data-problem="scorecard_objective_id"
              :required="form.activity_group === 'objective'"
              :clearable="form.activity_group !== 'objective'"
              :teleport="true"
              @update:model-value="onObjectiveChanged"
            />
          </BaseTooltip>

          <FormInput
            v-model="form.name"
            label="Name"
            :error="errors.name"
            data-problem="name"
            required
            @update:model-value="delete errors.name"
          />

          <FormInput
            v-model="form.target_value"
            type="number"
            label="Target"
            hint="Leave empty if the work is not counted. Split it by date on the Targets tab."
            :min="0"
            :error="errors.target_value"
            data-problem="target_value"
          />

          <FormSelect
            v-if="canPickOwner"
            v-model="ownerId"
            label="Owner"
            placeholder="Select Employee"
            :options="getHolderOptionsForType('employee')"
            :clearable="true"
            :teleport="true"
          />
          <FormInput
            v-else
            :model-value="owner.label"
            label="Owner"
            :hint="selectedScorecard?.employee_id ? 'The person on this scorecard.' : 'Set by the first Responsible party on the Roles tab.'"
            disabled
          />

        </div>

        <div>
          <FormCheckboxCard
            class="schedule-card"
            v-model="form.is_continuous"
            label="Continuous"
            description="Runs for the whole scorecard period, so it needs no start or due date."
            :expand-when-checked="false"
          >
            <div class="date-grid">
              <FormInput v-model="form.start_date" type="date" label="Start Date" :hint="periodHint" />
              <FormInput
                v-model="form.due_date"
                type="date"
                label="Due Date"
                :error="errors.due_date"
                data-problem="due_date"
              />
            </div>
          </FormCheckboxCard>
        </div>
      </section>

      <BaseCollapsible v-model="linksOpen" title="Links" radius="lg">
        <div class="form-grid-3">
          <FormSelect
            v-if="form.activity_group !== 'initiative'"
            v-model="form.strategic_initiative_id"
            label="Initiative"
            placeholder="Select Initiative"
            :options="initiativeOptions"
            :error="errors.strategic_initiative_id"
            data-problem="strategic_initiative_id"
            :clearable="true"
            :teleport="true"
            @update:model-value="delete errors.strategic_initiative_id"
          />

          <BaseTooltip block text="Select a scorecard first." :disabled="Boolean(form.scorecard_id)">
            <FormSelect
              v-model="form.scorecard_measure_id"
              label="Measure"
              placeholder="Select Measure"
              :options="measureOptions"
              :hint="form.scorecard_measure_id ? 'Fills in Scoring below.' : 'The scorecard measure this work helps to reach.'"
              :hint-tone="form.scorecard_measure_id ? 'info' : undefined"
              :disabled="!form.scorecard_id"
              :clearable="true"
              :teleport="true"
              @update:model-value="onMeasureChanged"
            />
          </BaseTooltip>

          <BaseTooltip block text="Select a scorecard first." :disabled="Boolean(form.scorecard_id)">
            <FormSelect
              v-model="form.parent_id"
              label="Parent Activity"
              placeholder="Select Activity"
              :options="parentActivityOptions"
              hint="Choose one if this is a step of a bigger activity."
              :disabled="!form.scorecard_id"
              :clearable="true"
              :teleport="true"
            />
          </BaseTooltip>

          <FormSelect
            v-if="activityAboveOptions.length > 0"
            v-model="form.parent_scorecard_activity_id"
            label="Activity Above"
            placeholder="Select Activity"
            :options="activityAboveOptions"
            hint="The activity on the scorecard above that this one adds up into."
            :clearable="true"
            :teleport="true"
          />

          <BaseTooltip block text="Select a scorecard first." :disabled="Boolean(form.scorecard_id)">
            <FormSelect
              v-model="form.carried_from_activity_id"
              label="Carried From"
              placeholder="Select Activity"
              :options="carryFromOptions"
              :disabled="!form.scorecard_id"
              :hint="form.carried_from_activity_id ? 'Add the Carry Reason below.' : 'Unfinished work from an earlier period that this continues.'"
              :hint-tone="form.carried_from_activity_id ? 'info' : undefined"
              :clearable="true"
              :teleport="true"
            />
          </BaseTooltip>
        </div>
      </BaseCollapsible>

      <section v-if="form.carried_from_activity_id" class="form-card">
        <FormRichText
          v-model="form.carry_reason"
          label="Carry Reason"
          required
          :error="errors.carry_reason"
          data-problem="carry_reason"
          placeholder=""
          :max-length="5000"
          @update:model-value="delete errors.carry_reason"
        />
      </section>

      <!-- Collapsed Optional Narratives -->
      <BaseCollapsible v-model="scoringOpen" title="Scoring" radius="lg">
        <div class="form-grid-3">
          <FormSelect
            v-model="form.unit"
            label="Unit"
            placeholder="Select Unit"
            :options="measureUnitOptions"
            :clearable="true"
            :teleport="true"
          />

          <FormSelect
            v-model="form.polarity"
            label="Polarity"
            placeholder="Select Polarity"
            :options="measurePolarityOptions"
            :clearable="true"
            :teleport="true"
          />

          <FormSelect
            v-model="form.scoring_method"
            label="Method"
            placeholder="Select Method"
            :options="measureScoringOptions"
            :clearable="true"
            :teleport="true"
          />

          <FormInput
            v-model="form.weight_percent"
            type="number"
            label="Weight (%)"
            hint="How much this activity counts in the whole action plan."
            :min="0"
            :max="100"
            :error="errors.weight_percent"
            data-problem="weight_percent"
          />
        </div>
      </BaseCollapsible>

      <BaseCollapsible
        title="Verification"
        :default-open="false"
        radius="lg"
      >
        <FormSelect
          v-model="form.collection_criteria_set_id"
          class="verification-set"
          label="Survey or Checklist"
          placeholder="Select Checklist"
          :options="criteriaSetOptions"
          hint="The form people fill in to prove the work was done."
          :clearable="true"
          :teleport="true"
        />
        <FormRichText
          v-model="form.means_of_verification"
          label="Proof"
          placeholder=""
          :max-length="5000"
        />
        <FormCheckbox
          v-model="form.requires_evidence"
          label="Requires Evidence"
          description="A document must be attached before this can be marked Done."
        />
      </BaseCollapsible>

      <BaseCollapsible
        title="Note"
        :default-open="false"
        radius="lg"
      >
        <FormRichText
          v-model="form.remark"
          placeholder=""
          :max-length="5000"
        />
      </BaseCollapsible>

    </div>

    <!-- TAB 2: ROLES (ScorecardActivityAssignment DynamicSubTable) -->
    <section v-else-if="activeTab === 'assignments'" class="subtable-card" data-problem="assignments">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Roles</h3>
          <p class="subtable-subtitle">
            Assign Responsible, Accountable, Consulted, Informed, and Support parties for this activity.
          </p>
        </div>
        <div class="subtable-stat-outline">
          <span class="subtable-stat-label">Assigned</span>
          <span class="subtable-stat-value tabular-nums">{{ assignmentRows.length }}</span>
        </div>
      </div>

      <DynamicSubTable
        v-model="assignmentRows"
        :columns="assignmentColumns"
        entityName="Role"
        entityNamePlural="Roles"
        :newRowFactory="createDefaultAssignmentRow"
      >
        <template #expand-modal="{ row }">
          <div class="modal-form-stack">
            <div class="modal-grid-2">
              <FormSelect
                v-model="row.role"
                label="Role"
                placeholder="Select Role"
                :options="activityRoleOptions"
                :error="
                  row.role === 'accountable' && accountableCount > 1
                    ? 'At most one Accountable party is permitted per activity.'
                    : ''
                "
                required
                :teleport="true"
              />
              <FormSelect
                v-model="row.holder_type"
                label="Type"
                placeholder="Select Type"
                :options="holderTypeOptions"
                required
                :teleport="true"
              />
              <BaseTooltip block text="Select a type first." :disabled="Boolean(row.holder_type)">
                <FormSelect
                  v-model="row.holder_id"
                  :label="holderLabel(row.holder_type)"
                  :placeholder="`Select ${holderLabel(row.holder_type)}`"
                  :options="getHolderOptionsForType(row.holder_type)"
                  :disabled="!row.holder_type"
                  :error="getPartyError(row)"
                  required
                  :teleport="true"
                />
              </BaseTooltip>
            </div>

            <FormTextarea
              v-model="row.note"
              label="Note"
              :rows="3"
            />
          </div>
        </template>
      </DynamicSubTable>
    </section>

    <!-- TAB 3: BUCKETS (ScorecardActivityTarget DynamicSubTable) -->
    <section v-else-if="activeTab === 'targets'" class="subtable-card" data-problem="targets">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Targets</h3>
          <p class="subtable-subtitle">
            Split the target over the period. Reported rows keep their results and cannot be changed here.
          </p>
        </div>
        <div class="target-tools">
          <BaseTooltip :text="splitBlocker" :disabled="!splitBlocker">
            <AppButton variant="secondary-gray" size="md" :disabled="Boolean(splitBlocker)" @click="splitModal?.open()">
              Split Target
              <template #icon-right><ExternalLink :size="15" /></template>
            </AppButton>
          </BaseTooltip>
          <div class="subtable-stat-outline">
            <span class="subtable-stat-label">Planned Sum</span>
            <span class="subtable-stat-value tabular-nums">
              {{ plannedBucketSum }}{{ form.target_value ? ` / ${form.target_value}` : '' }}
            </span>
          </div>
        </div>
      </div>

      <DynamicSubTable
        v-model="targetRows"
        :columns="targetColumns"
        entityName="Target"
        entityNamePlural="Targets"
        :addRowDisabledText="form.scorecard_id ? '' : 'Choose a scorecard on the Details tab first.'"
        :isRowLocked="isReportedRow"
        :rowLockedTitle="REPORTED_TEXT"
        :newRowFactory="createDefaultTargetRow"
      >
        <template #expand-modal="{ row, getRowOptions }">
          <div class="modal-grid-2">
            <BaseTooltip block :text="REPORTED_TEXT" :disabled="!row.is_reported">
              <FormSelect
                v-model="row.bucket"
                label="Interval"
                placeholder="Select Interval"
                :options="getRowOptions('bucket')"
                :disabled="row.is_reported"
                :error="getBucketError(row)"
                required
                :teleport="true"
                @update:model-value="row.window = ''"
              />
            </BaseTooltip>
            <BaseTooltip block :text="row.is_reported ? REPORTED_TEXT : 'Select an interval first.'" :disabled="Boolean(row.bucket) && !row.is_reported">
              <FormSelect
                v-model="row.window"
                label="Dates"
                placeholder="Select Dates"
                :options="windowOptionsFor(row)"
                :disabled="!row.bucket || row.is_reported"
                :error="getWindowError(row)"
                required
                :teleport="true"
              />
            </BaseTooltip>
            <BaseTooltip block :text="REPORTED_TEXT" :disabled="!row.is_reported">
              <FormInput
                v-model="row.target_value"
                type="number"
                label="Target"
                :disabled="row.is_reported"
                required
              />
            </BaseTooltip>
          </div>
        </template>
      </DynamicSubTable>

      <SplitTargetModal
        ref="splitModal"
        :total="Number(form.target_value) || 0"
        :unit="form.unit"
        :buckets="bucketOptions"
        :period="periodWindow"
        :dates="form.is_continuous ? { start: '', end: '' } : { start: form.start_date, end: form.due_date }"
        :reported="reportedTargets"
        :replaced="targetRows.length - reportedTargets.length"
        @split="applySplit"
      />
    </section>
  </div>
</template>

<style scoped>
.target-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.create-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-family: var(--qmt-font-family-sans);
}

.create-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: transparent;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tabs-row {
  display: flex;
  align-items: center;
}

.form-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-card,
.subtable-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

/* Two columns of the form plus the box's own padding and border, so each date is as wide as the inputs above */
.schedule-card {
  box-sizing: border-box;
  width: calc((100% - 40px) * 2 / 3 + 20px + 34px);
}

.date-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: 20px;
}

.subtable-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.subtable-heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.subtable-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  line-height: 24px;
  color: var(--alias-color-text-secondary, #404040);
}

.subtable-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

.subtable-stat-outline {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  padding: 6px 12px;
}

.subtable-stat-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.subtable-stat-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.verification-set {
  max-width: 420px;
  margin-bottom: 16px;
}

.modal-form-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 960px) {
  .form-grid-3,
  .date-grid,
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }

  .schedule-card {
    width: 100%;
  }
}
</style>
