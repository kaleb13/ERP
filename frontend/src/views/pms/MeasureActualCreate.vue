<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormFileUpload, { type UploadedDocumentFile } from '../../components/common/forms/FormFileUpload.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';
import { useToast } from '../../composables/useToast';
import { formatDisplayDateRange } from '../../utils/dateFormat';
import { currentEmployeeId } from './evaluationSharedData';
import { pmsEntitiesCatalog } from './performancePeriodData';
import {
  scorecardsStore,
  scorecardObjectivesStore,
  scorecardMeasuresStore,
  measureFrequencyOptions,
  getPeriodRefById
} from './scorecardData';
import {
  actualEvidenceStore,
  computeMeasureAchievementPercent,
  enterReading,
  evidenceBlocker,
  formatMeasureNumeric,
  getFrameworkIdForScorecard,
  getReadingTarget,
  getSignoffHolder,
  getSignoffRoleLabel,
  getSignoffRules,
  listOpenReadingWindows,
  readingScorecardStates,
  resolveStatusBand,
  scorecardMeasureActualsStore,
  withUnit,
  type ScorecardMeasureActualRecord
} from './measureActualData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => Boolean(editId.value));
const existingActual = computed<ScorecardMeasureActualRecord | null>(
  () => scorecardMeasureActualsStore.value.find((r) => r.id === editId.value) || null
);

const isSaved = ref(false);
const isDraft = ref(false);
const isHydrating = ref(false);
const commentaryOpen = ref(false);
const problemsOpen = ref(false);
const solutionsOpen = ref(false);

const emptyForm = () => ({
  entity_id: '',
  scorecard_id: '',
  scorecard_measure_id: '',
  /** `start|end` of the picked result dates. */
  dates: '',
  actual_value: '',
  commentary: '',
  problems: '',
  solutions: ''
});
const form = reactive(emptyForm());
const evidence = ref<UploadedDocumentFile[]>([]);
const errors = reactive<Record<string, string>>({});
const clearErrors = () => Object.keys(errors).forEach((k) => delete errors[k]);

// ─── Picks ───────────────────────────────────────────────────────────────────

const entityOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({ value: String(e.id), label: e.name }))
);

const scorecardOptions = computed(() =>
  scorecardsStore.value
    .filter((s) => !form.entity_id || String(s.entity_id) === form.entity_id)
    .filter(
      (s) => readingScorecardStates.includes(s.scorecard_state) || s.id === existingActual.value?.scorecard_id
    )
    .map((s) => ({ value: String(s.id), label: `${s.code} — ${s.name}` }))
);

/** A composite takes no results of its own; they are recorded on its components. */
const measureOptions = computed(() => {
  const composites = new Set(scorecardMeasuresStore.value.map((m) => m.component_of_id));
  const objectives = new Set(
    scorecardObjectivesStore.value.filter((o) => String(o.scorecard_id) === form.scorecard_id).map((o) => o.id)
  );
  return scorecardMeasuresStore.value
    .filter((m) => objectives.has(m.scorecard_objective_id) && !composites.has(m.id))
    .map((m) => ({ value: String(m.id), label: m.name }));
});

const selectedMeasure = computed(
  () => scorecardMeasuresStore.value.find((m) => String(m.id) === form.scorecard_measure_id) || null
);

const selectedPeriod = computed(() => {
  const card = scorecardsStore.value.find((s) => String(s.id) === form.scorecard_id);
  return card ? getPeriodRefById(card.performance_period_id) : null;
});

const dateOptions = computed(() => {
  const existing = existingActual.value;
  if (existing) {
    return [
      {
        value: `${existing.bucket_start}|${existing.bucket_end}`,
        label: formatDisplayDateRange(existing.bucket_start, existing.bucket_end)
      }
    ];
  }
  if (!selectedMeasure.value || !selectedPeriod.value) return [];
  return listOpenReadingWindows(selectedMeasure.value, {
    start: selectedPeriod.value.period_start,
    end: selectedPeriod.value.period_end
  }).map((w) => ({ value: `${w.start}|${w.end}`, label: formatDisplayDateRange(w.start, w.end) }));
});

