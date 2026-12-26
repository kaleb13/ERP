<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Activity, ShieldCheck } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseTabs, { type TabItem } from '../../components/common/navigation/BaseTabs.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { todayIso } from '../../utils/dateFormat';
import { pmsEntitiesCatalog } from './performancePeriodData';
import {
  scorecardsStore,
  scorecardObjectivesStore,
  scorecardMeasuresStore,
  scorecardMeasureTargetsStore,
  pmsEmployeesCatalog,
  getPeriodRefById,
  type TargetBucket
} from './scorecardData';
import { activityBucketOptions } from './actionPlanData';
import {
  scorecardMeasureActualsStore,
  scorecardMeasureActualApprovalsStore,
  actualSourceOptions,
  measureSignoffRoleOptions,
  getActualApprovals,
  computeMeasureAchievementPercent,
  resolveStatusBand,
  getFrameworkIdForScorecard,
  generateMeasureActualCode,
  type ActualSourceType,
  type MeasureSignoffRole,
  type ScorecardMeasureActualRecord
} from './measureActualData';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => Boolean(editId.value));

const existingActual = computed<ScorecardMeasureActualRecord | null>(() =>
  editId.value
    ? scorecardMeasureActualsStore.value.find((r) => r.id === editId.value) || null
    : null
);

// ─── SaveStateBadge Contract ─────────────────────────────────────────────────
const isSaved = ref(false);
const isDraft = ref(false);
const isHydrating = ref(false);

type ActualFormTab = 'details' | 'signoff';
const activeTab = ref<ActualFormTab>('details');

const commentaryOpen = ref(false);
const problemsOpen = ref(false);
const solutionsOpen = ref(false);

const form = reactive({
  entity_id: '',
  scorecard_id: '',
  scorecard_measure_id: '',
  bucket: '' as TargetBucket | '',
  bucket_start: '',
  bucket_end: '',
  target_value: '',
  actual_value: '',
  entered_by_employee_id: '',
  source_type: '' as ActualSourceType | '',
  commentary: '',
  problems: '',
  solutions: ''
});

const errors = reactive<Record<string, string>>({});

interface SignoffDraftRow {
  id: number;
  role: MeasureSignoffRole | '';
  assigned_employee_id: string;
  note: string;
}

const signoffRows = ref<SignoffDraftRow[]>([]);

function createDefaultSignoffRow(): SignoffDraftRow {
  return {
    id: Date.now() + Math.floor(Math.random() * 10000),
    role: '',
    assigned_employee_id: '',
    note: ''
  };
}

// ─── Select Options ──────────────────────────────────────────────────────────

const entityOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({ value: String(e.id), label: e.name }))
);

const scorecardOptions = computed(() => {
  const list = form.entity_id
    ? scorecardsStore.value.filter((s) => String(s.entity_id) === form.entity_id)
    : scorecardsStore.value;
  return list.map((s) => ({ value: String(s.id), label: `${s.code} — ${s.name}` }));
});

/** A composite takes no readings of its own; they are recorded on its components. */
const readableMeasures = computed(() => {
  const composites = new Set(scorecardMeasuresStore.value.map((m) => m.component_of_id));
  return scorecardMeasuresStore.value.filter((m) => !composites.has(m.id));
});

const measureOptions = computed(() => {
  if (!form.scorecard_id) {
    return readableMeasures.value.map((m) => ({
      value: String(m.id),
      label: m.name
    }));
  }
  const scId = Number(form.scorecard_id);
  const objIds = new Set(
    scorecardObjectivesStore.value.filter((o) => o.scorecard_id === scId).map((o) => o.id)
  );
  return readableMeasures.value
    .filter((m) => objIds.has(m.scorecard_objective_id))
    .map((m) => ({ value: String(m.id), label: m.name }));
});

const employeeOptions = computed(() => {
  const list = form.entity_id
    ? pmsEmployeesCatalog.filter((e) => String(e.entity_id) === form.entity_id)
    : pmsEmployeesCatalog;
  return list.map((e) => ({ value: String(e.id), label: e.name }));
});

