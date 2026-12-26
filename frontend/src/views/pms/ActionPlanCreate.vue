<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ClipboardList, Users, CalendarRange } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseTabs, { type TabItem } from '../../components/common/navigation/BaseTabs.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { pmsEntitiesCatalog } from './performancePeriodData';
import {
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
  getPeriodRefById,
  getEmployeeRefById,
  type MeasureUnitType,
  type MeasurePolarity,
  type MeasureScoringMethod,
  type TargetBucket
} from './scorecardData';
import {
  scorecardActivitiesStore,
  scorecardActivityAssignmentsStore,
  scorecardActivityTargetsStore,
  activityGroupOptions,
  activityRoleOptions,
  activityBucketOptions,
  getActivityAssignments,
  getActivityTargets,
  type ActivityGroupType,
  type ActivityRoleType,
  type ScorecardActivityRecord
} from './actionPlanData';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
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

const form = reactive({
  name: '',
  entity_id: '',
  scorecard_id: '',
  activity_group: 'objective' as ActivityGroupType,
  scorecard_objective_id: '',
  strategic_initiative_id: '',
  scorecard_measure_id: '',
  parent_id: '',
  responsible_employee_id: '',
  job_position_id: '',
  unit: '' as MeasureUnitType | '',
  polarity: '' as MeasurePolarity | '',
  scoring_method: '' as MeasureScoringMethod | '',
  target_value: '',
  weight_percent: '',
  start_date: '',
  due_date: '',
  carried_from_activity_id: '',
  requires_evidence: false,
  is_continuous: false,
  means_of_verification: '',
  remark: '',
  carry_reason: ''
});

const errors = reactive<Record<string, string>>({});

type AssignmentHolderType = 'employee' | 'job_position' | 'organization_unit' | 'committee';

interface AssignmentDraftRow {
  id: number;
  role: ActivityRoleType;
  holder_type: AssignmentHolderType;
  holder_id: string;
  note: string;
}

interface TargetDraftRow {
  id: number;
  bucket: TargetBucket;
  bucket_start: string;
  bucket_end: string;
  target_value: number | '';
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
    label: 'Buckets',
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
  return scorecardsStore.value
    .filter((s) => s.state === 'active' && (!entId || s.entity_id === entId))
    .map((s) => ({
      value: String(s.id),
      label: `${s.code} — ${s.name}`
    }));
});

const objectiveOptions = computed(() => {
  const scId = Number(form.scorecard_id);
  return scorecardObjectivesStore.value
    .filter((o) => !scId || o.scorecard_id === scId)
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
      .filter((o) => !scId || o.scorecard_id === scId)
      .map((o) => o.id)
  );
  return scorecardMeasuresStore.value
    .filter((m) => objIds.has(m.scorecard_objective_id))
    .map((m) => ({
      value: String(m.id),
      label: m.name
    }));
});

const parentActivityOptions = computed(() => {
  const scId = Number(form.scorecard_id);
  return scorecardActivitiesStore.value
    .filter((a) => (!scId || a.scorecard_id === scId) && a.id !== editId.value)
    .map((a) => ({
      value: String(a.id),
      label: a.name
    }));
});

const carryFromOptions = computed(() => {
  const entId = Number(form.entity_id);
  return scorecardActivitiesStore.value
    .filter((a) => (!entId || a.entity_id === entId) && a.id !== editId.value)
    .map((a) => ({
      value: String(a.id),
      label: a.name
    }));
});

const employeeOptions = computed(() => {
  const entId = Number(form.entity_id);
  return pmsEmployeesCatalog
    .filter((e) => !entId || e.entity_id === entId)
    .map((e) => ({
      value: String(e.id),
      label: `${e.name} (${e.title})`
    }));
});

const jobPositionOptions = computed(() =>
  pmsJobPositionsCatalog.map((p) => ({
    value: String(p.id),
    label: `${p.name} (${p.code})`
  }))
);

// ─── Tab 2: RACI Assignments DynamicSubTable ─────────────────────────────────

const holderTypeOptions = [
  { value: 'employee', label: 'Employee' },
  { value: 'job_position', label: 'Position' },
  { value: 'organization_unit', label: 'Unit' },
  { value: 'committee', label: 'Committee' }
];

function getHolderOptionsForType(holderType: AssignmentHolderType) {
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
    .map((e) => ({
      value: String(e.id),
      label: `${e.name} (${e.title})`
    }));
}