const datesHint = computed(() => {
  const frequency = selectedMeasure.value?.frequency;
  if (!frequency || isEditMode.value) return '';
  if (dateOptions.value.length === 0) return 'Every result so far is already entered.';
  const label = measureFrequencyOptions.find((o) => o.value === frequency)?.label || frequency;
  return `Entered ${label.toLowerCase()}. Dates that already have a result are left out.`;
});

/** A pick that no longer fits the one before it is cleared. */
watch(
  () => form.entity_id,
  () => {
    if (!isHydrating.value && !scorecardOptions.value.some((o) => o.value === form.scorecard_id)) form.scorecard_id = '';
  }
);
watch(
  () => form.scorecard_id,
  (id) => {
    if (isHydrating.value) return;
    const card = scorecardsStore.value.find((s) => String(s.id) === id);
    if (card) form.entity_id = String(card.entity_id);
    if (!measureOptions.value.some((o) => o.value === form.scorecard_measure_id)) form.scorecard_measure_id = '';
  }
);
watch(
  () => form.scorecard_measure_id,
  () => {
    // Options run latest first; the oldest dates without a result come first in line
    if (!isHydrating.value) form.dates = dateOptions.value.at(-1)?.value ?? '';
  }
);

// ─── Filled by the system ────────────────────────────────────────────────────

const targetValue = computed<number | null>(() => {
  if (existingActual.value) return existingActual.value.target_value;
  if (!selectedMeasure.value || !form.dates) return null;
  const [start, end] = form.dates.split('|');
  return getReadingTarget(selectedMeasure.value, { start, end });
});

const isRange = computed(() => selectedMeasure.value?.polarity === 'within_range');

const showNumber = (value: number | null) =>
  formatMeasureNumeric(value, selectedMeasure.value?.unit || 'number', selectedMeasure.value?.currency_id);

const targetDisplay = computed(() => {
  const m = selectedMeasure.value;
  if (!m || !form.dates) return '';
  if (isRange.value) return `${showNumber(m.range_min ?? null)} to ${showNumber(m.range_max ?? null)}`;
  return targetValue.value === null ? 'Not set' : showNumber(targetValue.value);
});

const targetHint = computed(() =>
  form.dates && !isRange.value && targetValue.value === null
    ? 'The scorecard has no target for these dates, so no achievement is shown.'
    : ''
);

const achievement = computed(() => {
  const m = selectedMeasure.value;
  if (!m || form.actual_value === '') return null;
  return computeMeasureAchievementPercent(Number(form.actual_value), targetValue.value, m.polarity, {
    min: m.range_min,
    max: m.range_max
  });
});
const statusBand = computed(() =>
  achievement.value === null
    ? null
    : resolveStatusBand(getFrameworkIdForScorecard(Number(form.scorecard_id)), achievement.value)
);

const signoffRules = computed(() => (selectedMeasure.value ? getSignoffRules(selectedMeasure.value) : []));
/** Without sign-off the result is only stored. */
const actionLabel = computed(() =>
  selectedMeasure.value && signoffRules.value.length === 0 ? 'Save' : 'Submit'
);

// ─── Load, clear and undo ────────────────────────────────────────────────────

const settle = () => nextTick(() => (isHydrating.value = false));

function hydrateForm() {
  isHydrating.value = true;
  clearErrors();
  Object.assign(form, emptyForm());
  evidence.value = [];
  isSaved.value = false;
  const rec = existingActual.value;
  if (rec) {
    Object.assign(form, {
      entity_id: String(rec.entity_id),
      scorecard_id: String(rec.scorecard_id),
      scorecard_measure_id: String(rec.scorecard_measure_id),
      dates: `${rec.bucket_start}|${rec.bucket_end}`,
      actual_value: rec.actual_value !== null ? String(rec.actual_value) : '',
      commentary: rec.commentary || '',
      problems: rec.problems || '',
      solutions: rec.solutions || ''
    });
    evidence.value = [...(actualEvidenceStore.value[rec.id] ?? [])];
    isSaved.value = true;
    captureBaseline();
  }
  settle();
}

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isDraft,
  isHydrating,
  captureState: () => ({ form: { ...form }, evidence: evidence.value }),
  restoreState: (snap) => {
    Object.assign(form, snap.form);
    evidence.value = snap.evidence;
  },
  onAfterUndo: clearErrors
});