const selectedMeasure = computed(() =>
  form.scorecard_measure_id
    ? scorecardMeasuresStore.value.find((m) => String(m.id) === form.scorecard_measure_id) || null
    : null
);

// Upstream auto-derivation after selecting Scorecard / Measure
watch(
  () => form.scorecard_id,
  (nextScId) => {
    if (isHydrating.value || !nextScId) return;
    const sc = scorecardsStore.value.find((s) => String(s.id) === nextScId);
    if (!sc) return;
    if (!form.entity_id) {
      form.entity_id = String(sc.entity_id);
    }
    if (form.scorecard_measure_id) {
      const stillValid = measureOptions.value.some(
        (m) => m.value === form.scorecard_measure_id
      );
      if (!stillValid) form.scorecard_measure_id = '';
    }
  }
);

watch(
  () => form.scorecard_measure_id,
  (nextMeasureId) => {
    if (isHydrating.value || !nextMeasureId) return;
    const m = scorecardMeasuresStore.value.find((row) => String(row.id) === nextMeasureId);
    if (!m) return;
    if (!form.bucket) {
      form.bucket =
        m.frequency === 'half_yearly'
          ? 'half_year'
          : m.frequency === 'yearly'
            ? 'year'
            : m.frequency === 'quarterly'
              ? 'quarter'
              : m.frequency === 'monthly'
                ? 'month'
                : m.frequency === 'weekly'
                  ? 'week'
                  : 'day';
    }
    const matchingTarget = scorecardMeasureTargetsStore.value.find(
      (t) => t.scorecard_measure_id === m.id && (!form.bucket || t.bucket === form.bucket)
    );
    if (matchingTarget) {
      if (!form.target_value) form.target_value = String(matchingTarget.target_value);
      if (!form.bucket_start) form.bucket_start = matchingTarget.bucket_start;
      if (!form.bucket_end) form.bucket_end = matchingTarget.bucket_end;
    } else {
      if (!form.target_value && m.target_value !== null) {
        form.target_value = String(m.target_value);
      }
      const sc = scorecardsStore.value.find((s) => String(s.id) === form.scorecard_id);
      const period = sc ? getPeriodRefById(sc.performance_period_id) : null;
      if (period) {
        if (!form.bucket_start) form.bucket_start = period.period_start;
        if (!form.bucket_end) form.bucket_end = period.period_end;
      }
    }
  }
);

// Live Achievement % and Band readouts
const liveAchievementPercent = computed(() => {
  if (!selectedMeasure.value || form.actual_value === '' || form.target_value === '') return null;
  return computeMeasureAchievementPercent(
    Number(form.actual_value),
    Number(form.target_value),
    selectedMeasure.value.polarity
  );
});

const liveAchievementDisplay = computed(() =>
  liveAchievementPercent.value !== null ? `${liveAchievementPercent.value.toFixed(1)}%` : '—'
);

const liveStatusBand = computed(() => {
  if (liveAchievementPercent.value === null || !form.scorecard_id) return null;
  const fwId = getFrameworkIdForScorecard(Number(form.scorecard_id));
  return resolveStatusBand(fwId, liveAchievementPercent.value);
});

const liveBandDisplay = computed(() => liveStatusBand.value?.name || '—');

// Rich text helpers
const stripRichHtml = (html: string) =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .trim();

// Watch user edits for SaveStateBadge
watch(
  [form, signoffRows],
  () => {
    if (!isHydrating.value) {
      isSaved.value = false;
    }
  },
  { deep: true }
);