const accountableCount = computed(
  () => assignmentRows.value.filter((r) => r.role === 'accountable').length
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
    label: 'Party',
    type: 'select',
    placeholder: 'Select Party',
    minWidth: '240px',
    rowOptions: (row) => getHolderOptionsForType((row.holder_type || 'employee') as AssignmentHolderType)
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
    role: 'responsible',
    holder_type: 'employee',
    holder_id: form.responsible_employee_id || '',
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

const targetColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'bucket',
    label: 'Bucket',
    type: 'select',
    options: activityBucketOptions,
    placeholder: 'Select Bucket',
    minWidth: '160px'
  },
  {
    key: 'bucket_start',
    label: 'Start Date',
    type: 'date',
    minWidth: '170px'
  },
  {
    key: 'bucket_end',
    label: 'End Date',
    type: 'date',
    minWidth: '170px'
  },
  {
    key: 'target_value',
    label: 'Target',
    type: 'number',
    min: 0,
    step: 1,
    minWidth: '150px'
  }
]);

function createDefaultTargetRow(): TargetDraftRow {
  return {
    id: Date.now() + Math.floor(Math.random() * 1000),
    bucket: 'quarter',
    bucket_start: form.start_date || '',
    bucket_end: form.due_date || '',
    target_value: form.target_value !== '' ? Number(form.target_value) : ''
  };
}

// ─── Hydration & Reactive Watchers ───────────────────────────────────────────

function onEntityChanged() {
  delete errors.entity_id;
  form.scorecard_id = '';
  form.scorecard_objective_id = '';
  form.strategic_initiative_id = '';
  form.scorecard_measure_id = '';
  form.parent_id = '';
  form.responsible_employee_id = '';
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
  if (sc.employee_id) {
    form.responsible_employee_id = String(sc.employee_id);
  }
  const period = getPeriodRefById(sc.performance_period_id);
  if (period) {
    if (!form.start_date) form.start_date = period.period_start;
    if (!form.due_date) form.due_date = period.period_end;
  }
}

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
    form.responsible_employee_id = a.responsible_employee_id
      ? String(a.responsible_employee_id)
      : '';
    form.job_position_id = a.job_position_id ? String(a.job_position_id) : '';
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

    const existingTargets = getActivityTargets(a.id);
    targetRows.value =
      existingTargets.length > 0
        ? existingTargets.map((t) => ({
            id: t.id,
            bucket: t.bucket,
            bucket_start: t.bucket_start,
            bucket_end: t.bucket_end,
            target_value: Number(t.target_value || 0)
          }))
        : [];

    isDraft.value = false;
    isSaved.value = true;
    captureBaseline();
  } else {
    form.name = '';
    form.entity_id = '';
    form.scorecard_id = '';
    form.activity_group = 'objective';
    form.scorecard_objective_id = '';
    form.strategic_initiative_id = '';
    form.scorecard_measure_id = '';
    form.parent_id = '';
    form.responsible_employee_id = '';
    form.job_position_id = '';
    form.unit = '';
    form.polarity = '';
    form.scoring_method = '';
    form.target_value = '';
    form.weight_percent = '';
    form.start_date = '';
    form.due_date = '';
    form.carried_from_activity_id = '';
    form.requires_evidence = false;
    form.is_continuous = false;
    form.means_of_verification = '';
    form.remark = '';
    form.carry_reason = '';

    assignmentRows.value = [];
    targetRows.value = [];
    isDraft.value = false;
    isSaved.value = false;
  }

  nextTick(() => {
    isHydrating.value = false;
  });
}

onMounted(() => {
  hydrateForm();
});

watch(editId, () => {
  hydrateForm();
});