onMounted(() => {
  // A locked result is corrected on its own page, never edited here
  if (existingActual.value?.locked_at) {
    router.replace(`/pms/measure-actuals/${existingActual.value.id}`);
    return;
  }
  hydrateForm();
});
watch(editId, () => hydrateForm());

function clearForm() {
  isHydrating.value = true;
  clearProblems();
  clearErrors();
  const kept = existingActual.value
    ? {
        entity_id: form.entity_id,
        scorecard_id: form.scorecard_id,
        scorecard_measure_id: form.scorecard_measure_id,
        dates: form.dates
      }
    : {};
  Object.assign(form, emptyForm(), kept);
  evidence.value = [];
  isSaved.value = false;
  settle();
  toast.info('Form cleared.');
}

const breadcrumbItems = computed<BreadcrumbItem[]>(() => {
  const root = { label: 'Measure Results', to: '/pms/measure-actuals' };
  return existingActual.value
    ? [root, { label: existingActual.value.code, to: `/pms/measure-actuals/${existingActual.value.id}` }, { label: 'Edit' }]
    : [root, { label: 'Create Result' }];
});

// ─── Checks and saving ───────────────────────────────────────────────────────

function collectErrors(): Record<string, string> {
  const found: Record<string, string> = {};
  if (!form.entity_id) found.entity_id = 'Select an entity.';
  if (!form.scorecard_id) found.scorecard_id = 'Select a scorecard.';
  if (!form.scorecard_measure_id) found.scorecard_measure_id = 'Select a measure.';
  if (!form.dates) found.dates = 'Select the result dates.';
  if (form.actual_value === '' || Number.isNaN(Number(form.actual_value))) found.actual_value = 'Enter the result.';
  const proof = evidenceBlocker(selectedMeasure.value, evidence.value);
  if (proof) found.evidence = proof;
  return found;
}

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() => fieldProblems(collectErrors()));

/** An inline error goes away once its field is fixed, in step with the checklist. */
watch(
  [form, evidence],
  () => {
    if (!isHydrating.value) isSaved.value = false;
    const left = collectErrors();
    Object.keys(errors).forEach((key) => {
      if (!left[key]) delete errors[key];
    });
  },
  { deep: true }
);

const plainText = (html: string) =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .trim() || null;

function saveActual() {
  clearErrors();
  Object.assign(errors, collectErrors());
  if (!checkProblems(false) || !selectedMeasure.value) return;

  const [start, end] = form.dates.split('|');
  enterReading({
    record: existingActual.value,
    scorecardId: Number(form.scorecard_id),
    measure: selectedMeasure.value,
    dates: { start, end },
    actual: Number(form.actual_value),
    commentary: plainText(form.commentary),
    problems: plainText(form.problems),
    solutions: plainText(form.solutions),
    evidence: evidence.value,
    employeeId: currentEmployeeId.value
  });

  isHydrating.value = true;
  isSaved.value = true;
  settle();
  toast.success(signoffRules.value.length > 0 ? 'Result sent for sign-off.' : 'Result saved.');
  router.push('/pms/measure-actuals');
}
</script>