function hydrateForm() {
  isHydrating.value = true;
  Object.keys(errors).forEach((k) => delete errors[k]);

  if (isEditMode.value && existingActual.value) {
    const rec = existingActual.value;
    form.entity_id = String(rec.entity_id);
    form.scorecard_id = String(rec.scorecard_id);
    form.scorecard_measure_id = String(rec.scorecard_measure_id);
    form.bucket = rec.bucket;
    form.bucket_start = rec.bucket_start;
    form.bucket_end = rec.bucket_end;
    form.target_value = rec.target_value !== null ? String(rec.target_value) : '';
    form.actual_value = rec.actual_value !== null ? String(rec.actual_value) : '';
    form.entered_by_employee_id = rec.entered_by_employee_id
      ? String(rec.entered_by_employee_id)
      : '';
    form.source_type = rec.source_type;
    form.commentary = rec.commentary || '';
    form.problems = rec.problems || '';
    form.solutions = rec.solutions || '';

    const approvals = getActualApprovals(rec.id);
    signoffRows.value =
      approvals.length > 0
        ? approvals.map((a) => ({
            id: a.id,
            role: a.role,
            assigned_employee_id: String(a.assigned_employee_id),
            note: a.note || ''
          }))
        : [];

    isDraft.value = rec.data_state === 'provisional' || rec.data_state === 'missing';
    isSaved.value = true;
    captureBaseline();
  } else {
    form.entity_id = '';
    form.scorecard_id = '';
    form.scorecard_measure_id = '';
    form.bucket = '';
    form.bucket_start = '';
    form.bucket_end = '';
    form.target_value = '';
    form.actual_value = '';
    form.entered_by_employee_id = '';
    form.source_type = '';
    form.commentary = '';
    form.problems = '';
    form.solutions = '';

    signoffRows.value = [];
    isDraft.value = false;
    isSaved.value = false;
  }

  nextTick(() => {
    isHydrating.value = false;
  });
}

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isDraft,
  isHydrating,
  captureState: () => ({
    form: { ...form },
    signoffRows: signoffRows.value
  }),
  restoreState: (snap) => {
    Object.assign(form, snap.form);
    signoffRows.value = snap.signoffRows;
  },
  onAfterUndo: () => {
    Object.keys(errors).forEach((k) => delete errors[k]);
  }
});

onMounted(() => hydrateForm());
watch(editId, () => hydrateForm());

const breadcrumbItems = computed<BreadcrumbItem[]>(() => {
  if (isEditMode.value && existingActual.value) {
    return [
      { label: 'Measure Actuals', to: '/pms/measure-actuals' },
      { label: existingActual.value.code, to: `/pms/measure-actuals/${existingActual.value.id}` },
      { label: 'Edit' }
    ];
  }
  return [
    { label: 'Measure Actuals', to: '/pms/measure-actuals' },
    { label: 'Create Actual' }
  ];
});

const formTabs = computed<TabItem[]>(() => [
  { id: 'details', label: 'Details', icon: Activity },
  { id: 'signoff', label: 'Sign-Off', icon: ShieldCheck, count: signoffRows.value.length }
]);

const signoffColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'role',
    label: 'Role',
    type: 'select',
    placeholder: 'Select Role',
    options: measureSignoffRoleOptions,
    unique: true,
    required: true
  },
  {
    key: 'assigned_employee_id',
    label: 'Employee',
    type: 'select',
    placeholder: 'Select Employee',
    options: employeeOptions.value,
    required: true
  },
  {
    key: 'note',
    label: 'Note',
    type: 'text'
  }
]);

function clearForm() {
  clearProblems();
  Object.keys(errors).forEach((k) => delete errors[k]);
  form.entity_id = '';
  form.scorecard_id = '';
  form.scorecard_measure_id = '';
  form.bucket = '';
  form.bucket_start = '';
  form.bucket_end = '';
  form.target_value = '';
  form.actual_value = '';
  form.entered_by_employee_id = '';
  form.source_type = '';
  form.commentary = '';
  form.problems = '';
  form.solutions = '';
  signoffRows.value = [];
  isDraft.value = false;
  isSaved.value = false;
  toast.info('Form cleared.');
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(asDraft: boolean): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.entity_id) errors.entity_id = 'Select an entity.';
  if (!form.scorecard_id) errors.scorecard_id = 'Select a scorecard.';
  if (!form.scorecard_measure_id) errors.scorecard_measure_id = 'Select a measure.';
  if (!form.bucket) errors.bucket = 'Select a bucket.';
  if (!form.bucket_start) errors.bucket_start = 'Select a start date.';
  if (!form.bucket_end) errors.bucket_end = 'Select an end date.';
  if (form.bucket_start && form.bucket_end && form.bucket_end < form.bucket_start) {
    errors.bucket_end = 'End date must be on or after start date.';
  }
  if (!asDraft && form.target_value === '') {
    errors.target_value = 'Enter the bucket target.';
  }
  if (!asDraft && form.actual_value === '') {
    errors.actual_value = 'Enter the actual reading.';
  }
  return errors;
}