const breadcrumbItems = computed<BreadcrumbItem[]>(() => {
  if (isEditMode.value && existingActivity.value) {
    return [
      { label: 'Action Plans', to: '/pms/action-plans' },
      { label: existingActivity.value.name, to: `/pms/action-plans/${existingActivity.value.id}` },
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
  form.name = '';
  form.entity_id = '';
  form.scorecard_id = '';
  form.activity_group = 'objective';
  form.scorecard_objective_id = '';
  form.strategic_initiative_id = '';
  form.scorecard_measure_id = '';
  form.parent_id = '';
  form.responsible_employee_id = '';
  form.job_position_id = '';
  form.unit = '';
  form.polarity = '';
  form.scoring_method = '';
  form.target_value = '';
  form.weight_percent = '';
  form.start_date = '';
  form.due_date = '';
  form.carried_from_activity_id = '';
  form.requires_evidence = false;
  form.is_continuous = false;
  form.means_of_verification = '';
  form.remark = '';
  form.carry_reason = '';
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
  const problems = fieldProblems(collectErrors(), () => {
    activeTab.value = 'details';
  });

  assignmentRows.value.forEach((r, idx) => {
    problems.push(
      ...rowProblem('assignments', r.id, idx, [
        [!r.role, 'role', 'Role'],
        [!r.holder_type, 'holder_type', 'Type'],
        [!r.holder_id, 'holder_id', 'Party']
      ])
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
    problems.push(
      ...rowProblem('targets', t.id, idx, [
        [!t.bucket, 'bucket', 'Bucket'],
        [!t.bucket_start, 'bucket_start', 'Start Date'],
        [!t.bucket_end, 'bucket_end', 'End Date'],
        [String(t.target_value ?? '') === '', 'target_value', 'Target']
      ])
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

function saveActivity() {
  if (!validate()) return;

  const stamp = todayIso();
  const entId = Number(form.entity_id);
  const scId = Number(form.scorecard_id);
  const actorName =
    getEmployeeRefById(Number(form.responsible_employee_id))?.name || 'Plan Owner';

  let actId: number;

  if (isEditMode.value && existingActivity.value) {
    const rec = existingActivity.value;
    actId = rec.id;
    rec.name = form.name.trim();
    rec.entity_id = entId;
    rec.scorecard_id = scId;
    rec.activity_group = form.activity_group;
    rec.scorecard_objective_id =
      form.activity_group !== 'initiative' && form.scorecard_objective_id
        ? Number(form.scorecard_objective_id)
        : null;
    rec.strategic_initiative_id =
      form.activity_group === 'initiative' && form.strategic_initiative_id
        ? Number(form.strategic_initiative_id)
        : null;
    rec.scorecard_measure_id = form.scorecard_measure_id
      ? Number(form.scorecard_measure_id)
      : null;
    rec.parent_id = form.parent_id ? Number(form.parent_id) : null;
    rec.responsible_employee_id = form.responsible_employee_id
      ? Number(form.responsible_employee_id)
      : null;
    rec.job_position_id = form.job_position_id ? Number(form.job_position_id) : null;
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
      action: 'updated activity definition, RACI roles, and time-bucket schedule.',
      changed_at: stamp
    });
  } else {
    actId =
      scorecardActivitiesStore.value.reduce((max, a) => Math.max(max, a.id), 0) + 1;
    const created: ScorecardActivityRecord = {
      id: actId,
      name: form.name.trim(),
      entity_id: entId,
      scorecard_id: scId,
      activity_group: form.activity_group,
      scorecard_objective_id:
        form.activity_group !== 'initiative' && form.scorecard_objective_id
          ? Number(form.scorecard_objective_id)
          : null,
      strategic_initiative_id:
        form.activity_group === 'initiative' && form.strategic_initiative_id
          ? Number(form.strategic_initiative_id)
          : null,
      scorecard_measure_id: form.scorecard_measure_id
        ? Number(form.scorecard_measure_id)
        : null,
      parent_id: form.parent_id ? Number(form.parent_id) : null,
      parent_scorecard_activity_id: null,
      responsible_employee_id: form.responsible_employee_id
        ? Number(form.responsible_employee_id)
        : null,
      job_position_id: form.job_position_id ? Number(form.job_position_id) : null,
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
      activity_state: 'planned',
      order: scorecardActivitiesStore.value.length + 1,
      state: 'active',
      logs: [
        {
          id: Date.now(),
          category: 'lifecycle',
          actor: actorName,
          action: 'created action plan activity and time-bucket schedule.',
          changed_at: stamp
        }
      ]
    };
    scorecardActivitiesStore.value.unshift(created);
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
      role: r.role,
      employee_id: r.holder_type === 'employee' ? hId : null,
      job_position_id: r.holder_type === 'job_position' ? hId : null,
      organization_unit_id: r.holder_type === 'organization_unit' ? hId : null,
      committee_id: r.holder_type === 'committee' ? hId : null,
      note: r.note.trim() || null,
      order: idx + 1,
      state: 'active'
    });
  });

  // Replace open time-bucket targets (preserving any locked historical buckets on edit)
  const lockedExisting = scorecardActivityTargetsStore.value.filter(
    (t) => t.scorecard_activity_id === actId && t.locked_at !== null
  );
  const lockedStarts = new Set(lockedExisting.map((t) => `${t.bucket}:${t.bucket_start}`));
  scorecardActivityTargetsStore.value = scorecardActivityTargetsStore.value.filter(
    (t) => t.scorecard_activity_id !== actId || t.locked_at !== null
  );

  targetRows.value
    .filter((t) => Boolean(t.bucket_start && t.bucket_end))
    .forEach((t, idx) => {
      const key = `${t.bucket}:${t.bucket_start}`;
      if (lockedStarts.has(key)) return;
      scorecardActivityTargetsStore.value.push({
        id: Date.now() + idx + 100,
        entity_id: entId,
        scorecard_activity_id: actId,
        bucket: t.bucket,
        bucket_start: t.bucket_start,
        bucket_end: t.bucket_end,
        target_value: Number(t.target_value || 0),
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

  isHydrating.value = true;
  isSaved.value = true;
  nextTick(() => {
    isHydrating.value = false;
  });

  toast.success(isEditMode.value ? 'Activity updated.' : 'Activity created.');
  router.push('/pms/action-plans');
}
</script>

<template>
  <div class="create-page">
    <!-- Transparent Top Breadcrumb Bar with Sealed SaveStateBadge -->
    <div class="create-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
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

          <FormInput
            v-model="form.name"
            label="Name"
            :error="errors.name"
            data-problem="name"
            required
            @update:model-value="delete errors.name"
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
            v-if="form.activity_group !== 'initiative'"
            v-model="form.scorecard_objective_id"
            label="Objective"
            placeholder="Select Objective"
            :options="objectiveOptions"
            :error="errors.scorecard_objective_id"
            data-problem="scorecard_objective_id"
            :required="form.activity_group === 'objective'"
            :teleport="true"
            @update:model-value="delete errors.scorecard_objective_id"
          />

          <FormSelect
            v-else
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
            v-model="form.scorecard_measure_id"
            label="Measure"
            placeholder="Select Measure"
            :options="measureOptions"
            :clearable="true"
            :teleport="true"
          />

          <FormSelect
            v-model="form.parent_id"
            label="Parent Activity"
            placeholder="Select Activity"
            :options="parentActivityOptions"
            :clearable="true"
            :teleport="true"
          />

          <FormSelect
            v-model="form.responsible_employee_id"
            label="Owner"
            placeholder="Select Employee"
            :options="employeeOptions"
            :clearable="true"
            :teleport="true"
          />

          <FormSelect
            v-model="form.job_position_id"
            label="Position"
            placeholder="Select Position"
            :options="jobPositionOptions"
            :clearable="true"
            :teleport="true"
          />
        </div>
      </section>

      <!-- Card 2: Measurement, Weight, Schedule & Governance Checkboxes -->
      <section class="form-card">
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
            v-model="form.target_value"
            type="number"
            label="Target"
          />

          <FormInput
            v-model="form.weight_percent"
            type="number"
            label="Weight (%)"
          />

          <FormSelect
            v-model="form.carried_from_activity_id"
            label="Carried From"
            placeholder="Select Activity"
            :options="carryFromOptions"
            :hint="form.carried_from_activity_id ? 'Add the Carry Reason below.' : ''"
            hint-tone="info"
            :clearable="true"
            :teleport="true"
          />

          <FormInput
            v-model="form.start_date"
            type="date"
            label="Start Date"
            :disabled="form.is_continuous"
          />

          <FormInput
            v-model="form.due_date"
            type="date"
            label="Due Date"
            :disabled="form.is_continuous"
            :error="errors.due_date"
            data-problem="due_date"
          />
        </div>

        <div class="controls-checkbox-grid">
          <FormCheckbox
            v-model="form.requires_evidence"
            label="Requires Evidence"
            description="Completion cannot be marked Done without a supporting verification record."
          />

          <FormCheckbox
            v-model="form.is_continuous"
            label="Continuous"
            description="Runs throughout the entire performance period without fixed start and finish dates."
          />
        </div>
      </section>

      <!-- Collapsed Optional Narratives -->
      <BaseCollapsible
        title="Verification"
        :default-open="false"
        radius="lg"
      >
        <FormRichText
          v-model="form.means_of_verification"
          placeholder=""
          :max-length="5000"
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
              <FormSelect
                v-model="row.holder_id"
                label="Party"
                placeholder="Select Party"
                :options="getHolderOptionsForType(row.holder_type)"
                required
                :teleport="true"
              />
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
          <h3 class="subtable-title">Buckets</h3>
          <p class="subtable-subtitle">
            Break down the period target into quarter, month, week, or working-day execution buckets.
          </p>
        </div>
        <div class="subtable-stat-outline">
          <span class="subtable-stat-label">Planned Sum</span>
          <span class="subtable-stat-value tabular-nums">
            {{ plannedBucketSum }}{{ form.target_value ? ` / ${form.target_value}` : '' }}
          </span>
        </div>
      </div>

      <DynamicSubTable
        v-model="targetRows"
        :columns="targetColumns"
        entityName="Bucket"
        entityNamePlural="Buckets"
        :newRowFactory="createDefaultTargetRow"
      >
        <template #expand-modal="{ row }">
          <div class="modal-grid-2">
            <FormSelect
              v-model="row.bucket"
              label="Bucket"
              placeholder="Select Bucket"
              :options="activityBucketOptions"
              required
              :teleport="true"
            />
            <FormInput
              v-model="row.target_value"
              type="number"
              label="Target"
              required
            />
            <FormInput
              v-model="row.bucket_start"
              type="date"
              label="Start Date"
              required
            />
            <FormInput
              v-model="row.bucket_end"
              type="date"
              label="End Date"
              required
            />
          </div>
        </template>
      </DynamicSubTable>
    </section>
  </div>
</template>

<style scoped>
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

.controls-checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px 16px;
  padding-top: 4px;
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
  .controls-checkbox-grid,
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