<template>
  <div class="create-page">
    <div class="create-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="isDraft" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <FormClearUndoButton :is-undo="canUndo" size="md" @clear="clearForm" @undo="undoChanges" />
        <AppButton variant="primary" size="md" @click="saveActual">{{ actionLabel }}</AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      :action-label="actionLabel"
      @select="goToProblem"
      @action="saveActual"
      @close="clearProblems"
    />

    <section class="form-card">
      <div class="form-grid-3">
        <FormEntitySelect
          v-model="form.entity_id"
          label="Entity"
          placeholder="Select Entity"
          :options="entityOptions"
          :error="errors.entity_id"
          :disabled="isEditMode"
          data-problem="entity_id"
          required
          :teleport="true"
        />

        <FormSelect
          v-model="form.scorecard_id"
          label="Scorecard"
          placeholder="Select Scorecard"
          :options="scorecardOptions"
          :error="errors.scorecard_id"
          :disabled="isEditMode"
          empty-text="No scorecard in use here"
          data-problem="scorecard_id"
          required
        />

        <FormSelect
          v-model="form.scorecard_measure_id"
          label="Measure"
          placeholder="Select Measure"
          :options="measureOptions"
          :error="errors.scorecard_measure_id"
          :disabled="isEditMode || !form.scorecard_id"
          data-problem="scorecard_measure_id"
          required
        />

        <FormSelect
          v-model="form.dates"
          label="Dates"
          placeholder="Select Dates"
          :options="dateOptions"
          :hint="datesHint"
          :error="errors.dates"
          :disabled="isEditMode || !form.scorecard_measure_id"
          data-problem="dates"
          required
        />

        <FormInput :model-value="targetDisplay" label="Target" :hint="targetHint" disabled />

        <FormInput
          v-model="form.actual_value"
          type="number"
          :label="withUnit('Result', selectedMeasure?.unit, selectedMeasure?.currency_id)"
          :error="errors.actual_value"
          data-problem="actual_value"
          required
        />

        <FormInput
          :model-value="achievement !== null ? `${achievement.toFixed(1)}%` : ''"
          label="Achievement"
          hint="How much of the target was reached."
          disabled
        >
          <template v-if="statusBand" #suffix>
            <BaseBadge :color="statusBand.badge_color" size="sm">{{ statusBand.name }}</BaseBadge>
          </template>
        </FormInput>
      </div>
    </section>

    <section v-if="selectedMeasure?.requires_evidence" class="form-card" data-problem="evidence">
      <FormFileUpload
        v-model="evidence"
        label="Evidence"
        hint="This measure needs proof before a result can be final."
        :error="errors.evidence"
        :hide-dropzone-when-filled="false"
        required
      />
    </section>

    <section v-if="selectedMeasure" class="subtable-card">
      <div class="subtable-heading">
        <h3 class="subtable-title">Sign-Off</h3>
        <p class="subtable-subtitle">
          {{
            signoffRules.length > 0
              ? 'These sign the result in this order. They come from the measure.'
              : 'Nobody has to sign this measure. The result is final once saved.'
          }}
        </p>
      </div>
      <div v-if="signoffRules.length > 0" class="table-scroll-x">
        <table class="erp-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Role</th>
              <th>Signed By</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(rule, idx) in signoffRules" :key="rule.id">
              <td class="tabular-nums">{{ idx + 1 }}</td>
              <td>{{ getSignoffRoleLabel(rule.role) }}</td>
              <td>{{ getSignoffHolder(rule) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <BaseCollapsible v-model:open="commentaryOpen" title="Commentary" :default-open="false" radius="lg">
      <FormRichText v-model="form.commentary" placeholder="" :max-length="5000" />
    </BaseCollapsible>
    <BaseCollapsible v-model:open="problemsOpen" title="Problems" :default-open="false" radius="lg">
      <FormRichText v-model="form.problems" placeholder="" :max-length="5000" />
    </BaseCollapsible>
    <BaseCollapsible v-model:open="solutionsOpen" title="Solutions" :default-open="false" radius="lg">
      <FormRichText v-model="form.solutions" placeholder="" :max-length="5000" />
    </BaseCollapsible>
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
  overflow: hidden;
}

.subtable-card .erp-table {
  width: 100%;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.subtable-card .erp-table :is(th, td):first-child {
  width: 72px;
  padding-left: 24px;
}

.subtable-card .erp-table tbody tr:last-child td {
  border-bottom: none;
}

.subtable-heading {
  padding: 16px 24px;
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

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

@media (max-width: 1024px) {
  .form-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .form-grid-3 {
    grid-template-columns: 1fr;
  }
}
</style>