/** One problem per bad row: names every empty field, else the first rule the row breaks. */
function rowProblem(
  section: 'signoff',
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
function collectProblems(asDraft: boolean): ChecklistProblem[] {
  const problems = fieldProblems(collectErrors(asDraft), () => {
    activeTab.value = 'details';
  });
  if (asDraft) return problems;
  signoffRows.value.forEach((r, idx) => {
    if (!r.role && !r.assigned_employee_id && !r.note.trim()) return;
    problems.push(
      ...rowProblem('signoff', r.id, idx, [
        [!r.role, 'role', 'Role'],
        [!r.assigned_employee_id, 'assigned_employee_id', 'Employee']
      ])
    );
  });
  return problems;
}

const {
  items: problemItems,
  isOpen: hasProblems,
  asDraft: problemsAsDraft,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist((asDraft) => collectProblems(asDraft));

/** An inline error goes away once its field is fixed, in step with the checklist. */
watch(
  form,
  () => {
    const left: Record<string, string> = collectErrors(problemsAsDraft.value);
    Object.keys(errors).forEach((key) => {
      if (!left[key]) delete errors[key];
    });
  },
  { deep: true }
);

function validate(asDraft: boolean): boolean {
  Object.keys(errors).forEach((k) => delete errors[k]);
  Object.assign(errors, collectErrors(asDraft));
  if (checkProblems(asDraft)) return true;
  activeTab.value = Object.keys(errors).length > 0 ? 'details' : 'signoff';
  return false;
}

function saveActual(asDraft: boolean) {
  if (!validate(asDraft)) return;

  const validSignoffs = signoffRows.value.filter(
    (r) => r.role && r.assigned_employee_id
  );
  const actualNum = form.actual_value !== '' ? Number(form.actual_value) : null;
  const targetNum = form.target_value !== '' ? Number(form.target_value) : null;
  const pct = liveAchievementPercent.value;
  const bandId = liveStatusBand.value?.id ?? null;

  let dataState = existingActual.value?.data_state || 'provisional';
  let assuranceState = existingActual.value?.assurance_state || 'pending';

  if (asDraft) {
    dataState = actualNum === null ? 'missing' : 'provisional';
    assuranceState = validSignoffs.length > 0 ? 'pending' : 'not_required';
  } else {
    if (validSignoffs.length === 0) {
      dataState = 'final';
      assuranceState = 'not_required';
    } else {
      dataState = 'provisional';
      assuranceState = 'pending';
    }
  }

  const payload = {
    entity_id: Number(form.entity_id),
    scorecard_id: Number(form.scorecard_id),
    scorecard_measure_id: Number(form.scorecard_measure_id),
    bucket: form.bucket as TargetBucket,
    bucket_start: form.bucket_start,
    bucket_end: form.bucket_end,
    target_value: targetNum,
    actual_value: actualNum,
    achievement_percent: pct,
    status_band_id: bandId,
    data_state: dataState,
    assurance_state: assuranceState,
    source_type: (form.source_type || 'Manual') as ActualSourceType,
    entered_by_employee_id: form.entered_by_employee_id
      ? Number(form.entered_by_employee_id)
      : null,
    entered_at: actualNum !== null ? todayIso() : null,
    commentary: stripRichHtml(form.commentary) || null,
    problems: stripRichHtml(form.problems) || null,
    solutions: stripRichHtml(form.solutions) || null
  };

  let savedId: number;
  if (isEditMode.value && existingActual.value) {
    Object.assign(existingActual.value, payload);
    existingActual.value.activity_log.unshift({
      id: Date.now(),
      actor: 'Tigist Alemu',
      action: asDraft ? `saved draft reading ${existingActual.value.code}.` : `updated reading ${existingActual.value.code}.`,
      changed_at: todayIso()
    });
    savedId = existingActual.value.id;
  } else {
    savedId =
      scorecardMeasureActualsStore.value.reduce((m, r) => Math.max(m, r.id), 0) + 1;
    const code = generateMeasureActualCode(Number(form.scorecard_id));
    scorecardMeasureActualsStore.value.unshift({
      id: savedId,
      code,
      kpi_value_id: null,
      progress_report_id: null,
      locked_at: null,
      locked_by_employee_id: null,
      correction_reason: null,
      corrected_by_employee_id: null,
      correction_approved_by_employee_id: null,
      corrected_at: null,
      state: 'active',
      ...payload,
      activity_log: [
        {
          id: Date.now(),
          actor: 'Selamawit Kebede',
          action: asDraft ? `saved draft reading ${code}.` : `submitted reading ${code}.`,
          changed_at: todayIso()
        }
      ]
    });
  }

  // Sync ScorecardMeasureActualApproval lines
  scorecardMeasureActualApprovalsStore.value =
    scorecardMeasureActualApprovalsStore.value.filter(
      (a) => a.scorecard_measure_actual_id !== savedId
    );
  const nextApprId =
    scorecardMeasureActualApprovalsStore.value.reduce((m, a) => Math.max(m, a.id), 0) + 1;
  validSignoffs.forEach((step, idx) => {
    scorecardMeasureActualApprovalsStore.value.push({
      id: nextApprId + idx,
      scorecard_measure_actual_id: savedId,
      measure_accountability_id: savedId * 10 + idx + 1,
      role: step.role as MeasureSignoffRole,
      assigned_employee_id: Number(step.assigned_employee_id),
      acted_by_employee_id: null,
      decision: 'pending',
      outcome: null,
      note: step.note.trim() || null,
      acted_at: null,
      order: idx + 1,
      state: 'active'
    });
  });

  isHydrating.value = true;
  isDraft.value = asDraft;
  isSaved.value = true;
  nextTick(() => {
    isHydrating.value = false;
  });

  toast.success(asDraft ? 'Draft saved.' : 'Measure actual saved.');
  router.push('/pms/measure-actuals');
}
</script>

<template>
  <div class="create-page">
    <!-- Transparent Canvas Top Bar -->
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

        <AppButton variant="primary" size="md" @click="saveActual(false)">
          {{ isEditMode ? 'Save' : 'Submit' }}
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      :action-label="problemsAsDraft ? 'Save as Draft' : isEditMode ? 'Save' : 'Submit'"
      @select="goToProblem"
      @action="saveActual(problemsAsDraft)"
      @close="clearProblems"
    />

    <BaseTabs v-model="activeTab" :tabs="formTabs" type="rounded" />

    <!-- TAB 1: DETAILS (Zero section titles/descriptions inside .form-card) -->
    <div v-if="activeTab === 'details'" class="tab-stack">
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
            @update:model-value="delete errors.entity_id"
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
            @update:model-value="delete errors.scorecard_id"
          />

          <FormSelect
            v-model="form.scorecard_measure_id"
            label="Measure"
            placeholder="Select Measure"
            :options="measureOptions"
            :error="errors.scorecard_measure_id"
            data-problem="scorecard_measure_id"
            required
            :teleport="true"
            @update:model-value="delete errors.scorecard_measure_id"
          />

          <FormSelect
            v-model="form.bucket"
            label="Bucket"
            placeholder="Select Bucket"
            :options="activityBucketOptions"
            :error="errors.bucket"
            data-problem="bucket"
            required
            :teleport="true"
            @update:model-value="delete errors.bucket"
          />

          <FormInput
            v-model="form.bucket_start"
            type="date"
            label="Start Date"
            :error="errors.bucket_start"
            data-problem="bucket_start"
            required
            @update:model-value="delete errors.bucket_start"
          />

          <FormInput
            v-model="form.bucket_end"
            type="date"
            label="End Date"
            :error="errors.bucket_end"
            data-problem="bucket_end"
            required
            @update:model-value="delete errors.bucket_end"
          />

          <FormInput
            v-model="form.target_value"
            type="number"
            label="Target"
            :error="errors.target_value"
            data-problem="target_value"
            required
            @update:model-value="delete errors.target_value"
          />

          <FormInput
            v-model="form.actual_value"
            type="number"
            label="Actual"
            :error="errors.actual_value"
            data-problem="actual_value"
            required
            @update:model-value="delete errors.actual_value"
          />

          <FormSelect
            v-model="form.entered_by_employee_id"
            label="Collector"
            placeholder="Select Collector"
            :options="employeeOptions"
            :clearable="true"
            :teleport="true"
          />

          <FormSelect
            v-model="form.source_type"
            label="Source"
            placeholder="Select Source"
            :options="actualSourceOptions"
            :clearable="true"
            :teleport="true"
          />

          <FormInput
            :model-value="liveAchievementDisplay"
            label="Achievement"
            disabled
          />

          <FormInput
            :model-value="liveBandDisplay"
            label="Band"
            disabled
          />
        </div>
      </section>

      <BaseCollapsible
        v-model:open="commentaryOpen"
        title="Commentary"
        :default-open="false"
        radius="lg"
      >
        <FormRichText v-model="form.commentary" placeholder="" :max-length="5000" />
      </BaseCollapsible>

      <BaseCollapsible
        v-model:open="problemsOpen"
        title="Problems"
        :default-open="false"
        radius="lg"
      >
        <FormRichText v-model="form.problems" placeholder="" :max-length="5000" />
      </BaseCollapsible>

      <BaseCollapsible
        v-model:open="solutionsOpen"
        title="Solutions"
        :default-open="false"
        radius="lg"
      >
        <FormRichText v-model="form.solutions" placeholder="" :max-length="5000" />
      </BaseCollapsible>
    </div>

    <!-- TAB 2: SIGN-OFF CHAIN (ScorecardMeasureActualApproval) -->
    <section v-else class="subtable-card" data-problem="signoff">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Sign-Off Chain</h3>
          <p class="subtable-subtitle">
            Ordered validation and verification steps required before this reading becomes final.
          </p>
        </div>
        <div class="subtable-stat-outline">
          <span class="subtable-stat-label">Steps</span>
          <span class="subtable-stat-value tabular-nums">{{ signoffRows.length }}</span>
        </div>
      </div>

      <DynamicSubTable
        v-model="signoffRows"
        :columns="signoffColumns"
        entityName="Step"
        entityNamePlural="Steps"
        :newRowFactory="createDefaultSignoffRow"
      >
        <template #expand-modal="{ row, getRowOptions }">
          <div class="modal-form-stack">
            <div class="modal-grid-2">
              <FormSelect
                v-model="row.role"
                label="Role"
                placeholder="Select Role"
                :options="getRowOptions('role')"
                required
                :teleport="true"
              />
              <FormSelect
                v-model="row.assigned_employee_id"
                label="Employee"
                placeholder="Select Employee"
                :options="employeeOptions"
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
  flex-wrap: wrap;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.tab-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 24px;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

.subtable-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 24px;
  display: flex;
  flex-direction: column;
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
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  padding: 6px 12px;
}

.subtable-stat-label {
  font-size: var(--qmt-font-size-xs, 11px);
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
  gap: 20px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

@media (max-width: 1024px) {
  .form-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .form-grid-3,
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
